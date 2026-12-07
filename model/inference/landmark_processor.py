"""
ARTOVISION - Landmark Processing

Functions:
1. Landmark Smoothing using Exponential Moving Average (EMA)
2. Landmark Normalization based on face size

Input:
    MediaPipe Face Landmarks

Output:
    Smoothed landmarks
    Normalized landmarks
"""

import numpy as np


class LandmarkProcessor:

    def __init__(self, alpha=0.35):
        """
        alpha:
            Smoothing factor.
            Nilai kecil = lebih halus, tetapi lebih lambat merespons.
            Nilai besar = lebih responsif, tetapi lebih sensitif terhadap noise.
        """

        self.alpha = alpha
        self.previous_landmarks = None

        # Landmark indices used for face normalization
        self.LEFT_FACE = 234
        self.RIGHT_FACE = 454

    # -----------------------------------------------------
    # 1. CONVERT MEDIAPIPE LANDMARKS TO NUMPY ARRAY
    # -----------------------------------------------------

    def landmarks_to_array(self, landmarks):
        """
        Mengubah objek MediaPipe landmarks menjadi
        array NumPy berisi koordinat x, y, dan z.
        """

        points = np.array(
            [[point.x, point.y, point.z] for point in landmarks],
            dtype=np.float32
        )

        return points

    # -----------------------------------------------------
    # 2. LANDMARK SMOOTHING
    # -----------------------------------------------------

    def smooth_landmarks(self, current_landmarks):
        """
        Menghaluskan pergerakan landmark menggunakan EMA.

        Formula:
        Smoothed(t) = alpha * Current(t)
                      + (1-alpha) * Smoothed(t-1)
        """

        if self.previous_landmarks is None:
            smoothed = current_landmarks.copy()

        else:
            smoothed = (
                self.alpha * current_landmarks
                + (1 - self.alpha) * self.previous_landmarks
            )

        self.previous_landmarks = smoothed.copy()

        return smoothed

    # -----------------------------------------------------
    # 3. LANDMARK NORMALIZATION
    # -----------------------------------------------------

    def normalize_landmarks(self, landmarks):
        """
        Menormalisasi koordinat berdasarkan ukuran wajah.

        Titik tengah wajah digunakan sebagai origin.
        Jarak antara landmark sisi kiri dan kanan wajah
        digunakan sebagai faktor skala.
        """

        left_face = landmarks[self.LEFT_FACE]
        right_face = landmarks[self.RIGHT_FACE]

        # Calculate face center
        face_center = (left_face + right_face) / 2

        # Calculate face width
        face_width = np.linalg.norm(
            right_face[:2] - left_face[:2]
        )

        # Prevent division by zero
        if face_width < 1e-6:
            return landmarks.copy()

        # Normalize x, y, and z coordinates
        normalized = landmarks.copy()

        normalized[:, 0] = (
            landmarks[:, 0] - face_center[0]
        ) / face_width

        normalized[:, 1] = (
            landmarks[:, 1] - face_center[1]
        ) / face_width

        normalized[:, 2] = (
            landmarks[:, 2] - face_center[2]
        ) / face_width

        return normalized

    # -----------------------------------------------------
    # 4. PROCESS LANDMARKS
    # -----------------------------------------------------

    def process(self, landmarks):
        """
        Main processing pipeline:

        MediaPipe Landmarks
                |
                v
        Convert to NumPy Array
                |
                v
        Landmark Smoothing
                |
                v
        Landmark Normalization
                |
                v
        Processed Landmarks
        """

        # Convert MediaPipe landmarks
        current = self.landmarks_to_array(landmarks)

        # Apply smoothing
        smoothed = self.smooth_landmarks(current)

        # Apply normalization
        normalized = self.normalize_landmarks(smoothed)

        return smoothed, normalized

    # -----------------------------------------------------
    # 5. RESET PROCESSOR
    # -----------------------------------------------------

    def reset(self):
        """
        Reset smoothing history.
        Dipanggil ketika wajah tidak terdeteksi.
        """

        self.previous_landmarks = None