// ======================================
// ARTOVISION - BROWSER EYE TRACKING PIPELINE
// Ported from Python (landmark_processor, eyefeature_extractor,
// gaze_estimator, attention_analyzer, artovision_eyetracking)
// ======================================

(function () {
    const VISION_BUNDLE_URL =
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs";
    const VISION_WASM_URL =
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm";

    function norm2(dx, dy) {
        return Math.hypot(dx, dy);
    }

    function percentile(values, p) {
        if (!values.length) return 0;
        const sorted = [...values].sort((a, b) => a - b);
        const idx = (p / 100) * (sorted.length - 1);
        const lo = Math.floor(idx);
        const hi = Math.ceil(idx);
        if (lo === hi) return sorted[lo];
        const frac = idx - lo;
        return sorted[lo] * (1 - frac) + sorted[hi] * frac;
    }

    // --------------------------------------
    // 1. LANDMARK PROCESSOR
    // --------------------------------------
    class LandmarkProcessor {
        constructor(alpha = 0.45) {
            this.alpha = alpha;
            this.previousLandmarks = null;
            this.LEFT_FACE = 234;
            this.RIGHT_FACE = 454;
        }

        landmarksToArray(landmarks) {
            // Mirror X (1 - x) to match mirrored video preview (like cv2.flip(frame, 1))
            return landmarks.map(pt => [1 - pt.x, pt.y, pt.z]);
        }

        smoothLandmarks(current) {
            if (!this.previousLandmarks) {
                const copy = current.map(p => [...p]);
                this.previousLandmarks = current.map(p => [...p]);
                return copy;
            }

            const a = this.alpha;
            const b = 1 - a;
            const smoothed = current.map((pt, i) => {
                const prev = this.previousLandmarks[i];
                return [
                    a * pt[0] + b * prev[0],
                    a * pt[1] + b * prev[1],
                    a * pt[2] + b * prev[2]
                ];
            });

            this.previousLandmarks = smoothed.map(p => [...p]);
            return smoothed;
        }

        normalizeLandmarks(landmarks) {
            const leftFace = landmarks[this.LEFT_FACE];
            const rightFace = landmarks[this.RIGHT_FACE];

            const cx = (leftFace[0] + rightFace[0]) / 2;
            const cy = (leftFace[1] + rightFace[1]) / 2;
            const cz = (leftFace[2] + rightFace[2]) / 2;

            const faceWidth = norm2(
                rightFace[0] - leftFace[0],
                rightFace[1] - leftFace[1]
            );

            if (faceWidth < 1e-6) {
                return landmarks.map(p => [...p]);
            }

            return landmarks.map(p => [
                (p[0] - cx) / faceWidth,
                (p[1] - cy) / faceWidth,
                (p[2] - cz) / faceWidth
            ]);
        }

        process(landmarks) {
            const current = this.landmarksToArray(landmarks);
            const smoothed = this.smoothLandmarks(current);
            const normalized = this.normalizeLandmarks(smoothed);
            return { smoothed, normalized };
        }

        reset() {
            this.previousLandmarks = null;
        }
    }

    // --------------------------------------
    // 2. EYE FEATURE EXTRACTOR
    // --------------------------------------
    class EyeFeatureExtractor {
        constructor({
            earThreshold = 0.23,
            blinkConsecutiveFrames = 2,
            longClosureThreshold = 1.5,
            perclosWindow = 10.0,
            adaptiveCalibration = true
        } = {}) {
            this.earThreshold = earThreshold;
            this.blinkConsecutiveFrames = blinkConsecutiveFrames;
            this.longClosureThreshold = longClosureThreshold;
            this.perclosWindow = perclosWindow;
            this.adaptiveCalibration = adaptiveCalibration;

            this.closedFrames = 0;
            this.blinkCount = 0;
            this.eyeClosed = false;
            this.closedStartTime = null;

            this._calibrationSamples = [];
            this._calibrationTarget = 30;
            this.baselineOpenEar = null;
            this.effectiveEarThreshold = earThreshold;

            this.closedIntervals = [];
            this.RIGHT_EYE = [33, 160, 158, 133, 153, 144];
            this.LEFT_EYE = [362, 385, 387, 263, 373, 380];
        }

        _updateCalibration(averageEar) {
            if (!this.adaptiveCalibration || this.baselineOpenEar !== null) {
                return;
            }
            if (averageEar > 0.18) {
                this._calibrationSamples.push(averageEar);
            }
            if (this._calibrationSamples.length >= this._calibrationTarget) {
                const openEar = percentile(this._calibrationSamples, 75);
                this.baselineOpenEar = openEar;
                this.effectiveEarThreshold = Math.max(
                    0.17,
                    Math.min(0.27, 0.72 * openEar)
                );
            }
        }

        calculateEar(landmarks, eyeIndices) {
            const [p1, p2, p3, p4, p5, p6] = eyeIndices.map(i => landmarks[i]);
            const v1 = norm2(p2[0] - p6[0], p2[1] - p6[1]);
            const v2 = norm2(p3[0] - p5[0], p3[1] - p5[1]);
            const h = norm2(p1[0] - p4[0], p1[1] - p4[1]);
            if (h < 1e-6) return 0.0;
            return (v1 + v2) / (2.0 * h);
        }

        calculatePerclos(currentTimeSec) {
            const windowStart = currentTimeSec - this.perclosWindow;
            while (
                this.closedIntervals.length > 0 &&
                this.closedIntervals[0][1] <= windowStart
            ) {
                this.closedIntervals.shift();
            }

            let totalClosedTime = 0.0;
            for (const [start, end] of this.closedIntervals) {
                const s = Math.max(start, windowStart);
                const e = Math.min(end, currentTimeSec);
                if (e > s) totalClosedTime += e - s;
            }

            if (this.closedStartTime !== null) {
                const s = Math.max(this.closedStartTime, windowStart);
                if (currentTimeSec > s) {
                    totalClosedTime += currentTimeSec - s;
                }
            }

            return Math.min(totalClosedTime / this.perclosWindow, 1.0);
        }

        extractFeatures(landmarks) {
            const currentTimeSec = performance.now() / 1000;
            const rightEar = this.calculateEar(landmarks, this.RIGHT_EYE);
            const leftEar = this.calculateEar(landmarks, this.LEFT_EYE);
            const averageEar = (rightEar + leftEar) / 2.0;

            this._updateCalibration(averageEar);

            if (averageEar < this.effectiveEarThreshold) {
                this.closedFrames += 1;
                if (!this.eyeClosed) {
                    this.eyeClosed = true;
                    this.closedStartTime = currentTimeSec;
                }
            } else {
                if (
                    this.closedFrames >= this.blinkConsecutiveFrames &&
                    this.eyeClosed
                ) {
                    this.blinkCount += 1;
                    if (this.closedStartTime !== null) {
                        this.closedIntervals.push([
                            this.closedStartTime,
                            currentTimeSec
                        ]);
                    }
                }
                this.closedFrames = 0;
                this.eyeClosed = false;
                this.closedStartTime = null;
            }

            const closedDuration =
                this.eyeClosed && this.closedStartTime !== null
                    ? currentTimeSec - this.closedStartTime
                    : 0.0;

            const longClosure =
                this.eyeClosed && closedDuration >= this.longClosureThreshold;

            const perclos = this.calculatePerclos(currentTimeSec);

            return {
                right_ear: Number(rightEar.toFixed(3)),
                left_ear: Number(leftEar.toFixed(3)),
                average_ear: Number(averageEar.toFixed(3)),
                eye_closed: this.eyeClosed,
                blink_count: this.blinkCount,
                closed_duration: Number(closedDuration.toFixed(2)),
                long_closure: longClosure,
                perclos: Number(perclos.toFixed(4))
            };
        }

        reset() {
            this.closedFrames = 0;
            this.eyeClosed = false;
            this.closedStartTime = null;
        }
    }

    // --------------------------------------
    // 3. GAZE ESTIMATOR
    // --------------------------------------
    class GazeEstimator {
        constructor(gazeAlpha = 0.30, hysteresis = 0.02) {
            this.RIGHT_EYE = [33, 160, 158, 133, 153, 144];
            this.LEFT_EYE = [362, 385, 387, 263, 373, 380];
            this.RIGHT_IRIS = [468, 469, 470, 471, 472];
            this.LEFT_IRIS = [473, 474, 475, 476, 477];

            this.LEFT_THRESHOLD = 0.40;
            this.RIGHT_THRESHOLD = 0.60;
            this.UP_THRESHOLD = 0.35;
            this.DOWN_THRESHOLD = 0.72;

            this.gazeAlpha = gazeAlpha;
            this.hysteresis = hysteresis;
            this._prevGazeX = null;
            this._prevGazeY = null;
            this._lastHorizontal = "Center";
            this._lastVertical = "Center";

            this.NOSE_TIP = 1;
            this.LEFT_FACE = 234;
            this.RIGHT_FACE = 454;
            this.HEAD_YAW_THRESHOLD = 0.22;
        }

        reset() {
            this._prevGazeX = null;
            this._prevGazeY = null;
            this._lastHorizontal = "Center";
            this._lastVertical = "Center";
        }

        _smoothGaze(gazeX, gazeY) {
            let sx = gazeX;
            let sy = gazeY;
            if (this._prevGazeX !== null && this._prevGazeY !== null) {
                const a = this.gazeAlpha;
                sx = a * gazeX + (1 - a) * this._prevGazeX;
                sy = a * gazeY + (1 - a) * this._prevGazeY;
            }
            this._prevGazeX = sx;
            this._prevGazeY = sy;
            return [sx, sy];
        }

        calculateIrisPosition(landmarks, eyeIndices, irisIndices) {
            const eyePoints = eyeIndices.map(i => landmarks[i]);
            const irisPoints = irisIndices.map(i => landmarks[i]);
            if (eyePoints.some(p => !p) || irisPoints.some(p => !p)) return null;

            const irisCenter = [
                irisPoints.reduce((s, p) => s + p[0], 0) / irisPoints.length,
                irisPoints.reduce((s, p) => s + p[1], 0) / irisPoints.length
            ];

            const cornerA = eyePoints[0];
            const cornerB = eyePoints[3];
            const [leftCorner, rightCorner] =
                cornerA[0] <= cornerB[0]
                    ? [cornerA, cornerB]
                    : [cornerB, cornerA];

            const vx = rightCorner[0] - leftCorner[0];
            const vy = rightCorner[1] - leftCorner[1];
            const cornerDist = norm2(vx, vy);
            if (cornerDist < 1e-6) return null;

            const axX = vx / cornerDist;
            const axY = vy / cornerDist;
            const ayX = -axY;
            const ayY = axX;

            const projX = [];
            const projY = [];
            for (const p of eyePoints) {
                const rx = p[0] - leftCorner[0];
                const ry = p[1] - leftCorner[1];
                projX.push(rx * axX + ry * axY);
                projY.push(rx * ayX + ry * ayY);
            }

            const minX = Math.min(...projX);
            const maxX = Math.max(...projX);
            const minY = Math.min(...projY);
            const maxY = Math.max(...projY);

            const eyeWidth = maxX - minX;
            const eyeHeight = maxY - minY;
            if (eyeWidth < 1e-6 || eyeHeight < 1e-6) return null;

            const effectiveHeight = Math.max(eyeHeight, 0.25 * eyeWidth);
            const centerY = (minY + maxY) / 2.0;

            const irx = irisCenter[0] - leftCorner[0];
            const iry = irisCenter[1] - leftCorner[1];
            const irisX = irx * axX + iry * axY;
            const irisY = irx * ayX + iry * ayY;

            return [
                (irisX - minX) / eyeWidth,
                0.5 + (irisY - centerY) / effectiveHeight
            ];
        }

        estimateHeadHorizontal(landmarks) {
            if (landmarks.length <= this.RIGHT_FACE) return null;
            const leftX = landmarks[this.LEFT_FACE][0];
            const rightX = landmarks[this.RIGHT_FACE][0];
            const noseX = landmarks[this.NOSE_TIP][0];
            const faceWidth = Math.abs(rightX - leftX);
            if (faceWidth < 1e-6) return null;

            const yawRatio = (noseX - (leftX + rightX) / 2.0) / faceWidth;
            if (yawRatio < -this.HEAD_YAW_THRESHOLD) return "Left";
            if (yawRatio > this.HEAD_YAW_THRESHOLD) return "Right";
            return null;
        }

        estimateDirection(gazeX, gazeY) {
            const h = this.hysteresis;
            let horizontal;
            if (this._lastHorizontal === "Left") {
                if (gazeX >= this.LEFT_THRESHOLD + h) {
                    horizontal = gazeX > this.RIGHT_THRESHOLD + h ? "Right" : "Center";
                } else {
                    horizontal = "Left";
                }
            } else if (this._lastHorizontal === "Right") {
                if (gazeX <= this.RIGHT_THRESHOLD - h) {
                    horizontal = gazeX < this.LEFT_THRESHOLD - h ? "Left" : "Center";
                } else {
                    horizontal = "Right";
                }
            } else if (gazeX < this.LEFT_THRESHOLD - h) {
                horizontal = "Left";
            } else if (gazeX > this.RIGHT_THRESHOLD + h) {
                horizontal = "Right";
            } else {
                horizontal = "Center";
            }

            let vertical;
            if (this._lastVertical === "Up") {
                if (gazeY >= this.UP_THRESHOLD + h) {
                    vertical = gazeY > this.DOWN_THRESHOLD + h ? "Down" : "Center";
                } else {
                    vertical = "Up";
                }
            } else if (this._lastVertical === "Down") {
                if (gazeY <= this.DOWN_THRESHOLD - h) {
                    vertical = gazeY < this.UP_THRESHOLD - h ? "Up" : "Center";
                } else {
                    vertical = "Down";
                }
            } else if (gazeY < this.UP_THRESHOLD - h) {
                vertical = "Up";
            } else if (gazeY > this.DOWN_THRESHOLD + h) {
                vertical = "Down";
            } else {
                vertical = "Center";
            }

            this._lastHorizontal = horizontal;
            this._lastVertical = vertical;
            return [horizontal, vertical];
        }

        extractGaze(landmarks, eyeFeatures = null) {
            if (eyeFeatures && eyeFeatures.eye_closed) {
                return {
                    gaze_x: null,
                    gaze_y: null,
                    horizontal: "Unknown",
                    vertical: "Unknown"
                };
            }

            const rightPos = this.calculateIrisPosition(
                landmarks,
                this.RIGHT_EYE,
                this.RIGHT_IRIS
            );
            const leftPos = this.calculateIrisPosition(
                landmarks,
                this.LEFT_EYE,
                this.LEFT_IRIS
            );

            if (!rightPos || !leftPos) {
                return {
                    gaze_x: null,
                    gaze_y: null,
                    horizontal: "Unknown",
                    vertical: "Unknown"
                };
            }

            const rawX = (rightPos[0] + leftPos[0]) / 2;
            const rawY = (rightPos[1] + leftPos[1]) / 2;
            const [gazeX, gazeY] = this._smoothGaze(rawX, rawY);
            let [horizontal, vertical] = this.estimateDirection(gazeX, gazeY);

            if (horizontal === "Center") {
                const headHorizontal = this.estimateHeadHorizontal(landmarks);
                if (headHorizontal) horizontal = headHorizontal;
            }

            return {
                gaze_x: Number(gazeX.toFixed(3)),
                gaze_y: Number(gazeY.toFixed(3)),
                horizontal,
                vertical
            };
        }
    }

    // --------------------------------------
    // 4. ATTENTION ANALYZER
    // --------------------------------------
    class AttentionAnalyzer {
        constructor({
            awayDuration = 2.0,
            perclosDrowsyThreshold = 0.40,
            centerRecoveryGrace = 0.35,
            blinkHoldDuration = 0.45
        } = {}) {
            this.awayDuration = awayDuration;
            this.perclosDrowsyThreshold = perclosDrowsyThreshold;
            this.centerRecoveryGrace = centerRecoveryGrace;
            this.blinkHoldDuration = blinkHoldDuration;

            this.awayStartTime = null;
            this.centerSince = null;
            this.currentStatus = "Uncertain";
        }

        analyze(gazeFeatures, eyeFeatures) {
            const currentTimeSec = performance.now() / 1000;

            if (!gazeFeatures || !eyeFeatures) {
                this.reset();
                return this.currentStatus;
            }

            if (
                eyeFeatures.long_closure ||
                eyeFeatures.perclos >= this.perclosDrowsyThreshold
            ) {
                this.awayStartTime = null;
                this.centerSince = null;
                this.currentStatus = "Drowsy";
                return this.currentStatus;
            }

            if (eyeFeatures.eye_closed) {
                if (
                    eyeFeatures.closed_duration < this.blinkHoldDuration &&
                    (this.currentStatus === "On-screen" ||
                        this.currentStatus === "Away")
                ) {
                    return this.currentStatus;
                }
                this.awayStartTime = null;
                this.centerSince = null;
                this.currentStatus = "Uncertain";
                return this.currentStatus;
            }

            const horizontal = gazeFeatures.horizontal;
            const vertical = gazeFeatures.vertical || "Center";

            if (horizontal === "Unknown" || vertical === "Unknown") {
                this.reset();
                return this.currentStatus;
            }

            const isLookingAway =
                horizontal === "Left" ||
                horizontal === "Right" ||
                vertical === "Up" ||
                vertical === "Down";

            if (!isLookingAway) {
                if (this.awayStartTime === null) {
                    this.centerSince = null;
                    this.currentStatus = "On-screen";
                    return this.currentStatus;
                }
                if (this.centerSince === null) {
                    this.centerSince = currentTimeSec;
                }
                if (currentTimeSec - this.centerSince >= this.centerRecoveryGrace) {
                    this.awayStartTime = null;
                    this.centerSince = null;
                    this.currentStatus = "On-screen";
                }
                return this.currentStatus;
            }

            this.centerSince = null;
            if (this.awayStartTime === null) {
                this.awayStartTime = currentTimeSec;
            }

            const awayTime = currentTimeSec - this.awayStartTime;
            this.currentStatus =
                awayTime >= this.awayDuration ? "Away" : "On-screen";
            return this.currentStatus;
        }

        reset() {
            this.awayStartTime = null;
            this.centerSince = null;
            this.currentStatus = "Uncertain";
        }
    }

    function aggregateOutputs(outputs) {
        if (!outputs || outputs.length === 0) return null;
        if (outputs.length === 1) return outputs[0];

        const statuses = outputs.map(item => item.attention_status);
        const drowsyCount = statuses.filter(s => s === "Drowsy").length;

        let winningStatus;
        if (drowsyCount >= Math.max(2, Math.floor(statuses.length * 0.25))) {
            winningStatus = "Drowsy";
        } else {
            const counts = {};
            let topCount = 0;
            for (const s of statuses) {
                counts[s] = (counts[s] || 0) + 1;
                if (counts[s] > topCount) topCount = counts[s];
            }
            for (let i = statuses.length - 1; i >= 0; i--) {
                if (counts[statuses[i]] === topCount) {
                    winningStatus = statuses[i];
                    break;
                }
            }
        }

        for (let i = outputs.length - 1; i >= 0; i--) {
            if (outputs[i].attention_status === winningStatus) {
                return outputs[i];
            }
        }

        return outputs[outputs.length - 1];
    }

    // --------------------------------------
    // 5. CONTROLLER FOR LIVE SESSION
    // --------------------------------------
    let landmarkerPromise = null;
    let landmarker = null;
    let mediaStream = null;
    let rafId = null;
    let isTracking = false;
    let isPaused = false;

    const processor = new LandmarkProcessor(0.45);
    let eyeExtractor = new EyeFeatureExtractor();
    const gazeEstimator = new GazeEstimator(0.30, 0.02);
    const attentionAnalyzer = new AttentionAnalyzer();

    async function ensureLandmarker(apiBaseUrl) {
        if (landmarker) return landmarker;
        if (landmarkerPromise) return landmarkerPromise;

        landmarkerPromise = (async () => {
            const visionModule = await import(VISION_BUNDLE_URL);
            const { FaceLandmarker, FilesetResolver } = visionModule;

            const fileset = await FilesetResolver.forVisionTasks(VISION_WASM_URL);
            const modelUrl = `${apiBaseUrl}/model/weights/face_landmarker.task`;

            const baseOptions = { modelAssetPath: modelUrl };
            const commonOptions = {
                runningMode: "VIDEO",
                numFaces: 1,
                minFaceDetectionConfidence: 0.5,
                minFacePresenceConfidence: 0.5,
                minTrackingConfidence: 0.5,
                outputFaceBlendshapes: false,
                outputFacialTransformationMatrixes: false
            };

            try {
                landmarker = await FaceLandmarker.createFromOptions(fileset, {
                    baseOptions: { ...baseOptions, delegate: "GPU" },
                    ...commonOptions
                });
            } catch (gpuError) {
                landmarker = await FaceLandmarker.createFromOptions(fileset, {
                    baseOptions: { ...baseOptions, delegate: "CPU" },
                    ...commonOptions
                });
            }

            return landmarker;
        })().catch(error => {
            landmarkerPromise = null;
            throw error;
        });

        return landmarkerPromise;
    }

    async function startCamera(videoEl) {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error("Camera access is not supported in this browser.");
        }

        if (mediaStream && videoEl.srcObject === mediaStream) {
            if (videoEl.paused) {
                await videoEl.play();
            }
            return mediaStream;
        }

        mediaStream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: { ideal: 1280 },
                height: { ideal: 720 },
                facingMode: "user"
            },
            audio: false
        });

        videoEl.srcObject = mediaStream;
        await videoEl.play();
        return mediaStream;
    }

    function stopCamera(videoEl) {
        if (mediaStream) {
            mediaStream.getTracks().forEach(track => track.stop());
            mediaStream = null;
        }
        if (videoEl) {
            videoEl.pause();
            videoEl.srcObject = null;
        }
    }

    function startTracking(videoEl, onResult) {
        stopTracking();

        processor.reset();
        eyeExtractor = new EyeFeatureExtractor();
        gazeEstimator.reset();
        attentionAnalyzer.reset();

        isTracking = true;
        isPaused = false;

        let lastFrameAt = 0;
        let lastEmitAt = performance.now();
        let lastVideoTime = -1;
        let lastTimestampMs = 0;
        let faceLostSince = null;
        const recentOutputs = [];
        const FRAME_INTERVAL_MS = 66; // ~15 FPS
        const FACE_LOST_GRACE_MS = 400;

        function tick() {
            if (!isTracking) return;
            rafId = requestAnimationFrame(tick);

            if (isPaused || !landmarker || !videoEl || videoEl.readyState < 2) {
                return;
            }

            const now = performance.now();
            if (now - lastFrameAt < FRAME_INTERVAL_MS) {
                return;
            }
            if (videoEl.currentTime === lastVideoTime) {
                return;
            }
            lastFrameAt = now;
            lastVideoTime = videoEl.currentTime;

            const ts = Math.max(Math.round(now), lastTimestampMs + 1);
            lastTimestampMs = ts;

            let result;
            try {
                result = landmarker.detectForVideo(videoEl, ts);
            } catch (error) {
                return;
            }

            const hasFace =
                result &&
                result.faceLandmarks &&
                result.faceLandmarks.length > 0;

            if (hasFace) {
                faceLostSince = null;
                const { normalized } = processor.process(
                    result.faceLandmarks[0]
                );
                const eyeFeatures = eyeExtractor.extractFeatures(normalized);
                const gazeFeatures = gazeEstimator.extractGaze(
                    normalized,
                    eyeFeatures
                );
                const attentionStatus = attentionAnalyzer.analyze(
                    gazeFeatures,
                    eyeFeatures
                );

                recentOutputs.push({
                    timestamp: new Date().toISOString(),
                    face_detected: true,
                    fps: 15,
                    eye_features: eyeFeatures,
                    gaze_features: gazeFeatures,
                    attention_status: attentionStatus
                });
            } else {
                if (faceLostSince === null) {
                    faceLostSince = now;
                }
                if (now - faceLostSince >= FACE_LOST_GRACE_MS) {
                    processor.reset();
                    eyeExtractor.reset();
                    gazeEstimator.reset();
                    attentionAnalyzer.reset();
                    recentOutputs.push({
                        timestamp: new Date().toISOString(),
                        face_detected: false,
                        fps: 15,
                        eye_features: null,
                        gaze_features: null,
                        attention_status: "Uncertain"
                    });
                }
            }

            if (now - lastEmitAt >= 1000 && recentOutputs.length > 0) {
                const aggregated = aggregateOutputs(recentOutputs);
                recentOutputs.length = 0;
                lastEmitAt = now;
                if (aggregated && typeof onResult === "function") {
                    onResult(aggregated);
                }
            }
        }

        rafId = requestAnimationFrame(tick);
    }

    function pauseTracking() {
        isPaused = true;
    }

    function resumeTracking() {
        isPaused = false;
    }

    function stopTracking() {
        isTracking = false;
        isPaused = false;
        if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
    }

    window.artovisionBrowserTracker = {
        ensureLandmarker,
        startCamera,
        stopCamera,
        startTracking,
        pauseTracking,
        resumeTracking,
        stopTracking
    };
})();
