import time


class AttentionAnalyzer:
    def __init__(self, away_duration=2.0):
        self.away_duration = away_duration

        self.away_start_time = None
        self.current_status = "Uncertain"

    def analyze(self, gaze_features, eye_features):
        """
        Analyze visual attention based on gaze and eye features.
        """

        current_time = time.monotonic()

        # Check whether required features are available
        if gaze_features is None or eye_features is None:
            self.reset()
            return self.current_status

        # Closed eyes are not sufficient to determine attention
        if eye_features["eye_closed"]:
            self.away_start_time = None
            self.current_status = "Uncertain"
            return self.current_status

        horizontal = gaze_features["horizontal"]

        # Unknown gaze direction
        if horizontal == "Unknown":
            self.reset()
            return self.current_status

        # User looks toward the center
        if horizontal == "Center":
            self.away_start_time = None
            self.current_status = "On-screen"
            return self.current_status

        # User looks away horizontally
        if horizontal in ["Left", "Right"]:

            if self.away_start_time is None:
                self.away_start_time = current_time

            away_time = current_time - self.away_start_time

            if away_time >= self.away_duration:
                self.current_status = "Away"
            else:
                self.current_status = "On-screen"

        return self.current_status

    def reset(self):
        self.away_start_time = None
        self.current_status = "Uncertain"
