"""
Prototype Eye Tracking & Visual Attention Monitoring berbasis webcam.
Pipeline: Webcam -> Face Detection -> Eye Detection -> Pupil Localization
        -> Gaze Direction Estimation -> Focus/Attention Monitoring

Install:
    python -m pip install opencv-python numpy matplotlib

Run:
    python eye_tracking_prototype.py

Tekan Q atau ESC untuk keluar.
Catatan: gaze direction dan attention score adalah estimasi kasar, bukan eye tracker medis/profesional.
"""
import time
from collections import deque

import cv2
import numpy as np
import matplotlib.pyplot as plt



# -------------------- 1. SETTINGS --------------------
CAMERA_INDEX = 0
CAMERA_WIDTH = 1280
CAMERA_HEIGHT = 720

SMOOTHING_WINDOW = 8
CENTER_THRESHOLD = 0.38   # lebar zona tengah relatif terhadap lebar eye ROI

FACE_CASCADE_PATH = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
EYE_CASCADE_PATH = cv2.data.haarcascades + "haarcascade_eye.xml"

face_cascade = cv2.CascadeClassifier(FACE_CASCADE_PATH)
eye_cascade = cv2.CascadeClassifier(EYE_CASCADE_PATH)
if face_cascade.empty() or eye_cascade.empty():
    raise RuntimeError("Haar Cascade gagal dimuat. Periksa instalasi OpenCV.")


# -------------------- 2. SESSION DATA --------------------
start_time = time.perf_counter()
frame_count = 0
face_detected_frames = 0
center_gaze_frames = 0
left_gaze_frames = 0
right_gaze_frames = 0
away_frames = 0
blink_count = 0
blink_state = False
last_blink_time = 0.0
blink_times = deque(maxlen=60)
gaze_history = deque(maxlen=SMOOTHING_WINDOW)
attention_history = []
time_history = []


def draw_text(frame, text, pos, scale=0.58, color=(255, 255, 255), thickness=2):
    cv2.putText(frame, text, pos, cv2.FONT_HERSHEY_SIMPLEX, scale, color,
                thickness, cv2.LINE_AA)


def find_pupil(eye_gray):
    """Roughly locate the darkest pupil blob inside an eye crop."""
    if eye_gray.size == 0 or eye_gray.shape[0] < 8 or eye_gray.shape[1] < 8:
        return None
    # Ignore the upper/lower edges where eyelids and shadows commonly appear.
    h, w = eye_gray.shape
    inner = eye_gray[int(h * 0.18):int(h * 0.82), int(w * 0.08):int(w * 0.92)]
    if inner.size == 0:
        return None
    blurred = cv2.GaussianBlur(inner, (5, 5), 0)
    _, mask = cv2.threshold(blurred, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    candidates = []
    inner_area = inner.shape[0] * inner.shape[1]
    for contour in contours:
        area = cv2.contourArea(contour)
        if 0.008 * inner_area <= area <= 0.35 * inner_area:
            M = cv2.moments(contour)
            if M["m00"] > 0:
                cx = int(M["m10"] / M["m00"]) + int(w * 0.08)
                cy = int(M["m01"] / M["m00"]) + int(h * 0.18)
                candidates.append((area, cx, cy))
    if not candidates:
        return None
    # Select the largest plausible dark region (usually pupil, but may be shadow).
    _, px, py = max(candidates, key=lambda item: item[0])
    return px, py



def classify_gaze(pupil_x, eye_w):
    """Classify pupil position as left/center/right relative to detected eye crop."""
    relative_x = pupil_x / max(1, eye_w)
    if relative_x < 0.5 - CENTER_THRESHOLD / 2:
        return "LEFT"
    if relative_x > 0.5 + CENTER_THRESHOLD / 2:
        return "RIGHT"
    return "CENTER"



def draw_panel(frame, elapsed, gaze, status, blink_count, attention):
    panel_h = 165
    cv2.rectangle(frame, (12, 12), (420, panel_h), (25, 25, 35), -1)
    cv2.rectangle(frame, (12, 12), (420, panel_h), (130, 90, 220), 2)
    draw_text(frame, "EYE TRACKING PROTOTYPE", (28, 40), 0.62, (210, 170, 255))
    draw_text(frame, f"Gaze direction : {gaze}", (28, 72), 0.56)
    draw_text(frame, f"Status         : {status}", (28, 103), 0.52)
    draw_text(frame, f"Attention      : {attention:.0f}%", (28, 134), 0.52, (130, 255, 160))
    draw_text(frame, f"Blink count: {blink_count} | Session: {elapsed:.1f}s", (28, 157), 0.48)



# -------------------- 3. CAMERA INITIALIZATION --------------------
cap = cv2.VideoCapture(CAMERA_INDEX, cv2.CAP_DSHOW)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, CAMERA_WIDTH)
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, CAMERA_HEIGHT)

if not cap.isOpened():
    raise RuntimeError("Webcam tidak dapat dibuka. Coba CAMERA_INDEX = 1 atau tutup aplikasi lain.")

print("Webcam aktif. Tekan Q atau ESC untuk keluar.")

try:
    while True:
        ret, frame = cap.read()
        if not ret:
            print("Frame gagal dibaca.")
            break
        frame = cv2.flip(frame, 1)
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        faces = face_cascade.detectMultiScale(gray, scaleFactor=1.2, minNeighbors=5, minSize=(100, 100))
        now = time.perf_counter()
        elapsed = now - start_time
        frame_count += 1

        gaze = "NO EYES"
        status = "Face not detected"
        detected_eye_count = 0
        gaze_votes = []

        if len(faces) > 0:
            face_detected_frames += 1
            # Use largest detected face
            x, y, w, h = max(faces, key=lambda box: box[2] * box[3])
            cv2.rectangle(frame, (x, y), (x + w, y + h), (60, 220, 80), 2)
            draw_text(frame, "FACE", (x, max(20, y - 8)), 0.5, (60, 220, 80))

            # Eye detection restricted to upper half of face
            upper_face = gray[y:y + int(h * 0.62), x:x + w]
            eyes = eye_cascade.detectMultiScale(upper_face, scaleFactor=1.1, minNeighbors=5, minSize=(18, 12))
            eyes = sorted(eyes, key=lambda e: e[0])[:2]
            detected_eye_count = len(eyes)

            for ex, ey, ew, eh in eyes:
                eye_x, eye_y = x + ex, y + ey
                eye_crop = gray[eye_y:eye_y + eh, eye_x:eye_x + ew]
                cv2.rectangle(frame, (eye_x, eye_y), (eye_x + ew, eye_y + eh), (255, 180, 0), 2)
                pupil = find_pupil(eye_crop)
                if pupil is not None:
                    px, py = pupil
                    gaze_votes.append(classify_gaze(px, ew))
                    cv2.circle(frame, (eye_x + px, eye_y + py), 3, (0, 0, 255), -1)
                    cv2.circle(frame, (eye_x + px, eye_y + py), 7, (0, 0, 255), 1)

            if gaze_votes:
                # Combine both eye estimates; center wins when available.
                if gaze_votes.count("CENTER") >= 1:
                    raw_gaze = "CENTER"
                elif gaze_votes.count("LEFT") >= gaze_votes.count("RIGHT"):
                    raw_gaze = "LEFT"
                else:
                    raw_gaze = "RIGHT"
                gaze_history.append(raw_gaze)
                gaze = max(set(gaze_history), key=gaze_history.count)
                status = "Looking at screen" if gaze == "CENTER" else "Looking away / off-center"
            else:
                status = "Eyes not detected clearly"
                gaze = "UNCERTAIN"

        # Blink approximation: face is present, but eye detector misses both eyes.
        if len(faces) > 0 and detected_eye_count == 0:
            if not blink_state and now - last_blink_time > 0.15:
                blink_count += 1
                last_blink_time = now
                blink_times.append(now)
            blink_state = True
        else:
            blink_state = False

        if gaze == "CENTER":
            center_gaze_frames += 1
        elif gaze == "LEFT":
            left_gaze_frames += 1
        elif gaze == "RIGHT":
            right_gaze_frames += 1
        elif gaze in ("NO EYES", "UNCERTAIN"):
            away_frames += 1

        # Attention score is the percentage of valid frames classified CENTER.
        valid_gaze_frames = center_gaze_frames + left_gaze_frames + right_gaze_frames
        attention = 100 * center_gaze_frames / max(1, valid_gaze_frames)
        attention_history.append(attention)
        time_history.append(elapsed)

        draw_panel(frame, elapsed, gaze, status, blink_count, attention)
        draw_text(frame, "Q / ESC: quit", (18, frame.shape[0] - 18), 0.5, (230, 230, 230))
        cv2.imshow("Eye Tracking & Visual Attention", frame)


        key = cv2.waitKey(1) & 0xFF
        if key == ord("q") or key == 27:
            break
finally:
    cap.release()
    cv2.destroyAllWindows()
    print("Webcam ditutup.")


# -------------------- 4. SESSION SUMMARY --------------------
if frame_count > 0:
    valid_frames = center_gaze_frames + left_gaze_frames + right_gaze_frames
    center_pct = 100 * center_gaze_frames / max(1, valid_frames)
    left_pct = 100 * left_gaze_frames / max(1, valid_frames)
    right_pct = 100 * right_gaze_frames / max(1, valid_frames)
    face_pct = 100 * face_detected_frames / frame_count
    print("\n--- SESSION SUMMARY ---")
    print(f"Duration              : {time_history[-1]:.1f} seconds")
    print(f"Face detected         : {face_pct:.1f}% frames")
    print(f"Center gaze           : {center_pct:.1f}% of valid gaze frames")
    print(f"Left gaze             : {left_pct:.1f}% of valid gaze frames")
    print(f"Right gaze            : {right_pct:.1f}% of valid gaze frames")
    print(f"Blink estimate        : {blink_count}")

