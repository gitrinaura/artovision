
import numpy as np


class GazeEstimator:
    def __init__(self):
        # Eye contour landmarks
        self.RIGHT_EYE = [33, 160, 158, 133, 153, 144]
        self.LEFT_EYE = [362, 385, 387, 263, 373, 380]

        # Iris landmarks
        self.RIGHT_IRIS = [468, 469, 470, 471, 472]
        self.LEFT_IRIS = [473, 474, 475, 476, 477]

        # Direction thresholds
        self.LEFT_THRESHOLD = 0.42
        self.RIGHT_THRESHOLD = 0.58

        self.UP_THRESHOLD = 0.35
        self.DOWN_THRESHOLD = 0.65

    def calculate_iris_position(self, landmarks, eye_indices, iris_indices):
        """
        Calculate iris position relative to eye boundaries.
        """

        eye_points = landmarks[eye_indices][:, :2]
        iris_points = landmarks[iris_indices][:, :2]

        # Calculate iris center
        iris_center = np.mean(iris_points, axis=0)

        # Determine eye boundaries
        min_x = np.min(eye_points[:, 0])
        max_x = np.max(eye_points[:, 0])

        min_y = np.min(eye_points[:, 1])
        max_y = np.max(eye_points[:, 1])

        eye_width = max_x - min_x
        eye_height = max_y - min_y

        if eye_width < 1e-6 or eye_height < 1e-6:
            return None

        # Normalize iris position within eye boundaries
        gaze_x = (iris_center[0] - min_x) / eye_width
        gaze_y = (iris_center[1] - min_y) / eye_height

        return gaze_x, gaze_y

    def estimate_direction(self, gaze_x, gaze_y):
        """
        Estimate horizontal and vertical gaze direction.
        """

        # Horizontal direction
        if gaze_x < self.LEFT_THRESHOLD:
            horizontal = "Left"
        elif gaze_x > self.RIGHT_THRESHOLD:
            horizontal = "Right"
        else:
            horizontal = "Center"

        # Vertical direction
        if gaze_y < self.UP_THRESHOLD:
            vertical = "Up"
        elif gaze_y > self.DOWN_THRESHOLD:
            vertical = "Down"
        else:
            vertical = "Center"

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

        # Average both eye positions
        gaze_x = (right_position[0] + left_position[0]) / 2
        gaze_y = (right_position[1] + left_position[1]) / 2

        horizontal, vertical = self.estimate_direction(
            gaze_x, gaze_y
        )

        return {
            "gaze_x": float(gaze_x),
            "gaze_y": float(gaze_y),
            "horizontal": horizontal,
            "vertical": vertical
        }
