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


from pathlib import Path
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


def draw_face_landmarks(frame, landmarks):
    h, w = frame.shape[:2]

    # Draw the full face landmark set.
    for point in landmarks:
        cv2.circle(frame, to_pixel(point, w, h), 1,
                   FACE_COLOR, -1, cv2.LINE_AA)

    # Highlight eye contours and iris landmarks.
    draw_connections(frame, landmarks, RIGHT_EYE, EYE_COLOR)
    draw_connections(frame, landmarks, LEFT_EYE, EYE_COLOR)
    draw_points(frame, landmarks, RIGHT_IRIS, IRIS_COLOR, 3)
    draw_points(frame, landmarks, LEFT_IRIS, IRIS_COLOR, 3)

    # Mark approximate iris centers.
    for index in (468, 473):
        if index < len(landmarks):
            cv2.circle(frame, to_pixel(landmarks[index], w, h),
                       5, (0, 255, 100), 2, cv2.LINE_AA)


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


def main():
    landmarker = create_landmarker()
    processor = LandmarkProcessor(alpha=0.35)
    eye_extractor = EyeFeatureExtractor(
        ear_threshold=0.23,
        blink_consecutive_frames=1,
        long_closure_threshold=1.5,
        perclos_window=10.0
    )
    gaze_estimator = GazeEstimator()
    attention_analyzer = AttentionAnalyzer(
        away_duration=2.0
    )
    output_formatter = ModelOutputFormatter()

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

    print("ARTOVISION MediaPipe Face Landmarker is running.")
    print("Press Q or ESC to quit.")

    previous_time = time.perf_counter()
    fps = 0.0
    last_timestamp_ms = -1
    last_output_time = 0
    previous_time = time.perf_counter()
    fps = 0.0
    last_timestamp_ms = -1

    last_output_time = 0
    last_send_time = 0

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

                draw_face_landmarks(frame, smoothed_landmarks)

            else:
                processor.reset()
                eye_extractor.reset()
                eye_features = None
                gaze_features = None
                attention_analyzer.reset()
                attention_status = "Uncertain"
                model_output = output_formatter.build_output(
                    face_detected=False,
                    fps=fps,
                    attention_status="Uncertain"
                )

            # Print model output once per second
            
            # Send model output to FastAPI once per second
            current_time = time.time()

            if current_time - last_send_time >= 1.0:

                try:
                    response = requests.post(
                        API_URL,
                        json=model_output,
                        timeout=1
                    )

                    response.raise_for_status()

                    print("Model output sent successfully!")

                except requests.RequestException as error:
                    print(f"Backend connection error: {error}")

                last_send_time = current_time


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
            cv2.rectangle(frame, (12, 12), (460, 465), (35, 30, 45), -1)
            cv2.rectangle(frame, (12, 12), (460, 465), (150, 110, 230), 2)

            cv2.putText(frame, "ARTOVISION - MEDIAPIPE LANDMARKER",
                        (25, 38), cv2.FONT_HERSHEY_SIMPLEX, 0.52,
                        (220, 195, 255), 2, cv2.LINE_AA)

            face_label = "Detected" if face_detected else "Not detected"
            face_color = (80, 240, 120) if face_detected else (80, 100, 255)

            cv2.putText(frame, f"Face: {face_label}", (25, 68),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.58,
                        face_color, 2, cv2.LINE_AA)
            cv2.putText(frame, f"Landmarks: {landmark_count}   FPS: {fps:.1f}",
                        (25, 98), cv2.FONT_HERSHEY_SIMPLEX, 0.52,
                        (255, 255, 255), 2, cv2.LINE_AA)

            if eye_features is not None:
                cv2.putText(
                    frame,
                    f"EAR: {eye_features['average_ear']:.3f}",
                    (25, 130),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.7,
                    (255, 255, 255),
                    2
                )

                cv2.putText(
                    frame,
                    f"Blinks: {eye_features['blink_count']}",
                    (25, 160),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.7,
                    (255, 255, 255),
                    2
                )

                cv2.putText(
                    frame,
                    f"Eye: {'Closed' if eye_features['eye_closed'] else 'Open'}",
                    (25, 190),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.7,
                    (255, 255, 255),
                    2
                )

                cv2.putText(
                    frame,
                    f"Closed Duration: {eye_features['closed_duration']:.2f}s",
                    (25, 220),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.55,
                    (255, 255, 255),
                    2
                )

                cv2.putText(
                    frame,
                    f"Long Closure: {'Yes' if eye_features['long_closure'] else 'No'}",
                    (25, 250),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.55,
                    (255, 255, 255),
                    2
                )

                cv2.putText(
                    frame,
                    f"PERCLOS: {eye_features['perclos'] * 100:.1f}%",
                    (25, 280),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.55,
                    (255, 255, 255),
                    2
                )

            if gaze_features is not None:
                cv2.putText(
                    frame,
                    f"Gaze X: {gaze_features['horizontal']}",
                    (25, 310),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.6,
                    (255, 255, 255),
                    2
                )

                cv2.putText(
                    frame,
                    f"Gaze Y: {gaze_features['vertical']}",
                    (25, 340),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.6,
                    (255, 255, 255),
                    2
                )

            if gaze_features is not None and gaze_features["gaze_x"] is not None:
                cv2.putText(
                    frame,
                    f"Raw X: {gaze_features['gaze_x']:.2f}",
                    (25, 370),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.6,
                    (255, 255, 255),
                    2
                )

                cv2.putText(
                    frame,
                    f"Raw Y: {gaze_features['gaze_y']:.2f}",
                    (25, 400),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.6,
                    (255, 255, 255),
                    2
                )

            if face_detected:
                cv2.putText(
                    frame,
                    f"Attention: {attention_status}",
                    (25, 435),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.6,
                    (255, 255, 255),
                    2
                )
            
            cv2.putText(frame, "Q / ESC: quit", (18, h - 20),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.55,
                        (230, 230, 230), 1, cv2.LINE_AA)

            cv2.imshow("ARTOVISION - MediaPipe Face Landmarker", frame)

            key = cv2.waitKey(1) & 0xFF
            if key == ord("q") or key == 27:
                break


    finally:
        camera.release()
        landmarker.close()
        cv2.destroyAllWindows()
        print("Webcam and MediaPipe Face Landmarker closed.")


if __name__ == "__main__":
    main()
