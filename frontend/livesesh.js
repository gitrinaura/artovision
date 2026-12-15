
// ==============================
// ELEMENTS
// ==============================

const video = document.getElementById("cameraVideo");
const cameraContainer = document.getElementById("cameraContainer");


const enableCameraBtn = document.getElementById("enableCamera");
const cameraToggleBtn = document.getElementById("cameraToggle");

const cameraMessage = document.getElementById("cameraMessage");
const cameraSubMessage = document.getElementById("cameraSubMessage");

const sessionStatus = document.getElementById("sessionStatus");
const sessionTimer = document.getElementById("sessionTimer");

const startBtn = document.getElementById("startSession");
const pauseBtn = document.getElementById("pauseSession");
const endBtn = document.getElementById("endSession");

const sessionTitleDisplay = document.getElementById("sessionTitleDisplay");
const sessionSubtitleDisplay = document.getElementById("sessionSubtitleDisplay");

const sessionTitleModal = document.getElementById("sessionTitleModal");
const sessionTitleForm = document.getElementById("sessionTitleForm");
const sessionTitleInput = document.getElementById("sessionTitleInput");
const closeSessionModalBtn = document.getElementById("closeSessionModal");
const cancelSessionModalBtn = document.getElementById("cancelSessionModal");

const toast = document.getElementById("toast");

const focusPercentage = document.getElementById("focusPercentage");
const focusBadge = document.getElementById("focusBadge");
const focusTitle = document.getElementById("focusTitle");
const focusDescription = document.getElementById("focusDescription");

const blinkCountDisplay = document.getElementById("blinkCount");
const perclosDisplay = document.getElementById("perclosValue");
const eyeClosureDisplay = document.getElementById("eyeClosure");
const gazeDirectionDisplay = document.getElementById("gazeDirection");

// ==============================
// VARIABLES
// ==============================

let sessionInterval = null;

let elapsedSeconds = 0;
let sessionStarted = false;
let sessionPaused = false;
let isStartingSession = false;
let currentSessionTitle = "";

const API_BASE_URL =
    window.location.port === "5500" || window.location.port === "5501"
        ? "http://127.0.0.1:8000"
        : window.location.origin;


function getMusicHub() {

    let currentWindow = window;

    while (currentWindow) {

        try {
            if (currentWindow.artovisionMusicHub) {
                return currentWindow.artovisionMusicHub;
            }

            if (currentWindow.parent === currentWindow) {
                break;
            }

            currentWindow = currentWindow.parent;

        } catch (error) {
            break;
        }

    }

    return null;
}


async function startModelProcess() {
    if (!window.artovisionBrowserTracker) {
        throw new Error("Browser eye tracker is not loaded.");
    }
    await window.artovisionBrowserTracker.ensureLandmarker(API_BASE_URL);
    return { success: true };
}


async function stopModelProcess() {
    if (window.artovisionBrowserTracker) {
        window.artovisionBrowserTracker.stopTracking();
    }
    return { success: true };
}

let modelPollingInterval = null;

let activeSessionId = null;
let lastDetectionSentAt = 0;
let lastSentDetectionStatus = null;

// ==============================
// ADAPTIVE MUSIC RECOMMENDATION
// ==============================

let candidateAttentionStatus = null;
let candidateStatusSince = 0;

let lastAdaptiveRecommendationAt = 0;

let isFetchingAdaptiveRecommendation = false;

const STABLE_STATUS_MS = 10000;
const ADAPTIVE_COOLDOWN_MS = 45000;

// ==============================
// NOTIFICATION
// ==============================

let toastTimer;

function showToast(message) {

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);

}

// ==============================
// CAMERA STREAM (BROWSER WEBCAM)
// ==============================

async function startCameraStream() {

    if (!window.artovisionBrowserTracker) {
        throw new Error("Browser camera module is unavailable.");
    }

    try {
        await window.artovisionBrowserTracker.startCamera(video);

        cameraContainer.classList.add("camera-active");

        cameraMessage.textContent = "Camera connected";

        cameraSubMessage.textContent =
            "Live camera preview is active";

        cameraToggleBtn.textContent = "Disable";

        showToast("Camera connected!");
    } catch (error) {
        stopCameraStream();
        throw new Error(
            error.message || "Camera access denied or unavailable."
        );
    }

}

function stopCameraStream() {

    if (window.artovisionBrowserTracker) {
        window.artovisionBrowserTracker.stopCamera(video);
    } else if (video) {
        video.srcObject = null;
    }

    cameraContainer.classList.remove("camera-active");

    cameraMessage.textContent = "Camera not connected";

    cameraSubMessage.textContent =
        "Enable camera to start monitoring";

    cameraToggleBtn.textContent = "Enable";

}

// ==============================
// CAMERA BUTTONS
// ==============================

enableCameraBtn.addEventListener("click", () => {

    startCameraStream().catch(error => {
        showToast(error.message || "Unable to connect camera.");
    });

});

cameraToggleBtn.addEventListener("click", () => {

    if (sessionStarted && !sessionPaused) {
        showToast("Pause or end your session first.");
        return;
    }

    if (video.srcObject) {
        stopCameraStream();
    } else {
        startCameraStream().catch(error => {
            showToast(error.message || "Unable to connect camera.");
        });
    }

});

// ==============================
// TIMER
// ==============================

function updateTimer() {

    const hours = Math.floor(elapsedSeconds / 3600);

    const minutes = Math.floor(
        (elapsedSeconds % 3600) / 60
    );

    const seconds = elapsedSeconds % 60;

    sessionTimer.textContent = [
        hours,
        minutes,
        seconds
    ].map(value => String(value).padStart(2, "0")).join(":");

}

function startTimer() {

    clearInterval(sessionInterval);

    sessionInterval = setInterval(() => {

        elapsedSeconds++;

        updateTimer();

    }, 1000);

}

function stopTimer() {

    clearInterval(sessionInterval);

    sessionInterval = null;

}

// ==============================
// SESSION STATUS
// ==============================

function updateSessionStatus(status) {

    sessionStatus.className = "session-status";

    if (status === "active") {

        sessionStatus.classList.add("active");
        sessionStatus.innerHTML =
            '<span class="status-dot"></span> Session active';

    } else if (status === "paused") {

        sessionStatus.classList.add("paused");
        sessionStatus.innerHTML =
            '<span class="status-dot"></span> Session paused';

    } else {

        sessionStatus.innerHTML =
            '<span class="status-dot"></span> Not started';

    }

}

// ==============================
// SESSION TITLE MODAL
// ==============================

function openSessionTitleModal() {

    if (sessionStarted || isStartingSession) return;

    sessionTitleInput.value = "";
    sessionTitleModal.hidden = false;

    setTimeout(() => {
        sessionTitleInput.focus();
    }, 0);

}

function closeSessionTitleModal() {

    if (isStartingSession) return;

    sessionTitleModal.hidden = true;

}

// ==============================
// START SESSION
// ==============================

async function startSession(title) {

    if (sessionStarted || isStartingSession) return;

    isStartingSession = true;

    const sessionTitle = (title || "").trim() || "Focus Session";
    const confirmButton = document.getElementById("confirmStartSession");

    let modelStarted = false;

    try {

        confirmButton.disabled = true;
        confirmButton.textContent = "Starting...";
        sessionTitleInput.disabled = true;
        cancelSessionModalBtn.disabled = true;
        closeSessionModalBtn.disabled = true;

        // 1. Get current user
        let currentUser = null;

        try {
            currentUser = JSON.parse(
                localStorage.getItem("artovisionUser")
            );
        } catch (error) {
            currentUser = null;
        }

        const isLoggedIn = Boolean(
            currentUser && currentUser.nickname
        );

        // 2. Connect browser webcam & load MediaPipe Face Landmarker
        await startCameraStream();
        await startModelProcess();
        modelStarted = true;

        // 3. Create session in backend
        activeSessionId = null;

        const response = await fetch(
            `${API_BASE_URL}/api/sessions/start`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    user_id: isLoggedIn ? currentUser.nickname : null,
                    is_guest: !isLoggedIn,
                    session_title: sessionTitle
                })
            }
        );

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(
                errorData.detail || "Failed to create session."
            );
        }

        const result = await response.json();
        activeSessionId = result.session_id;

        // 5. Start local session
        currentSessionTitle = sessionTitle;

        sessionStarted = true;
        sessionPaused = false;

        candidateAttentionStatus = null;
        candidateStatusSince = 0;

        lastAdaptiveRecommendationAt = 0;
        lastDetectionSentAt = 0;
        lastSentDetectionStatus = null;

        startModelPolling();

        elapsedSeconds = 0;
        updateTimer();

        startTimer();

        updateSessionStatus("active");

        startBtn.disabled = true;
        pauseBtn.disabled = false;
        endBtn.disabled = false;

        pauseBtn.textContent = "Ⅱ Pause";

        if (sessionTitleDisplay) {
            sessionTitleDisplay.textContent = currentSessionTitle;
        }

        if (sessionSubtitleDisplay) {
            sessionSubtitleDisplay.textContent =
                "Session in progress. Stay present and keep your pace.";
        }

        document.getElementById("focusBadge").textContent = "Active";

        document.getElementById("focusTitle").textContent =
            "Monitoring preview";

        document.getElementById("focusDescription").textContent =
            "Camera is active. Eye tracking analysis is running.";

        if (!musicHub || !musicHub.getState().track) {
            document.getElementById("musicStatus").innerHTML =
                '<span class="pulse-dot"></span> Monitoring active';
        }

        isStartingSession = false;
        closeSessionTitleModal();

        showToast(`Session "${currentSessionTitle}" started!`);

    } catch (error) {

        console.error("Start session error:", error);

        // Clean up model if something failed after it started
        if (modelStarted) {
            try {
                await stopModelProcess();
            } catch (stopError) {
                console.error("Model cleanup error:", stopError);
            }
        }

        stopCameraStream();

        // End saved session if model startup failed
        if (activeSessionId !== null) {
            try {
                await fetch(
                    `${API_BASE_URL}/api/sessions/${activeSessionId}/end`,
                    { method: "POST" }
                );
            } catch (cleanupError) {
                console.error("Session cleanup error:", cleanupError);
            }
        }

        activeSessionId = null;

        showToast(error.message || "Unable to start session.");

    } finally {

        isStartingSession = false;

        confirmButton.disabled = false;
        confirmButton.textContent = "▶ Start Session";

        sessionTitleInput.disabled = false;
        cancelSessionModalBtn.disabled = false;
        closeSessionModalBtn.disabled = false;

    }

}

// ==============================
// PAUSE / RESUME SESSION
// ==============================

function togglePause() {

    if (!sessionStarted) return;

    if (!sessionPaused) {

        sessionPaused = true;

        stopTimer();
        if (window.artovisionBrowserTracker) {
            window.artovisionBrowserTracker.pauseTracking();
        }

        updateSessionStatus("paused");

        pauseBtn.textContent = "▶ Resume";

        document.getElementById("focusBadge").textContent = "Paused";

        document.getElementById("focusTitle").textContent =
            "Session paused";

        if (sessionSubtitleDisplay) {
            sessionSubtitleDisplay.textContent =
                "Session paused. Resume whenever you're ready.";
        }

        if (!musicHub || !musicHub.getState().track) {
            document.getElementById("musicStatus").innerHTML =
                '<span class="pulse-dot"></span> Session paused';
        }

        showToast("Session paused.");

    } else {

        startCameraStream()
            .then(() => {
                sessionPaused = false;

                startTimer();
                if (window.artovisionBrowserTracker) {
                    window.artovisionBrowserTracker.resumeTracking();
                }

                updateSessionStatus("active");

                pauseBtn.textContent = "Ⅱ Pause";

                document.getElementById("focusBadge").textContent = "Active";

                document.getElementById("focusTitle").textContent =
                    "Monitoring preview";

                if (sessionSubtitleDisplay) {
                    sessionSubtitleDisplay.textContent =
                        "Session in progress. Stay present and keep your pace.";
                }

                if (!musicHub || !musicHub.getState().track) {
                    document.getElementById("musicStatus").innerHTML =
                        '<span class="pulse-dot"></span> Monitoring active';
                }

                showToast("Welcome back! Session resumed.");
            })
            .catch(error => {
                showToast(error.message || "Unable to resume camera.");
            });

    }

}

// ==============================
// END SESSION
// ==============================

async function endSession() {

    if (!sessionStarted) return;

    pauseBtn.disabled = true;
    endBtn.disabled = true;

    let backendEndFailed = false;
    let modelStopFailed = false;

    // 1. Stop Python eye tracking model
    try {

        await stopModelProcess();

    } catch (error) {

        console.error("Stop model error:", error);
        modelStopFailed = true;

    }

    // 2. End saved session in backend
    if (activeSessionId !== null) {

        try {

            const response = await fetch(
                `${API_BASE_URL}/api/sessions/${activeSessionId}/end`,
                {
                    method: "POST"
                }
            );

            if (!response.ok) {
                throw new Error("Failed to end session in backend.");
            }

        } catch (error) {

            console.error("End session error:", error);
            backendEndFailed = true;

        }

    }

    // 3. Stop local monitoring
    stopTimer();
    stopModelPolling();
    stopCameraStream();

    sessionStarted = false;
    sessionPaused = false;

    candidateAttentionStatus = null;
    candidateStatusSince = 0;

    isFetchingAdaptiveRecommendation = false;
    lastDetectionSentAt = 0;
    lastSentDetectionStatus = null;

    updateSessionStatus("inactive");

    startBtn.disabled = false;
    pauseBtn.disabled = true;
    endBtn.disabled = true;

    pauseBtn.textContent = "Ⅱ Pause";

    // 4. Reset focus status
    if (focusPercentage) {
        focusPercentage.textContent = "--";
    }

    document.getElementById("focusBadge").textContent = "Completed";

    document.getElementById("focusTitle").textContent =
        "Session completed";

    document.getElementById("focusDescription").textContent =
        "Your session has ended. Take a moment to rest.";

    // 5. Reset eye tracking metrics
    document.getElementById("blinkCount").textContent = "--";
    document.getElementById("perclosValue").textContent = "--";
    document.getElementById("eyeClosure").textContent = "--";
    document.getElementById("gazeDirection").textContent = "--";

    // 6. Reset music status only if no track is loaded
    if (!musicHub || !musicHub.getState().track) {
        document.getElementById("musicStatus").innerHTML =
            '<span class="pulse-dot"></span> Waiting for session';
    }

    // 7. Reset session information
    elapsedSeconds = 0;
    currentSessionTitle = "";
    activeSessionId = null;

    if (sessionTitleDisplay) {
        sessionTitleDisplay.textContent =
            "Your focus journey starts here";
    }

    if (sessionSubtitleDisplay) {
        sessionSubtitleDisplay.textContent =
            "Take your time. ARTOVISION is ready to accompany you.";
    }

    updateTimer();

    // 8. Show result
    if (modelStopFailed) {
        showToast("Session ended, but model could not be stopped.");
    } else if (backendEndFailed) {
        showToast("Session ended locally, but backend update failed.");
    } else {
        showToast("Session ended. Great work!");
    }

}

async function fetchLatestModelOutput() {

    if (!sessionStarted || sessionPaused) return;

    try {
        const response = await fetch(`${API_BASE_URL}/api/model-output/latest`);
        if (!response.ok) return;

        const result = await response.json();
        if (result && result.success && result.data) {
            updateEyeTrackingUI(result.data);
        }
    } catch (error) {
        // Ignore transient backend/polling errors while session runs
    }
}


// ==============================
// ADAPTIVE MUSIC RECOMMENDATION
// ==============================

async function processAdaptiveMusic(status) {

    const musicHub = getMusicHub();

    if (!musicHub) {
        return;
    }

    // Check whether Adaptive Queue is enabled.
    const hubState = musicHub.getState();

    if (!hubState.adaptiveEnabled) {
        return;
    }

    // Normalize eye tracking status.
    const statusMap = {
        "Focus": "Focused",
        "Focused": "Focused",
        "On-screen": "Focused",

        "Distracted": "Distracted",
        "Away": "Distracted",

        "Drowsy": "Drowsy"
    };

    const normalizedStatus = statusMap[status];

    // No adaptive recommendation is needed when the user is focused.
    if (normalizedStatus === "Focused") {
        candidateAttentionStatus = null;
        candidateStatusSince = 0;
        return;
    }

    if (!normalizedStatus) {
        candidateAttentionStatus = null;
        candidateStatusSince = 0;
        return;
    }

    // Start monitoring a new status.
    if (candidateAttentionStatus !== normalizedStatus) {

        candidateAttentionStatus = normalizedStatus;
        candidateStatusSince = Date.now();

        return;
    }

    // Wait until the status has remained stable for 10 seconds.
    const stableDuration =
        Date.now() - candidateStatusSince;

    if (stableDuration < STABLE_STATUS_MS) {
        return;
    }



    // Apply a 45-second cooldown.
    const cooldownElapsed =
        Date.now() - lastAdaptiveRecommendationAt;

    if (cooldownElapsed < ADAPTIVE_COOLDOWN_MS) {
        return;
    }

    if (isFetchingAdaptiveRecommendation) {
        return;
    }

    isFetchingAdaptiveRecommendation = true;

    try {

        // Map attention status to music category.
        const categoryMap = {
            "Distracted": "Focus",
            "Drowsy": "Energize"
        };

        const category = categoryMap[normalizedStatus];

        // Skip redundant fetch if the same category is already queued next,
        // while allowing a different condition (e.g. Drowsy) to replace it.
        if (
            hubState.adaptiveTrack &&
            hubState.adaptiveTrack.track?.category === category
        ) {
            return;
        }

        // Get available tracks from backend.
        const response = await fetch(
            `${API_BASE_URL}/api/music?category=${encodeURIComponent(category)}`
        );

        if (!response.ok) {
            throw new Error("Unable to fetch recommended music.");
        }

        const result = await response.json();

        if (!result.items || result.items.length === 0) {
            return;
        }

        // Select one random track (avoid repeating the currently playing track when possible).
        const currentAudioUrl = hubState.track?.audio || "";
        const candidates = result.items.filter(
            item => `${API_BASE_URL}${item.audio_url}` !== currentAudioUrl
        );
        const pool = candidates.length > 0 ? candidates : result.items;

        const randomIndex = Math.floor(
            Math.random() * pool.length
        );

        const selectedTrack = pool[randomIndex];

        // Match backend track with the existing Music Hub track.
        const matchedTrack = musicHub.findMatchingTrack({
            audio: `${API_BASE_URL}${selectedTrack.audio_url}`
        });

        if (!matchedTrack) {
            console.error(
                "Track not found in Music Hub:",
                selectedTrack
            );
            return;
        }

        // Add recommendation to Adaptive Queue.
        const added = musicHub.setAdaptiveRecommendation(
            matchedTrack
        );

        if (added) {

            lastAdaptiveRecommendationAt = Date.now();

            const musicStatus =
                document.getElementById("musicStatus");

            if (musicStatus) {
                musicStatus.innerHTML =
                    `<span class="pulse-dot"></span> Adaptive Pick: ${category}`;
            }

            console.log(
                "Adaptive recommendation:",
                selectedTrack
            );

        }

    } catch (error) {

        console.error(
            "Adaptive recommendation error:",
            error
        );

    } finally {

        isFetchingAdaptiveRecommendation = false;

    }

}


function updateEyeTrackingUI(data) {

    if (!data) return;

    const eye = data.eye_features;
    const gaze = data.gaze_features;

    // FACE DETECTION
    if (!data.face_detected) {

        candidateAttentionStatus = null;
        candidateStatusSince = 0;

        if (focusBadge) focusBadge.textContent = "No Face";
        if (focusTitle) focusTitle.textContent = "Face Not Detected";

        if (focusDescription) {
            focusDescription.textContent =
                "Please position your face in front of the camera.";
        }

        return;
    }

    // ATTENTION STATUS
    const status = data.attention_status || "Monitoring";

    processAdaptiveMusic(status);

    const statusMap = {
        "Focus": "Focused",
        "Focused": "Focused",
        "On-screen": "Focused",
        "Distracted": "Distracted",
        "Away": "Distracted",
        "Drowsy": "Drowsy"
    };

    const displayStatus = statusMap[status] || status;

    // Record detection events only for saved (logged-in) sessions, never Guest Mode.
    if (
        sessionStarted &&
        !sessionPaused &&
        activeSessionId !== null &&
        (displayStatus === "Focused" ||
            displayStatus === "Distracted" ||
            displayStatus === "Drowsy")
    ) {
        const now = Date.now();
        const elapsedSinceLast = now - lastDetectionSentAt;
        const statusChanged = displayStatus !== lastSentDetectionStatus;

        if (elapsedSinceLast >= 3000 || (statusChanged && elapsedSinceLast >= 1000)) {
            lastDetectionSentAt = now;
            lastSentDetectionStatus = displayStatus;

            fetch(`${API_BASE_URL}/api/detect`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    session_id: activeSessionId,
                    status: displayStatus,
                    confidence: 0.9
                })
            }).catch(() => {});
        }
    }

    if (focusBadge) {
        focusBadge.textContent = displayStatus;
    }

    if (focusTitle) {
        focusTitle.textContent = displayStatus;
    }

    if (focusDescription) {
        if (
            status === "Focused" ||
            status === "Focus" ||
            status === "On-screen"
        ) {
            focusDescription.textContent =
                "Your gaze and eye activity indicate an attentive state.";
        } else if (status === "Distracted" || status === "Away") {
            focusDescription.textContent =
                "Your visual attention appears to be shifting.";
        } else if (status === "Drowsy") {
            focusDescription.textContent =
                "Signs of prolonged eye closure have been detected.";
        } else {
            focusDescription.textContent =
                "Monitoring your visual attention.";
        }
    }

    // EYE FEATURES
    if (eye) {
        if (blinkCountDisplay) blinkCountDisplay.textContent = eye.blink_count;

        if (perclosDisplay) {
            perclosDisplay.textContent =
                (eye.perclos * 100).toFixed(1) + "%";
        }

        if (eyeClosureDisplay) {
            eyeClosureDisplay.textContent =
                eye.eye_closed ? "Closed" : "Open";
        }
    }

    // GAZE FEATURES
    if (gaze && gazeDirectionDisplay) {
        const horizontal = gaze.horizontal || "Unknown";
        const vertical = gaze.vertical || "Unknown";

        gazeDirectionDisplay.textContent =
            `${horizontal} / ${vertical}`;
    }
}

function startModelPolling() {

    if (!window.artovisionBrowserTracker) return;

    window.artovisionBrowserTracker.startTracking(video, data => {
        if (!sessionStarted || sessionPaused) return;
        updateEyeTrackingUI(data);
    });
}

function stopModelPolling() {

    if (window.artovisionBrowserTracker) {
        window.artovisionBrowserTracker.stopTracking();
    }
}

// ==============================
// EVENT LISTENERS
// ==============================

startBtn.addEventListener("click", openSessionTitleModal);

sessionTitleForm.addEventListener("submit", async event => {

    event.preventDefault();
    event.stopPropagation();

    const title = sessionTitleInput.value.trim();

    await startSession(title);

});

closeSessionModalBtn.addEventListener("click", closeSessionTitleModal);
cancelSessionModalBtn.addEventListener("click", closeSessionTitleModal);

sessionTitleModal.addEventListener("click", event => {

    if (event.target === sessionTitleModal) {
        closeSessionTitleModal();
    }

});

document.addEventListener("keydown", event => {

    if (event.key === "Escape" && !sessionTitleModal.hidden) {
        closeSessionTitleModal();
    }

});

pauseBtn.addEventListener("click", togglePause);

endBtn.addEventListener("click", endSession);

// ==============================
// USER SESSION & THEME SYNC
// ==============================

function syncUserSession() {
    let currentUser = null;
    try {
        currentUser = JSON.parse(localStorage.getItem("artovisionUser"));
    } catch (error) {
        currentUser = null;
    }

    const isLoggedIn = Boolean(currentUser && currentUser.nickname);
    const sidebarName = document.getElementById("sidebarName");
    const sidebarStatus = document.getElementById("sidebarStatus");
    const sidebarAvatar = document.getElementById("sidebarAvatar");
    const topAvatar = document.getElementById("topAvatar");
    const signInButton = document.getElementById("signInButton");
    const notificationButton = document.getElementById("notificationButton");

    if (isLoggedIn) {
        const nickname = currentUser.nickname;
        const initial = nickname.charAt(0).toUpperCase();
        if (sidebarName) sidebarName.textContent = nickname;
        if (sidebarStatus) sidebarStatus.textContent = "Personal Account";
        if (sidebarAvatar) sidebarAvatar.textContent = initial;
        if (topAvatar) topAvatar.textContent = initial;
        if (signInButton) signInButton.classList.add("hidden");
        if (notificationButton) notificationButton.classList.remove("hidden");
    } else {
        if (sidebarName) sidebarName.textContent = "Guest";
        if (sidebarStatus) sidebarStatus.textContent = "Guest Mode";
        if (sidebarAvatar) sidebarAvatar.textContent = "G";
        if (topAvatar) topAvatar.textContent = "G";
        if (signInButton) signInButton.classList.remove("hidden");
        if (notificationButton) notificationButton.classList.add("hidden");
    }

    const personalLinks = ["history.html", "analytics.html", "settings.html"];
    document.querySelectorAll(".nav-link").forEach(link => {
        const href = link.getAttribute("href");
        if (personalLinks.includes(href)) {
            link.classList.toggle("hidden", !isLoggedIn);
        }
    });

    try {
        const savedSettings = JSON.parse(localStorage.getItem("artovisionSettings"));
        if (savedSettings && savedSettings.darkMode) {
            document.body.classList.add("settings-dark-preview");
        }
    } catch (error) {}
}

syncUserSession();

// ==============================
// INITIALIZATION
// ==============================

updateTimer();

updateSessionStatus("inactive");

// ==============================
// MOBILE SIDEBAR
// ==============================

const sidebar = document.getElementById("sidebar");

document.getElementById("menuToggle").addEventListener("click", () => {

    sidebar.classList.toggle("open");

});

document.addEventListener("click", event => {

    if (
        window.innerWidth <= 800 &&
        sidebar.classList.contains("open") &&
        !sidebar.contains(event.target) &&
        !event.target.closest("#menuToggle")
    ) {

        sidebar.classList.remove("open");

    }

});


// OTHER NAVIGATION


document.querySelectorAll("[data-page]").forEach(link => {

    link.addEventListener("click", event => {

        event.preventDefault();

        showToast(
            link.dataset.page + " page is coming next."
        );

    });

});

// CLEANUP


window.addEventListener("beforeunload", () => {

    stopTimer();
    stopModelPolling();
    stopCameraStream();

    if (typeof unsubscribeMusicHub === "function") {
        unsubscribeMusicHub();
    }

    if (sessionStarted) {
        if (navigator.sendBeacon && activeSessionId !== null) {
            navigator.sendBeacon(
                `${API_BASE_URL}/api/sessions/${activeSessionId}/end`
            );
        }
    }

});


/* ==============================
   LIVE SESSION MUSIC PLAYER
============================== */

const musicHub = getMusicHub();

const musicTitle = document.getElementById("musicTitle");
const musicDescription = document.getElementById("musicDescription");
const musicCategory = document.getElementById("musicCategory");
const musicStatus = document.getElementById("musicStatus");

const musicPlayButton = document.getElementById("musicPlayButton");
const musicNextButton = document.getElementById("musicNextButton");
const musicProgress = document.getElementById("musicProgress");
const musicCurrentTime = document.getElementById("musicCurrentTime");
const musicDuration = document.getElementById("musicDuration");
const musicVolume = document.getElementById("musicVolume");

let musicTracks = [];
let unsubscribeMusicHub = null;


// FORMAT TIME

function formatMusicTime(seconds) {

    if (!Number.isFinite(seconds) || seconds < 0) return "00:00";

    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);

    return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;

}


// SYNC UI FROM SHARED MUSIC HUB

function renderLiveMusicState(state, eventType) {

    if (!state) return;

    if (musicVolume && document.activeElement !== musicVolume) {
        musicVolume.value = String(state.volume ?? 0.7);
    }

    if (!state.track) {
        musicPlayButton.textContent = "▶";
        musicProgress.value = 0;
        musicCurrentTime.textContent = "00:00";
        musicDuration.textContent = "00:00";
        return;
    }

    const track = state.track;

    musicTitle.textContent = track.name || "Focus Soundtrack";
    musicCategory.textContent = (track.category || "MUSIC LIBRARY").toUpperCase();
    musicDescription.textContent =
        track.subtitle || track.playlistName || "ARTOVISION Audio Library";

    musicPlayButton.disabled = false;
    musicNextButton.disabled = false;
    musicProgress.disabled = false;
    musicPlayButton.textContent = state.isPlaying ? "Ⅱ" : "▶";

    const duration = Number.isFinite(state.duration) ? state.duration : 0;
    const current = Number.isFinite(state.currentTime) ? state.currentTime : 0;

    musicCurrentTime.textContent = formatMusicTime(current);
    musicDuration.textContent = formatMusicTime(duration);

    if (document.activeElement !== musicProgress) {
        musicProgress.value = duration > 0 ? (current / duration) * 100 : 0;
    }

    if (eventType === "error" && state.errorMessage) {
        musicStatus.textContent = "Unable to play this track.";
    } else if (state.waitingForAdaptive) {
        musicStatus.innerHTML =
            '<span class="pulse-dot"></span> Waiting for adaptive pick';
    } else if (state.adaptiveTrack && state.adaptiveEnabled) {
        const adaptiveCategory =
            state.adaptiveTrack.track?.category || "Recommended";
        musicStatus.innerHTML =
            `<span class="pulse-dot"></span> Adaptive Pick: ${adaptiveCategory}`;
    } else if (state.isPlaying) {
        musicStatus.innerHTML =
            '<span class="pulse-dot"></span> Now playing';
    } else if (current > 0) {
        musicStatus.innerHTML =
            '<span class="pulse-dot"></span> Music paused';
    } else {
        musicStatus.innerHTML =
            '<span class="pulse-dot"></span> Track selected';
    }

}


// LOAD TRACKS FROM BACKEND

async function loadMusicLibrary() {

    try {

        const response = await fetch(`${API_BASE_URL}/api/music`);

        if (!response.ok) {
            throw new Error("Unable to load music library.");
        }

        const result = await response.json();
        const rawItems = result.items || [];

        musicTracks = rawItems.map(item => {
            const matched = musicHub ? musicHub.findMatchingTrack(item) : null;
            if (matched) return matched;

            return {
                id: `track-${item.id}`,
                name: item.title,
                playlistName: item.artist || "ARTOVISION Audio Library",
                category: item.category || "Ambient",
                subtitle: item.artist || "ARTOVISION Audio Library",
                audio: `${API_BASE_URL}${item.audio_url}`,
                playlistIndex: 0,
                songIndex: 0
            };
        });

    } catch (error) {

        console.error("Music loading error:", error);
        musicTracks = musicHub ? [...musicHub.allTracks] : [];

    }

    if (musicTracks.length === 0) {
        musicStatus.textContent = "No music available.";
        return;
    }

    musicPlayButton.disabled = false;
    musicNextButton.disabled = false;
    musicProgress.disabled = false;

    if (musicHub) {
        const currentState = musicHub.getState();
        if (!currentState.track) {
            const first = musicTracks[0];
            musicHub.loadTrack(
                first,
                first.playlistIndex ?? 0,
                first.songIndex ?? 0,
                false
            );
        } else {
            renderLiveMusicState(currentState, "init");
        }
    }

}


// PLAYER EVENTS

musicPlayButton.addEventListener("click", () => {

    if (!musicHub) return;

    if (!musicHub.getState().track && musicTracks.length > 0) {
        const first = musicTracks[0];
        musicHub.loadTrack(
            first,
            first.playlistIndex ?? 0,
            first.songIndex ?? 0,
            true
        );
        return;
    }

    musicHub.togglePlayPause();

});

musicNextButton.addEventListener("click", () => {

    if (!musicHub) return;

    const wasPlaying = musicHub.getState().isPlaying;
    musicHub.nextTrack(wasPlaying);

});

musicProgress.addEventListener("input", () => {

    if (!musicHub) return;

    musicHub.seekRatio(Number(musicProgress.value) / 100);

});

musicVolume.addEventListener("input", () => {

    if (!musicHub) return;

    musicHub.setVolume(Number(musicVolume.value));

});


// INITIALIZE MUSIC

if (musicHub) {
    unsubscribeMusicHub = musicHub.subscribe(renderLiveMusicState);
}

loadMusicLibrary();
