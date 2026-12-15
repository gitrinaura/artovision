from contextlib import asynccontextmanager
from datetime import datetime, timezone
import hashlib
import hmac
import os
from pathlib import Path
import re
import secrets
import sqlite3
from typing import Optional
import uuid

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from urllib.parse import quote

import asyncio
import subprocess
import sys
import signal
import time

try:
    import psycopg
    from psycopg.rows import dict_row
except ImportError:
    psycopg = None
    dict_row = None

DB_PATH = Path(__file__).resolve().parent / "artovision.db"
RAW_DATABASE_URL = os.environ.get("DATABASE_URL", "").strip()
if RAW_DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = "postgresql://" + RAW_DATABASE_URL[len("postgres://"):]
else:
    DATABASE_URL = RAW_DATABASE_URL

# MODEL CONFIGURATION
PROJECT_ROOT = Path(__file__).resolve().parent.parent
FRONTEND_DIR = PROJECT_ROOT / "frontend"
MODEL_WEIGHTS_DIR = PROJECT_ROOT / "model" / "weights"

MODEL_SCRIPT = (
    PROJECT_ROOT
    / "model"
    / "inference"
    / "artovision_eyetracking.py"
)


def get_model_python():
    if sys.platform == "win32":
        venv_python = PROJECT_ROOT / "model" / "venv" / "Scripts" / "python.exe"
    else:
        venv_python = PROJECT_ROOT / "model" / "venv" / "bin" / "python"

    return str(venv_python) if venv_python.exists() else sys.executable

model_process = None

# Menyimpan hasil deteksi model terbaru
latest_model_output = None

# Menyimpan frame webcam terbaru
latest_video_frame = None

def stop_model_process():
    global model_process

    if model_process is None:
        return

    if model_process.poll() is not None:
        model_process = None
        return

    try:
        if sys.platform == "win32":
            model_process.send_signal(signal.CTRL_BREAK_EVENT)
        else:
            model_process.terminate()

        model_process.wait(timeout=5)

    except (subprocess.TimeoutExpired, OSError, ValueError):
        model_process.kill()
        model_process.wait()

    finally:
        model_process = None

class DBWrapper:
    def __init__(self, conn, is_postgres=False):
        self._conn = conn
        self.is_postgres = is_postgres

    def execute(self, sql, params=()):
        if self.is_postgres:
            sql = sql.replace("?", "%s")
        return self._conn.execute(sql, params)

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        try:
            if exc_type is None:
                self._conn.commit()
            else:
                self._conn.rollback()
        finally:
            self._conn.close()


def db():
    if DATABASE_URL:
        if psycopg is None:
            raise RuntimeError("psycopg is required when DATABASE_URL is set.")
        conn = psycopg.connect(DATABASE_URL, row_factory=dict_row)
        return DBWrapper(conn, is_postgres=True)

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return DBWrapper(conn, is_postgres=False)


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        100_000,
    ).hex()
    return f"pbkdf2${salt}${digest}"


def verify_password(password: str, stored_hash: str) -> bool:
    parts = str(stored_hash or "").split("$")
    if len(parts) != 3 or parts[0] != "pbkdf2":
        return False
    _, salt, expected_digest = parts
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        100_000,
    ).hex()
    return hmac.compare_digest(digest, expected_digest)


def sync_music_tracks():
    audio_dir = Path(__file__).resolve().parent / "audio"

    if not audio_dir.exists():
        print("Audio directory not found.")
        return

    category_map = {
        "soft-focus": "Focus",
        "lofi-study": "Focus",
        "calm-waves": "Relax",
        "energy-boost": "Energize",
        "dreamy-spaces": "Ambient",
        "morning-breeze": "Relax",
    }

    playlist_name_map = {
        "soft-focus": "Soft Focus",
        "lofi-study": "Lo-fi Study",
        "calm-waves": "Calm Waves",
        "energy-boost": "Energy Boost",
        "dreamy-spaces": "Dreamy Space",
        "morning-breeze": "Morning Breeze",
    }

    audio_files = sorted(audio_dir.rglob("*.mp3"))

    with db() as conn:

        # Hapus sample track bawaan
        conn.execute("""
            DELETE FROM music_tracks
            WHERE artist = 'ARTOVISION Sample'
        """)

        for file in audio_files:
            folder = file.parent.name

            category = category_map.get(folder, "Ambient")

            playlist_name = playlist_name_map.get(
                folder,
                folder.replace("-", " ").replace("_", " ").title()
            )
            track_number = file.stem.replace("-", " ").replace("_", " ").title()
            title = f"{playlist_name} {track_number}"

            relative_path = file.relative_to(audio_dir).as_posix()

            audio_url = "/audio/" + quote(relative_path, safe="/")

            # Update jika track sudah ada agar kategori dan judul tetap sinkron
            existing = conn.execute(
                "SELECT id FROM music_tracks WHERE audio_url = ?",
                (audio_url,)
            ).fetchone()

            if existing:
                conn.execute("""
                    UPDATE music_tracks
                    SET title = ?, category = ?, artist = ?
                    WHERE id = ?
                """, (
                    title,
                    category,
                    "ARTOVISION Audio Library",
                    existing["id"]
                ))
                continue

            conn.execute("""
                INSERT INTO music_tracks
                (title, artist, category, audio_url, is_active)
                VALUES (?, ?, ?, ?, 1)
            """, (
                title,
                "ARTOVISION Audio Library",
                category,
                audio_url
            ))

    print(f"{len(audio_files)} audio files found.")


def init_db():
    is_pg = bool(DATABASE_URL)
    pk_def = "SERIAL PRIMARY KEY" if is_pg else "INTEGER PRIMARY KEY AUTOINCREMENT"
    real_def = "DOUBLE PRECISION" if is_pg else "REAL"

    with db() as conn:
        conn.execute(f"""CREATE TABLE IF NOT EXISTS users (
            id {pk_def},
            user_id TEXT UNIQUE NOT NULL,
            nickname TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )""")
        conn.execute(f"""CREATE TABLE IF NOT EXISTS music_tracks (
            id {pk_def},
            title TEXT NOT NULL, artist TEXT NOT NULL, category TEXT NOT NULL,
            duration_seconds INTEGER, audio_url TEXT, cover_url TEXT,
            is_active INTEGER NOT NULL DEFAULT 1
        )""")
        conn.execute(f"""CREATE TABLE IF NOT EXISTS sessions (
            id {pk_def}, user_id TEXT, session_title TEXT NOT NULL DEFAULT 'Study Session',
            started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            ended_at TEXT, is_guest INTEGER NOT NULL DEFAULT 0
        )""")

        if not is_pg:
            columns = [
                row["name"]
                for row in conn.execute("PRAGMA table_info(sessions)").fetchall()
            ]
            if "session_title" not in columns:
                conn.execute("""
                    ALTER TABLE sessions
                    ADD COLUMN session_title TEXT NOT NULL DEFAULT 'Study Session'
                """)

        conn.execute(f"""CREATE TABLE IF NOT EXISTS detection_events (
            id {pk_def}, session_id INTEGER,
            status TEXT NOT NULL, confidence {real_def} NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(session_id) REFERENCES sessions(id)
        )""")

    sync_music_tracks()

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()

    try:
        yield
    finally:
        stop_model_process()

app = FastAPI(title="ARTOVISION Backend API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500", "http://localhost:5500",
        "http://127.0.0.1:5501", "http://localhost:5501",
        "http://127.0.0.1:8000", "http://localhost:8000",
    ],
    allow_origin_regex=r"https://.*\.onrender\.com",
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)

# MUSIC DIRECTORY
MUSIC_DIR = Path(__file__).resolve().parent / "audio"

app.mount(
    "/audio",
    StaticFiles(directory=MUSIC_DIR),
    name="audio"
)

class DetectionInput(BaseModel):
    status: str
    confidence: float = Field(ge=0, le=1)
    session_id: Optional[int] = None


class EyeFeaturesInput(BaseModel):
    right_ear: float = Field(ge=0)
    left_ear: float = Field(ge=0)
    average_ear: float = Field(ge=0)
    eye_closed: bool
    blink_count: int = Field(ge=0)
    closed_duration: float = Field(ge=0)
    long_closure: bool
    perclos: float = Field(ge=0, le=1)


class GazeFeaturesInput(BaseModel):
    gaze_x: Optional[float] = None
    gaze_y: Optional[float] = None
    horizontal: str
    vertical: str


class ModelOutputInput(BaseModel):
    timestamp: str
    face_detected: bool
    fps: float = Field(ge=0)
    eye_features: Optional[EyeFeaturesInput] = None
    gaze_features: Optional[GazeFeaturesInput] = None
    attention_status: str


class SessionStartInput(BaseModel):
    user_id: Optional[str] = None
    is_guest: bool = True
    session_title: str = Field(
        default="Study Session",
        min_length=1,
        max_length=100
    )


class AuthInput(BaseModel):
    nickname: str = Field(min_length=3, max_length=20)
    password: str = Field(min_length=1, max_length=128)


class ProfileUpdateInput(BaseModel):
    user_id: str = Field(min_length=1, max_length=100)
    nickname: str = Field(min_length=3, max_length=20)


NICKNAME_PATTERN = re.compile(r"^[a-zA-Z0-9_]{3,20}$")


@app.post("/api/auth/signup")
def signup_user(payload: AuthInput):
    nickname = payload.nickname.strip()
    if not NICKNAME_PATTERN.match(nickname):
        raise HTTPException(
            400,
            "Nickname must be 3-20 characters and contain only letters, numbers, or underscores.",
        )
    if len(payload.password) < 8:
        raise HTTPException(400, "Password must contain at least 8 characters.")

    with db() as conn:
        existing = conn.execute(
            "SELECT id FROM users WHERE LOWER(nickname) = LOWER(?)",
            (nickname,),
        ).fetchone()
        if existing:
            raise HTTPException(
                409,
                "This nickname is already taken. Please choose another one.",
            )

        uid = str(uuid.uuid4())
        pw_hash = hash_password(payload.password)
        conn.execute(
            "INSERT INTO users (user_id, nickname, password_hash) VALUES (?, ?, ?)",
            (uid, nickname, pw_hash),
        )

    return {"user_id": uid, "nickname": nickname}


@app.post("/api/auth/login")
def login_user(payload: AuthInput):
    nickname = payload.nickname.strip()
    with db() as conn:
        user = conn.execute(
            "SELECT user_id, nickname, password_hash FROM users WHERE LOWER(nickname) = LOWER(?)",
            (nickname,),
        ).fetchone()

    if not user:
        raise HTTPException(
            404,
            "Account not found. Please check your nickname or create an account.",
        )

    if not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(401, "Incorrect password. Please try again.")

    return {"user_id": user["user_id"], "nickname": user["nickname"]}


@app.patch("/api/auth/profile")
def update_user_profile(payload: ProfileUpdateInput):
    nickname = payload.nickname.strip()
    if not NICKNAME_PATTERN.match(nickname):
        raise HTTPException(
            400,
            "Use 3-20 characters: letters, numbers, or underscores.",
        )

    with db() as conn:
        current = conn.execute(
            "SELECT user_id, nickname FROM users WHERE user_id = ?",
            (payload.user_id,),
        ).fetchone()
        if not current:
            raise HTTPException(404, "User account not found.")

        duplicate = conn.execute(
            "SELECT id FROM users WHERE user_id != ? AND LOWER(nickname) = LOWER(?)",
            (payload.user_id, nickname),
        ).fetchone()
        if duplicate:
            raise HTTPException(
                409,
                "This nickname is already taken. Please choose another one.",
            )

        old_nickname = current["nickname"]
        conn.execute(
            "UPDATE users SET nickname = ? WHERE user_id = ?",
            (nickname, payload.user_id),
        )
        if old_nickname != nickname:
            conn.execute(
                "UPDATE sessions SET user_id = ? WHERE is_guest = 0 AND user_id = ?",
                (nickname, old_nickname),
            )

    return {"user_id": payload.user_id, "nickname": nickname}

RECOMMENDATION_CATEGORY = {
    "Focused": "Ambient",
    "Distracted": "Focus",
    "Drowsy": "Energize",
}

def track_dict(row):
    return dict(row) if row else None

def choose_recommendation(status: str):
    category = RECOMMENDATION_CATEGORY.get(status)
    if category is None:
        raise HTTPException(400, "Unknown status. Use Focused, Distracted, or Drowsy.")
    with db() as conn:
        row = conn.execute("""SELECT id, title, artist, category, duration_seconds,
            audio_url, cover_url FROM music_tracks
            WHERE category = ? AND is_active = 1 ORDER BY RANDOM() LIMIT 1""",
            (category,)).fetchone()
        if row is None:
            row = conn.execute("""SELECT id, title, artist, category, duration_seconds,
                audio_url, cover_url FROM music_tracks
                WHERE is_active = 1 ORDER BY RANDOM() LIMIT 1""").fetchone()
    return track_dict(row)

@app.get("/api/health")
def health():
    return {"status": "ok", "service": "ARTOVISION Backend"}

@app.get("/api/music")
def get_music(category: Optional[str] = Query(None), q: Optional[str] = Query(None)):
    sql = """SELECT id, title, artist, category, duration_seconds, audio_url, cover_url
             FROM music_tracks WHERE is_active = 1"""
    params = []
    if category and category.lower() != "all":
        sql += " AND LOWER(category) = LOWER(?)"
        params.append(category)
    if q:
        sql += " AND (LOWER(title) LIKE LOWER(?) OR LOWER(artist) LIKE LOWER(?))"
        params.extend([f"%{q}%", f"%{q}%"])
    sql += " ORDER BY title"
    with db() as conn:
        rows = conn.execute(sql, params).fetchall()
    return {"items": [dict(row) for row in rows], "total": len(rows)}

@app.post("/api/sessions/start")
def start_session(payload: SessionStartInput):
    # Guest sessions are temporary and are not stored.
    if payload.is_guest:
        return {"session_id": None, "saved": False,
                "message": "Guest session started. This session will not be saved."}
    if not payload.user_id:
        raise HTTPException(400, "user_id is required for a saved session.")
    with db() as conn:
        if conn.is_postgres:
            session_id = conn.execute(
                """
                INSERT INTO sessions (user_id, is_guest, session_title)
                VALUES (?, 0, ?)
                RETURNING id
                """,
                (payload.user_id, payload.session_title.strip()),
            ).fetchone()["id"]
        else:
            cur = conn.execute(
                """
                INSERT INTO sessions (user_id, is_guest, session_title)
                VALUES (?, 0, ?)
                """,
                (payload.user_id, payload.session_title.strip()),
            )
            session_id = cur.lastrowid
    return {"session_id": session_id, "saved": True, "message": "Session started."}

@app.post("/api/sessions/{session_id}/end")
def end_session(session_id: int):
    with db() as conn:
        cur = conn.execute("""UPDATE sessions SET ended_at = CURRENT_TIMESTAMP
                              WHERE id = ? AND ended_at IS NULL""", (session_id,))
        if cur.rowcount == 0:
            raise HTTPException(404, "Session not found or already ended.")
    return {"session_id": session_id, "message": "Session ended."}

@app.post("/api/detect")
def receive_detection(payload: DetectionInput):
    allowed = {"Focused", "Distracted", "Drowsy"}
    if payload.status not in allowed:
        raise HTTPException(400, f"status must be one of: {', '.join(sorted(allowed))}")
    if payload.session_id is not None:
        with db() as conn:
            session = conn.execute("SELECT id, ended_at FROM sessions WHERE id = ?",
                                   (payload.session_id,)).fetchone()
            if session is None or session["ended_at"] is not None:
                raise HTTPException(404, "Active session not found.")
            conn.execute("""INSERT INTO detection_events (session_id, status, confidence)
                            VALUES (?, ?, ?)""",
                         (payload.session_id, payload.status, payload.confidence))
    return {
        "detected_status": payload.status,
        "confidence": payload.confidence,
        "recommendation": choose_recommendation(payload.status),
        "message": "Recommendation generated."
    }


@app.post("/api/model-output")
def receive_model_output(payload: ModelOutputInput):
    global latest_model_output

    latest_model_output = payload.model_dump()

    return {
        "success": True,
        "message": "Model output received successfully.",
        "data": latest_model_output
    }

@app.get("/api/model-output/latest")
def get_latest_model_output():

    if latest_model_output is None:
        return {
            "success": False,
            "message": "No model output received yet.",
            "data": None
        }

    return {
        "success": True,
        "data": latest_model_output
    }

# ==============================
# MODEL PROCESS CONTROL
# ==============================

@app.post("/api/model/start")
def start_model():

    global model_process
    global latest_model_output
    global latest_video_frame

    # Prevent duplicate model processes
    if model_process is not None and model_process.poll() is None:
        return {
            "success": True,
            "message": "Model is already running"
        }

    # Check model file
    if not MODEL_SCRIPT.exists():
        raise HTTPException(
            status_code=404,
            detail=f"Model script not found: {MODEL_SCRIPT}"
        )

    try:
        latest_model_output = None
        latest_video_frame = None

        process_options = {}

        if sys.platform == "win32":
            process_options["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP
        else:
            process_options["start_new_session"] = True

        model_process = subprocess.Popen(
            [get_model_python(), str(MODEL_SCRIPT)],
            cwd=str(PROJECT_ROOT),
            **process_options
        )

        # Wait briefly to catch immediate startup failures
        time.sleep(0.4)
        if model_process.poll() is not None:
            exit_code = model_process.returncode
            model_process = None
            raise RuntimeError(
                f"Model process exited immediately with code {exit_code}."
            )

        return {
            "success": True,
            "message": "Model started successfully",
            "pid": model_process.pid
        }

    except Exception as e:
        model_process = None

        raise HTTPException(
            status_code=500,
            detail=f"Failed to start model: {str(e)}"
        )


@app.post("/api/model/stop")
def stop_model():

    global latest_model_output
    global latest_video_frame

    stop_model_process()

    latest_model_output = None
    latest_video_frame = None

    return {
        "success": True,
        "message": "Model stopped successfully"
    }


def _format_utc_iso(ts_value):
    if not ts_value:
        return None
    if isinstance(ts_value, datetime):
        dt = ts_value if ts_value.tzinfo else ts_value.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
    text = str(ts_value).strip().replace(" ", "T")
    if text.endswith("+00"):
        text += ":00"
    if not text.endswith("Z") and "+" not in text:
        text += "Z"
    return text


def _parse_utc_timestamp(ts_value):
    if not ts_value:
        return None
    if isinstance(ts_value, datetime):
        return ts_value if ts_value.tzinfo else ts_value.replace(tzinfo=timezone.utc)
    text = str(ts_value).strip().replace("Z", "+00:00")
    if text.endswith("+00"):
        text += ":00"
    try:
        dt = datetime.fromisoformat(text)
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


@app.get("/api/sessions")
def get_sessions(user_id: str = Query(...)):
    with db() as conn:
        rows = conn.execute("""SELECT s.id, s.user_id, s.session_title, s.started_at, s.ended_at,
            COUNT(d.id) AS detection_count,
            SUM(CASE WHEN d.status = 'Focused' THEN 1 ELSE 0 END) AS focused_count,
            SUM(CASE WHEN d.status = 'Distracted' THEN 1 ELSE 0 END) AS distracted_count,
            SUM(CASE WHEN d.status = 'Drowsy' THEN 1 ELSE 0 END) AS drowsy_count
            FROM sessions s LEFT JOIN detection_events d ON d.session_id = s.id
            WHERE s.user_id = ? AND s.is_guest = 0 AND s.ended_at IS NOT NULL
            GROUP BY s.id, s.user_id, s.session_title, s.started_at, s.ended_at
            ORDER BY s.started_at DESC, s.id DESC""",
            (user_id,)).fetchall()

    items = []
    for row in rows:
        item = dict(row)
        start_dt = _parse_utc_timestamp(item["started_at"])
        end_dt = _parse_utc_timestamp(item["ended_at"])

        duration_seconds = 0
        if start_dt and end_dt:
            duration_seconds = max(0, int((end_dt - start_dt).total_seconds()))

        total_det = int(item["detection_count"] or 0)
        focused_cnt = int(item["focused_count"] or 0)
        distracted_cnt = int(item["distracted_count"] or 0)
        drowsy_cnt = int(item["drowsy_count"] or 0)

        if total_det > 0:
            focused_pct = round((focused_cnt / total_det) * 100)
            distracted_pct = round((distracted_cnt / total_det) * 100)
            drowsy_pct = max(0, 100 - focused_pct - distracted_pct)
        else:
            focused_pct = 100
            distracted_pct = 0
            drowsy_pct = 0

        item["started_at"] = _format_utc_iso(item["started_at"])
        item["ended_at"] = _format_utc_iso(item["ended_at"])
        item["duration_seconds"] = duration_seconds
        item["duration_minutes"] = max(1, round(duration_seconds / 60)) if duration_seconds > 0 else 1
        item["focused_count"] = focused_cnt
        item["distracted_count"] = distracted_cnt
        item["drowsy_count"] = drowsy_cnt
        item["focused_pct"] = focused_pct
        item["distracted_pct"] = distracted_pct
        item["drowsy_pct"] = drowsy_pct
        items.append(item)

    return {"items": items, "total": len(items)}


@app.post("/api/video-frame")
async def receive_video_frame(request: Request):
    global latest_video_frame

    latest_video_frame = await request.body()

    return {"success": True}


@app.get("/api/video-stream")
async def video_stream():

    async def generate_frames():
        last_frame = None

        while True:
            if latest_video_frame is not None:
                if latest_video_frame != last_frame:
                    last_frame = latest_video_frame

                    yield (
                        b"--frame\r\n"
                        b"Content-Type: image/jpeg\r\n\r\n"
                        + last_frame
                        + b"\r\n"
                    )

            await asyncio.sleep(0.03)

    return StreamingResponse(
        generate_frames(),
        media_type="multipart/x-mixed-replace; boundary=frame"
    )


@app.get("/")
def serve_app_entry():
    return RedirectResponse(url="/app.html")


if MODEL_WEIGHTS_DIR.exists():
    app.mount(
        "/model/weights",
        StaticFiles(directory=MODEL_WEIGHTS_DIR),
        name="model-weights",
    )

if FRONTEND_DIR.exists():
    app.mount(
        "/",
        StaticFiles(directory=FRONTEND_DIR, html=True),
        name="frontend",
    )
