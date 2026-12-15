
import numpy as np


class GazeEstimator:
    def __init__(self, gaze_alpha=0.30, hysteresis=0.02):
        # Eye contour landmarks
        self.RIGHT_EYE = [33, 160, 158, 133, 153, 144]
        self.LEFT_EYE = [362, 385, 387, 263, 373, 380]

        # Iris landmarks
        self.RIGHT_IRIS = [468, 469, 470, 471, 472]
        self.LEFT_IRIS = [473, 474, 475, 476, 477]

        # Direction thresholds
        self.LEFT_THRESHOLD = 0.40
        self.RIGHT_THRESHOLD = 0.60

        self.UP_THRESHOLD = 0.35
        self.DOWN_THRESHOLD = 0.72

        # Temporal smoothing & hysteresis for stable gaze output
        self.gaze_alpha = gaze_alpha
        self.hysteresis = hysteresis
        self._prev_gaze_x = None
        self._prev_gaze_y = None
        self._last_horizontal = "Center"
        self._last_vertical = "Center"

        # Cheek and nose landmarks for head-turn fallback
        self.NOSE_TIP = 1
        self.LEFT_FACE = 234
        self.RIGHT_FACE = 454
        self.HEAD_YAW_THRESHOLD = 0.22

    def reset(self):
        self._prev_gaze_x = None
        self._prev_gaze_y = None
        self._last_horizontal = "Center"
        self._last_vertical = "Center"

    def _smooth_gaze(self, gaze_x, gaze_y):
        if self._prev_gaze_x is None or self._prev_gaze_y is None:
            smoothed_x = gaze_x
            smoothed_y = gaze_y
        else:
            a = self.gaze_alpha
            smoothed_x = a * gaze_x + (1.0 - a) * self._prev_gaze_x
            smoothed_y = a * gaze_y + (1.0 - a) * self._prev_gaze_y

        self._prev_gaze_x = smoothed_x
        self._prev_gaze_y = smoothed_y
        return smoothed_x, smoothed_y

    def calculate_iris_position(self, landmarks, eye_indices, iris_indices):
        """
        Calculate iris position relative to head-roll-aligned eye boundaries.
        """

        eye_points = landmarks[eye_indices][:, :2]
        iris_points = landmarks[iris_indices][:, :2]

        # Calculate iris center
        iris_center = np.mean(iris_points, axis=0)

        # Align axes to eye corners so head tilt (roll) does not skew gaze
        corner_a = eye_points[0]
        corner_b = eye_points[3]
        left_corner, right_corner = (
            (corner_a, corner_b)
            if corner_a[0] <= corner_b[0]
            else (corner_b, corner_a)
        )

        corner_vec = right_corner - left_corner
        corner_dist = float(np.linalg.norm(corner_vec))
        if corner_dist < 1e-6:
            return None

        axis_x = corner_vec / corner_dist
        axis_y = np.array([-axis_x[1], axis_x[0]], dtype=np.float32)

        rel_eye = eye_points - left_corner
        proj_x = rel_eye @ axis_x
        proj_y = rel_eye @ axis_y

        min_x = float(np.min(proj_x))
        max_x = float(np.max(proj_x))
        min_y = float(np.min(proj_y))
        max_y = float(np.max(proj_y))

        eye_width = max_x - min_x
        eye_height = max_y - min_y

        if eye_width < 1e-6 or eye_height < 1e-6:
            return None

        # Prevent partial squinting from amplifying vertical noise
        effective_height = max(eye_height, 0.25 * eye_width)
        center_y = (min_y + max_y) / 2.0

        rel_iris = iris_center - left_corner
        iris_x = float(rel_iris @ axis_x)
        iris_y = float(rel_iris @ axis_y)

        # Normalize iris position within eye boundaries
        gaze_x = (iris_x - min_x) / eye_width
        gaze_y = 0.5 + (iris_y - center_y) / effective_height

        return gaze_x, gaze_y

    def estimate_head_horizontal(self, landmarks):
        """
        Detect obvious horizontal head turns as fallback when iris stays centered.
        """
        if len(landmarks) <= self.RIGHT_FACE:
            return None

        left_x = float(landmarks[self.LEFT_FACE][0])
        right_x = float(landmarks[self.RIGHT_FACE][0])
        nose_x = float(landmarks[self.NOSE_TIP][0])

        face_width = abs(right_x - left_x)
        if face_width < 1e-6:
            return None

        yaw_ratio = (nose_x - (left_x + right_x) / 2.0) / face_width
        if yaw_ratio < -self.HEAD_YAW_THRESHOLD:
            return "Left"
        if yaw_ratio > self.HEAD_YAW_THRESHOLD:
            return "Right"
        return None

    def estimate_direction(self, gaze_x, gaze_y):
        """
        Estimate horizontal and vertical gaze direction with hysteresis.
        """
        h = self.hysteresis

        # Horizontal direction with hysteresis
        if self._last_horizontal == "Left":
            if gaze_x >= self.LEFT_THRESHOLD + h:
                horizontal = (
                    "Right" if gaze_x > self.RIGHT_THRESHOLD + h else "Center"
                )
            else:
                horizontal = "Left"
        elif self._last_horizontal == "Right":
            if gaze_x <= self.RIGHT_THRESHOLD - h:
                horizontal = (
                    "Left" if gaze_x < self.LEFT_THRESHOLD - h else "Center"
                )
            else:
                horizontal = "Right"
        else:
            if gaze_x < self.LEFT_THRESHOLD - h:
                horizontal = "Left"
            elif gaze_x > self.RIGHT_THRESHOLD + h:
                horizontal = "Right"
            else:
                horizontal = "Center"

        # Vertical direction with hysteresis
        if self._last_vertical == "Up":
            if gaze_y >= self.UP_THRESHOLD + h:
                vertical = (
                    "Down" if gaze_y > self.DOWN_THRESHOLD + h else "Center"
                )
            else:
                vertical = "Up"
        elif self._last_vertical == "Down":
            if gaze_y <= self.DOWN_THRESHOLD - h:
                vertical = (
                    "Up" if gaze_y < self.UP_THRESHOLD - h else "Center"
                )
            else:
                vertical = "Down"
        else:
            if gaze_y < self.UP_THRESHOLD - h:
                vertical = "Up"
            elif gaze_y > self.DOWN_THRESHOLD + h:
                vertical = "Down"
            else:
                vertical = "Center"

        self._last_horizontal = horizontal
        self._last_vertical = vertical

        return horizontal, vertical

    def extract_gaze(self, landmarks, eye_features=None):
        """
        Estimate gaze direction using both eyes.
        """

        if eye_features is not None and eye_features["eye_closed"]:
            return {
                "gaze_x": None,
                "gaze_y": None,
                "horizontal": "Unknown",
                "vertical": "Unknown"
            }

        right_position = self.calculate_iris_position(
            landmarks,
            self.RIGHT_EYE,
            self.RIGHT_IRIS
        )

        left_position = self.calculate_iris_position(
            landmarks,
            self.LEFT_EYE,
            self.LEFT_IRIS
        )

        if right_position is None or left_position is None:
            return {
                "gaze_x": None,
                "gaze_y": None,
                "horizontal": "Unknown",
                "vertical": "Unknown"
            }

        # Average both eye positions and smooth across frames
        raw_x = (right_position[0] + left_position[0]) / 2
        raw_y = (right_position[1] + left_position[1]) / 2
        gaze_x, gaze_y = self._smooth_gaze(raw_x, raw_y)

        horizontal, vertical = self.estimate_direction(
            gaze_x, gaze_y
        )

        if horizontal == "Center":
            head_horizontal = self.estimate_head_horizontal(landmarks)
            if head_horizontal is not None:
                horizontal = head_horizontal

        return {
            "gaze_x": float(gaze_x),
            "gaze_y": float(gaze_y),
            "horizontal": horizontal,
            "vertical": vertical
        }
