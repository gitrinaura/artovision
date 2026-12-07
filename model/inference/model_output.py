from datetime import datetime, timezone


class ModelOutputFormatter:

    def build_output(
        self,
        face_detected,
        fps,
        eye_features=None,
        gaze_features=None,
        attention_status="Uncertain"
    ):
        """
        Combine model analysis results into one structured output.
        """

        output = {
            "timestamp": datetime.now(timezone.utc).isoformat(),

            "face_detected": bool(face_detected),

            "fps": round(float(fps), 2),

            "eye_features": None,

            "gaze_features": None,

            "attention_status": attention_status
        }

        # Add eye analysis results
        if face_detected and eye_features is not None:
            output["eye_features"] = {
                "right_ear": round(
                    eye_features["right_ear"], 3
                ),
                "left_ear": round(
                    eye_features["left_ear"], 3
                ),
                "average_ear": round(
                    eye_features["average_ear"], 3
                ),
                "eye_closed": bool(
                    eye_features["eye_closed"]
                ),
                "blink_count": int(
                    eye_features["blink_count"]
                ),
                "closed_duration": round(
                    eye_features["closed_duration"], 2
                ),
                "long_closure": bool(
                    eye_features["long_closure"]
                ),
                "perclos": round(
                    eye_features["perclos"], 4
                )
            }

        # Add gaze estimation results
        if face_detected and gaze_features is not None:
            output["gaze_features"] = {
                "gaze_x": (
                    round(gaze_features["gaze_x"], 3)
                    if gaze_features["gaze_x"] is not None
                    else None
                ),
                "gaze_y": (
                    round(gaze_features["gaze_y"], 3)
                    if gaze_features["gaze_y"] is not None
                    else None
                ),
                "horizontal": gaze_features["horizontal"],
                "vertical": gaze_features["vertical"]
            }

        return output
