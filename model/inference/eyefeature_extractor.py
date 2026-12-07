import numpy as np


class EyeFeatureExtractor:
    def __init__(self, ear_threshold=0.24, blink_consecutive_frames=1):
        self.ear_threshold = ear_threshold
        self.blink_consecutive_frames = blink_consecutive_frames

        self.closed_frames = 0
        self.blink_count = 0
        self.eye_closed = False

        # MediaPipe eye landmark indices
        self.RIGHT_EYE = [33, 160, 158, 133, 153, 144]
        self.LEFT_EYE = [362, 385, 387, 263, 373, 380]

    def calculate_ear(self, landmarks, eye_indices):
        """
        Calculate Eye Aspect Ratio (EAR)
        using six eye landmarks.
        """

        points = landmarks[eye_indices][:, :2]

        p1, p2, p3, p4, p5, p6 = points

        vertical_1 = np.linalg.norm(p2 - p6)
        vertical_2 = np.linalg.norm(p3 - p5)
        horizontal = np.linalg.norm(p1 - p4)

        if horizontal < 1e-6:
            return 0.0

        ear = (vertical_1 + vertical_2) / (2.0 * horizontal)

        return float(ear)

    def extract_features(self, landmarks):
        """
        Extract EAR values and blink information.
        """

        right_ear = self.calculate_ear(
            landmarks, self.RIGHT_EYE
        )

        left_ear = self.calculate_ear(
            landmarks, self.LEFT_EYE
        )

        average_ear = (right_ear + left_ear) / 2.0

        # Eye closure detection
        if average_ear < self.ear_threshold:
            self.closed_frames += 1
            self.eye_closed = True
        else:
            if (
                self.closed_frames >= self.blink_consecutive_frames
                and self.eye_closed
            ):
                self.blink_count += 1

            self.closed_frames = 0
            self.eye_closed = False

        return {
            "right_ear": right_ear,
            "left_ear": left_ear,
            "average_ear": average_ear,
            "eye_closed": self.eye_closed,
            "blink_count": self.blink_count
        }

    def reset(self):
        self.closed_frames = 0
        self.eye_closed = False
