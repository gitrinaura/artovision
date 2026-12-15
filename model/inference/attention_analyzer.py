import time


class AttentionAnalyzer:
    def __init__(
        self,
        away_duration=2.0,
        perclos_drowsy_threshold=0.40,
        center_recovery_grace=0.35,
        blink_hold_duration=0.45
    ):
        self.away_duration = away_duration
        self.perclos_drowsy_threshold = perclos_drowsy_threshold
        self.center_recovery_grace = center_recovery_grace
        self.blink_hold_duration = blink_hold_duration

        self.away_start_time = None
        self.center_since = None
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

        # Detect drowsiness from prolonged closure or high PERCLOS
        is_long_closure = bool(eye_features.get("long_closure"))
        perclos = float(eye_features.get("perclos") or 0.0)
        if is_long_closure or perclos >= self.perclos_drowsy_threshold:
            self.away_start_time = None
            self.center_since = None
            self.current_status = "Drowsy"
            return self.current_status

        # Hold current status during brief normal blinks so UI does not flicker
        if eye_features["eye_closed"]:
            closed_duration = float(eye_features.get("closed_duration") or 0.0)
            if (
                closed_duration < self.blink_hold_duration
                and self.current_status in ("On-screen", "Away")
            ):
                return self.current_status

            self.away_start_time = None
            self.center_since = None
            self.current_status = "Uncertain"
            return self.current_status

        horizontal = gaze_features["horizontal"]
        vertical = gaze_features.get("vertical", "Center")

        # Unknown gaze direction
        if horizontal == "Unknown" or vertical == "Unknown":
            self.reset()
            return self.current_status

        is_looking_away = (
            horizontal in ("Left", "Right")
            or vertical in ("Up", "Down")
        )

        # User looks toward the center
        if not is_looking_away:
            if self.away_start_time is None:
                self.center_since = None
                self.current_status = "On-screen"
                return self.current_status

            # Grace period avoids 1-frame threshold jitter resetting away duration
            if self.center_since is None:
                self.center_since = current_time

            if current_time - self.center_since >= self.center_recovery_grace:
                self.away_start_time = None
                self.center_since = None
                self.current_status = "On-screen"
            return self.current_status

        # User looks away horizontally or vertically
        self.center_since = None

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
        self.center_since = None
        self.current_status = "Uncertain"
