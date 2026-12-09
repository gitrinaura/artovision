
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

let cameraStream = null;
let sessionInterval = null;

let elapsedSeconds = 0;
let sessionStarted = false;
let sessionPaused = false;
let isStartingSession = false;
let currentSessionTitle = "";

const API_BASE_URL = "http://127.0.0.1:8000";

let modelPollingInterval = null;

let activeSessionId = null;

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
// CAMERA ACCESS
// ==============================

async function enableCamera() {

    if (cameraStream) return;

    try {

        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: { ideal: 1280 },
                height: { ideal: 720 },
                facingMode: "user"
            },
            audio: false
        });

        video.srcObject = cameraStream;

        cameraContainer.classList.add("camera-active");

        cameraMessage.textContent = "Camera connected";

        cameraSubMessage.textContent =
            "Live camera preview is active";

        cameraToggleBtn.textContent = "Disable";

        showToast("Camera successfully connected!");

    } catch (error) {

        console.error("Camera error:", error);

        if (error.name === "NotAllowedError") {
            showToast("Please allow camera permission.");
        } else if (error.name === "NotFoundError") {
            showToast("No camera device found.");
        } else {
            showToast("Unable to access camera.");
        }

    }

}

// ==============================
// DISABLE CAMERA
// ==============================

function disableCamera() {

    if (cameraStream) {

        cameraStream.getTracks().forEach(track => {
            track.stop();
        });

        cameraStream = null;

    }

    video.srcObject = null;

    cameraContainer.classList.remove("camera-active");

    cameraMessage.textContent = "Camera not connected";

    cameraSubMessage.textContent =
        "Enable camera to start monitoring";

    cameraToggleBtn.textContent = "Enable";

}

// ==============================
// CAMERA BUTTONS
// ==============================

enableCameraBtn.addEventListener("click", enableCamera);

cameraToggleBtn.addEventListener("click", async () => {

    if (cameraStream) {

        if (sessionStarted && !sessionPaused) {
            showToast("Pause or end your session first.");
            return;
        }

        disableCamera();

    } else {

        await enableCamera();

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
    const activatedCameraHere = !cameraStream;
    const confirmButton = document.getElementById("confirmStartSession");

    try {

        confirmButton.disabled = true;
        confirmButton.textContent = "Starting...";
        sessionTitleInput.disabled = true;
        cancelSessionModalBtn.disabled = true;
        closeSessionModalBtn.disabled = true;

        // 1. Activate camera
        if (!cameraStream) {
            await enableCamera();
        }

        if (!cameraStream) {
            throw new Error("Camera could not be activated.");
        }

        // 2. Get current user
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

        // 3. Create session in backend
        activeSessionId = null;

        try {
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
                let errorMessage = "Failed to create session in backend.";
                try {
                    const errorData = await response.json();
                    if (errorData && errorData.detail) {
                        errorMessage = errorData.detail;
                    }
                } catch (parseError) {}
                throw new Error(errorMessage);
            }

            const result = await response.json();
            activeSessionId = result.session_id;
        } catch (backendError) {
            console.warn("Backend unavailable, starting local session:", backendError);
        }

        currentSessionTitle = sessionTitle;

        // 4. Start local session
        sessionStarted = true;
        sessionPaused = false;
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
            "Camera is active. Eye tracking analysis is not connected yet.";

        document.getElementById("musicStatus").innerHTML =
            '<span class="pulse-dot"></span> Music integration pending';

        isStartingSession = false;
        closeSessionTitleModal();

        showToast(`Session "${currentSessionTitle}" started!`);

    } catch (error) {

        console.error("Start session error:", error);

        showToast(error.message || "Unable to start session.");

        if (activatedCameraHere && cameraStream && !sessionStarted) {
            disableCamera();
        }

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
        stopModelPolling();

        updateSessionStatus("paused");

        pauseBtn.textContent = "▶ Resume";

        document.getElementById("focusBadge").textContent = "Paused";

        document.getElementById("focusTitle").textContent =
            "Session paused";

        if (sessionSubtitleDisplay) {
            sessionSubtitleDisplay.textContent =
                "Session paused. Resume whenever you're ready.";
        }

        document.getElementById("musicStatus").innerHTML =
            '<span class="pulse-dot"></span> Session paused';

        showToast("Session paused.");

    } else {

        if (!cameraStream) {
            showToast("Please enable your camera before resuming.");
            return;
        }

        sessionPaused = false;

        startTimer();
        startModelPolling();

        updateSessionStatus("active");

        pauseBtn.textContent = "Ⅱ Pause";

        document.getElementById("focusBadge").textContent = "Active";

        document.getElementById("focusTitle").textContent =
            "Monitoring preview";

        if (sessionSubtitleDisplay) {
            sessionSubtitleDisplay.textContent =
                "Session in progress. Stay present and keep your pace.";
        }

        document.getElementById("musicStatus").innerHTML =
            '<span class="pulse-dot"></span> Music integration pending';

        showToast("Welcome back! Session resumed.");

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

    // End saved session in backend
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

    stopTimer();
    stopModelPolling();

    sessionStarted = false;
    sessionPaused = false;

    updateSessionStatus("inactive");

    startBtn.disabled = false;
    pauseBtn.disabled = true;
    endBtn.disabled = true;

    pauseBtn.textContent = "Ⅱ Pause";

    disableCamera();

    document.getElementById("focusPercentage").textContent = "--";

    document.getElementById("focusBadge").textContent = "Completed";

    document.getElementById("focusTitle").textContent =
        "Session completed";

    document.getElementById("focusDescription").textContent =
        "Your session has ended. Take a moment to rest.";

    document.getElementById("musicStatus").innerHTML =
        '<span class="pulse-dot"></span> Waiting for session';

    elapsedSeconds = 0;
    currentSessionTitle = "";
    activeSessionId = null;

    if (sessionTitleDisplay) {
        sessionTitleDisplay.textContent = "Your focus journey starts here";
    }

    if (sessionSubtitleDisplay) {
        sessionSubtitleDisplay.textContent =
            "Take your time. ARTOVISION is ready to accompany you.";
    }

    updateTimer();

    if (backendEndFailed) {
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

function updateEyeTrackingUI(data) {

    if (!data) return;

    const eye = data.eye_features;
    const gaze = data.gaze_features;

    // FACE DETECTION
    if (!data.face_detected) {
        if (focusBadge) focusBadge.textContent = "No Face";
        if (focusTitle) focusTitle.textContent = "Face Not Detected";
        if (focusDescription) {
            focusDescription.textContent =
                "Please position your face in front of the camera.";
        }

        return;
    }

    // ATTENTION STATUS
    const status = data.attention_status;

    if (focusBadge) focusBadge.textContent = status;
    if (focusTitle) focusTitle.textContent = status;

    if (focusDescription) {
        if (status === "Focused" || status === "On-screen") {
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

    if (modelPollingInterval) return;

    fetchLatestModelOutput();

    modelPollingInterval = setInterval(
        fetchLatestModelOutput,
        1000
    );
}

function stopModelPolling() {

    if (modelPollingInterval) {
        clearInterval(modelPollingInterval);
        modelPollingInterval = null;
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

    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
    }

});