"""
ARTOVISION - Eye Tracking Prototype (Stage 1)
Webcam -> MediaPipe Face Landmarker -> face / eye / iris landmark visualization.

Install:
    python -m pip install mediapipe opencv-python numpy

Place the model asset at:
    model/weights/face_landmarker.task

This file should be saved in:
    model/inference/artovision_eye_tracking.py

Run:
    python artovision_eye_tracking.py

Press Q or ESC to quit.
"""


from collections import Counter
from pathlib import Path
import queue
import signal
import threading
import time
import requests

import cv2
import mediapipe as mp
import numpy as np
from landmark_processor import LandmarkProcessor
from eyefeature_extractor import EyeFeatureExtractor
from gaze_estimator import GazeEstimator
from attention_analyzer import AttentionAnalyzer
import json
from model_output import ModelOutputFormatter

CAMERA_INDEX = 0
CAMERA_WIDTH = 1280
CAMERA_HEIGHT = 720
MAX_FACES = 1

# This script is in model/inference; the model is in model/weights.
MODEL_PATH = Path(__file__).resolve().parents[1] / "weights" / "face_landmarker.task"
API_URL = "http://127.0.0.1:8000/api/model-output"
VIDEO_FRAME_URL = "http://127.0.0.1:8000/api/video-frame"

# MediaPipe Face Landmarker eye and iris landmark indices.
RIGHT_EYE = [33, 160, 158, 133, 153, 144, 33]
LEFT_EYE = [362, 385, 387, 263, 373, 380, 362]
RIGHT_IRIS = [468, 469, 470, 471, 472]
LEFT_IRIS = [473, 474, 475, 476, 477]

FACE_COLOR = (150, 110, 230)  # BGR
EYE_COLOR = (0, 220, 255)
IRIS_COLOR = (0, 80, 255)


def to_pixel(landmark, width, height):

    # Support MediaPipe landmark object and NumPy array
    if isinstance(landmark, np.ndarray):
        x_coord = landmark[0]
        y_coord = landmark[1]
    else:
        x_coord = landmark.x
        y_coord = landmark.y

    x = max(0, min(width - 1, int(x_coord * width)))
    y = max(0, min(height - 1, int(y_coord * height)))

    return x, y


def draw_connections(frame, landmarks, indices, color, thickness=2):
    h, w = frame.shape[:2]
    points = [to_pixel(landmarks[i], w, h) for i in indices if i < len(landmarks)]
    if len(points) >= 2:
        cv2.polylines(
            frame, [np.asarray(points, dtype=np.int32)],
            False, color, thickness, cv2.LINE_AA
        )


def draw_points(frame, landmarks, indices, color, radius=2):
    h, w = frame.shape[:2]
    for index in indices:
        if index < len(landmarks):
            cv2.circle(frame, to_pixel(landmarks[index], w, h),
                       radius, color, -1, cv2.LINE_AA)


#def draw_face_landmarks(frame, landmarks):
 #   h, w = frame.shape[:2]

    # Draw the full face landmark set.
  #  for point in landmarks:
   #     cv2.circle(frame, to_pixel(point, w, h), 1,
    #               FACE_COLOR, -1, cv2.LINE_AA)

    # Highlight eye contours and iris landmarks.
    #draw_connections(frame, landmarks, RIGHT_EYE, EYE_COLOR)
    #draw_connections(frame, landmarks, LEFT_EYE, EYE_COLOR)
    #draw_points(frame, landmarks, RIGHT_IRIS, IRIS_COLOR, 3)
    #draw_points(frame, landmarks, LEFT_IRIS, IRIS_COLOR, 3)

    # Mark approximate iris centers.
    #for index in (468, 473):
     #   if index < len(landmarks):
      #      cv2.circle(frame, to_pixel(landmarks[index], w, h),
       #                5, (0, 255, 100), 2, cv2.LINE_AA)


def create_landmarker():
    if not MODEL_PATH.exists():
        raise FileNotFoundError(
            "Face Landmarker model asset not found. Expected file:\n"
            f"{MODEL_PATH}\n"
            "Download face_landmarker.task and place it in model/weights/."
        )

    options = mp.tasks.vision.FaceLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=str(MODEL_PATH)),
        running_mode=mp.tasks.vision.RunningMode.VIDEO,
        num_faces=MAX_FACES,
        min_face_detection_confidence=0.5,
        min_face_presence_confidence=0.5,
        min_tracking_confidence=0.5,
        output_face_blendshapes=False,
        output_facial_transformation_matrixes=False,
    )
    return mp.tasks.vision.FaceLandmarker.create_from_options(options)


def handle_stop_signal(signum, frame):
    raise KeyboardInterrupt


class AsyncLatestPoster:
    """Send only the latest HTTP payload in a background daemon thread."""

    def __init__(self, sender_fn):
        self._queue = queue.Queue(maxsize=1)
        self._stop_event = threading.Event()
        self._sender_fn = sender_fn
        self._session = requests.Session()
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()

    def submit(self, payload):
        if self._stop_event.is_set():
            return
        try:
            self._queue.get_nowait()
        except queue.Empty:
            pass
        try:
            self._queue.put_nowait(payload)
        except queue.Full:
            pass

    def _run(self):
        while not self._stop_event.is_set():
            try:
                payload = self._queue.get(timeout=0.2)
            except queue.Empty:
                continue
            if payload is None:
                break
            self._sender_fn(self._session, payload)

    def close(self):
        self._stop_event.set()
        self.submit(None)
        self._session.close()


def _send_model_output(session, payload):
    try:
        response = session.post(API_URL, json=payload, timeout=1)
        response.raise_for_status()
        print("Model output sent successfully!")
    except requests.RequestException as error:
        print(f"Backend connection error: {error}")


def _send_video_frame(session, frame_bytes):
    try:
        session.post(
            VIDEO_FRAME_URL,
            data=frame_bytes,
            headers={"Content-Type": "image/jpeg"},
            timeout=0.5
        )
    except requests.RequestException:
        pass


def aggregate_model_outputs(outputs):
    """
    Pick the dominant attention_status over the recent window while keeping
    the corresponding latest frame metrics intact.
    """
    if not outputs:
        return None
    if len(outputs) == 1:
        return outputs[0]

    statuses = [item["attention_status"] for item in outputs]
    drowsy_count = statuses.count("Drowsy")
    if drowsy_count >= max(2, int(len(statuses) * 0.25)):
        winning_status = "Drowsy"
    else:
        counts = Counter(statuses)
        top_count = max(counts.values())
        winning_status = next(
            status for status in reversed(statuses) if counts[status] == top_count
        )

    for item in reversed(outputs):
        if item["attention_status"] == winning_status:
            return item

    return outputs[-1]


def main():
    signal.signal(signal.SIGINT, handle_stop_signal)
    signal.signal(signal.SIGTERM, handle_stop_signal)
    if hasattr(signal, "SIGBREAK"):
        signal.signal(signal.SIGBREAK, handle_stop_signal)

    landmarker = create_landmarker()
    processor = LandmarkProcessor(alpha=0.45)
    eye_extractor = EyeFeatureExtractor(
        ear_threshold=0.23,
        blink_consecutive_frames=2,
        long_closure_threshold=1.5,
        perclos_window=10.0
    )
    gaze_estimator = GazeEstimator()
    attention_analyzer = AttentionAnalyzer(
        away_duration=2.0
    )
    output_formatter = ModelOutputFormatter()
    output_poster = AsyncLatestPoster(_send_model_output)
    frame_poster = AsyncLatestPoster(_send_video_frame)

    # CAP_DSHOW is suitable for Windows. If it fails on your setup,
    # replace this with cv2.VideoCapture(CAMERA_INDEX).
    camera = cv2.VideoCapture(CAMERA_INDEX, cv2.CAP_DSHOW)
    camera.set(cv2.CAP_PROP_FRAME_WIDTH, CAMERA_WIDTH)
    camera.set(cv2.CAP_PROP_FRAME_HEIGHT, CAMERA_HEIGHT)

    if not camera.isOpened():
        landmarker.close()
        raise RuntimeError(
            "Webcam could not be opened. Try CAMERA_INDEX = 1 "
            "or close other applications using the camera."
        )

    print("ARTOVISION Eye Tracking is running.")
    print("Live camera stream is available through FastAPI.")
    print("Press CTRL+C in the terminal to stop.")

    previous_time = time.perf_counter()
    fps = 0.0
    last_timestamp_ms = -1
    last_output_time = 0
    last_send_time = 0
    last_frame_send_time = 0
    FRAME_SEND_INTERVAL = 1 / 15  # Target 15 FPS
    FACE_LOST_GRACE_SECONDS = 0.4
    face_lost_since = None
    recent_outputs = []

    try:
        while True:
            success, frame = camera.read()
            if not success:
                print("Could not read webcam frame.")
                break

            frame = cv2.flip(frame, 1)
            h, w = frame.shape[:2]

            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(
                image_format=mp.ImageFormat.SRGB,
                data=rgb_frame
            )

            # VIDEO mode needs strictly increasing timestamps.
            timestamp_ms = int(time.perf_counter() * 1000)
            timestamp_ms = max(timestamp_ms, last_timestamp_ms + 1)
            last_timestamp_ms = timestamp_ms

            result = landmarker.detect_for_video(mp_image, timestamp_ms)

            face_detected = len(result.face_landmarks) > 0
            landmark_count = 0

            if face_detected:
                face_lost_since = None
                landmarks = result.face_landmarks[0]
                landmark_count = len(landmarks)

                smoothed_landmarks, normalized_landmarks = processor.process(
                    landmarks
                )

                # Extract eye features
                eye_features = eye_extractor.extract_features(
                    normalized_landmarks
                )

                gaze_features = gaze_estimator.extract_gaze(
                    normalized_landmarks,
                    eye_features
                )

                attention_status = attention_analyzer.analyze(
                    gaze_features,
                    eye_features
                )

                model_output = output_formatter.build_output(
                    face_detected=face_detected,
                    fps=fps,
                    eye_features=eye_features,
                    gaze_features=gaze_features,
                    attention_status=attention_status
                )
                recent_outputs.append(model_output)

               # draw_face_landmarks(frame, smoothed_landmarks)

            else:
                now_mono = time.monotonic()
                if face_lost_since is None:
                    face_lost_since = now_mono

                if now_mono - face_lost_since < FACE_LOST_GRACE_SECONDS:
                    model_output = recent_outputs[-1] if recent_outputs else output_formatter.build_output(
                        face_detected=False,
                        fps=fps,
                        attention_status="Uncertain"
                    )
                else:
                    processor.reset()
                    eye_extractor.reset()
                    gaze_estimator.reset()
                    eye_features = None
                    gaze_features = None
                    attention_analyzer.reset()
                    attention_status = "Uncertain"
                    model_output = output_formatter.build_output(
                        face_detected=False,
                        fps=fps,
                        attention_status="Uncertain"
                    )
                    recent_outputs.append(model_output)

            # Send stabilized model output to FastAPI once per second (non-blocking)
            current_time = time.time()

            if current_time - last_send_time >= 1.0:
                aggregated_output = aggregate_model_outputs(recent_outputs) or model_output
                output_poster.submit(aggregated_output)
                recent_outputs.clear()
                last_send_time = current_time

            # Print model output once per second
            if current_time - last_output_time >= 1.0:
                print(json.dumps(model_output, indent=4))
                last_output_time = current_time

            now = time.perf_counter()
            delta = now - previous_time
            if delta > 0:
                instant_fps = 1.0 / delta
                fps = instant_fps if fps == 0 else 0.85 * fps + 0.15 * instant_fps
            previous_time = now

            # Information panel.
            # Send processed webcam frame to FastAPI (non-blocking)
            current_time = time.time()

            if current_time - last_frame_send_time >= FRAME_SEND_INTERVAL:

                success, buffer = cv2.imencode(
                    ".jpg",
                    frame,
                    [cv2.IMWRITE_JPEG_QUALITY, 80]
                )

                if success:
                    frame_poster.submit(buffer.tobytes())

                last_frame_send_time = current_time

    except KeyboardInterrupt:
        print("Stopping eye tracking model...")

    finally:
        output_poster.close()
        frame_poster.close()
        camera.release()
        landmarker.close()
        print("Webcam and MediaPipe Face Landmarker closed.")


if __name__ == "__main__":
    main()
