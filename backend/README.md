# ARTOVISION Backend (prototype)

## Setup (Windows)

Open a terminal in this folder:

```bash
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

PowerShell activation:
```powershell
.\venv\Scripts\Activate.ps1
```

Open:
- API: http://127.0.0.1:8000
- API docs: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/api/health

The SQLite database `artovision.db` is created automatically.

## Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Check server |
| GET | `/api/music` | Get music catalogue; optional `category` and `q` |
| POST | `/api/sessions/start` | Start a saved or guest session |
| POST | `/api/sessions/{id}/end` | End a saved session |
| POST | `/api/detect` | Receive model status and get a music recommendation |
| GET | `/api/sessions?user_id=...` | Get a user's saved sessions |

## Test detection endpoint

POST to `/api/detect`:

```json
{
  "status": "Distracted",
  "confidence": 0.87,
  "session_id": null
}
```

Statuses supported: `Focused`, `Distracted`, `Drowsy`.

## Prototype notes

- Seed tracks are placeholders, not playable audio.
- Recommendation rules are simple and editable in `main.py`.
- Guest sessions are not stored.
- `user_id` is currently accepted from the client without backend authentication. This is for local prototyping only; implement server-side authentication before using real user accounts or personal data.
- Audio and cover URLs are empty until a real catalogue is connected.
