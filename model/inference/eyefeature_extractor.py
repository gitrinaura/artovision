import time
import numpy as np
from collections import deque


class EyeFeatureExtractor:
    def __init__(
        self,
        ear_threshold=0.23,
        blink_consecutive_frames=2,
        long_closure_threshold=1.5,
        perclos_window=10.0,
        adaptive_calibration=True
    ):
        self.ear_threshold = ear_threshold
        self.blink_consecutive_frames = blink_consecutive_frames
        self.long_closure_threshold = long_closure_threshold
        self.perclos_window = perclos_window
        self.adaptive_calibration = adaptive_calibration

        self.closed_frames = 0
        self.blink_count = 0
        self.eye_closed = False

        self.closed_start_time = None

        # Adaptive open-eye EAR baseline calibration
        self._calibration_samples = []
        self._calibration_target = 30
        self.baseline_open_ear = None
        self.effective_ear_threshold = ear_threshold

        # Store completed eye-closure intervals
        self.closed_intervals = deque()

        # MediaPipe eye landmark indices
        self.RIGHT_EYE = [33, 160, 158, 133, 153, 144]
        self.LEFT_EYE = [362, 385, 387, 263, 373, 380]

    def _update_calibration(self, average_ear):
        if not self.adaptive_calibration or self.baseline_open_ear is not None:
            return

        # Only sample plausible open-eye frames so early blinks/closures
        # do not pull the threshold down.
        if average_ear > 0.18:
            self._calibration_samples.append(average_ear)

        if len(self._calibration_samples) >= self._calibration_target:
            open_ear = float(np.percentile(self._calibration_samples, 75))
            self.baseline_open_ear = open_ear
            self.effective_ear_threshold = float(
                np.clip(0.72 * open_ear, 0.17, 0.27)
            )

    def calculate_ear(self, landmarks, eye_indices):
        points = landmarks[eye_indices][:, :2]

        p1, p2, p3, p4, p5, p6 = points

        vertical_1 = np.linalg.norm(p2 - p6)
        vertical_2 = np.linalg.norm(p3 - p5)
        horizontal = np.linalg.norm(p1 - p4)

        if horizontal < 1e-6:
            return 0.0

        ear = (vertical_1 + vertical_2) / (2.0 * horizontal)

        return float(ear)

    def calculate_perclos(self, current_time):
        window_start = current_time - self.perclos_window

        # Remove intervals outside the observation window
        while (
            self.closed_intervals
            and self.closed_intervals[0][1] <= window_start
        ):
            self.closed_intervals.popleft()

        total_closed_time = 0.0

        # Calculate overlap between closed intervals and window
        for start, end in self.closed_intervals:
            overlap_start = max(start, window_start)
            overlap_end = min(end, current_time)

            if overlap_end > overlap_start:
                total_closed_time += overlap_end - overlap_start

        # Include current ongoing eye closure
        if self.closed_start_time is not None:
            overlap_start = max(
                self.closed_start_time,
                window_start
            )
            overlap_end = current_time

            if overlap_end > overlap_start:
                total_closed_time += overlap_end - overlap_start

        perclos = total_closed_time / self.perclos_window

        return min(perclos, 1.0)

    def extract_features(self, landmarks):
        current_time = time.monotonic()

        right_ear = self.calculate_ear(
            landmarks, self.RIGHT_EYE
        )

        left_ear = self.calculate_ear(
            landmarks, self.LEFT_EYE
        )

        average_ear = (right_ear + left_ear) / 2.0
        self._update_calibration(average_ear)

        # Detect eye closure
        if average_ear < self.effective_ear_threshold:

            self.closed_frames += 1

            if not self.eye_closed:
                self.eye_closed = True
                self.closed_start_time = current_time

        else:
            # Count blink after eyes reopen
            if (
                self.closed_frames >= self.blink_consecutive_frames
                and self.eye_closed
            ):
                self.blink_count += 1

                if self.closed_start_time is not None:
                    self.closed_intervals.append(
                        (self.closed_start_time, current_time)
                    )

            self.closed_frames = 0
            self.eye_closed = False
            self.closed_start_time = None

        # Calculate eye closure duration
        if self.eye_closed and self.closed_start_time is not None:
            closed_duration = current_time - self.closed_start_time
        else:
            closed_duration = 0.0

        # Detect prolonged eye closure
        long_closure = (
            self.eye_closed
            and closed_duration >= self.long_closure_threshold
        )

        # Calculate PERCLOS
        perclos = self.calculate_perclos(current_time)

        return {
            "right_ear": right_ear,
            "left_ear": left_ear,
            "average_ear": average_ear,
            "eye_closed": self.eye_closed,
            "blink_count": self.blink_count,
            "closed_duration": closed_duration,
            "long_closure": long_closure,
            "perclos": perclos
        }

    def reset(self):
        # Reset active closure when face is lost
        # Keep completed intervals and blink count
        self.closed_frames = 0
        self.eye_closed = False
        self.closed_start_time = None
