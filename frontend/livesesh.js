
// ==============================
// ARTOVISION - LIVE SESSION
// Camera, Eye Tracking & Adaptive Music Integration
// ==============================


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

// Adaptive Music elements
const musicTitleDisplay =
    document.getElementById("musicTitle") ||
    document.querySelector(".music-details strong");

const musicDescriptionDisplay =
    document.getElementById("musicDescription") ||
    document.querySelector(".music-details span:not(.music-category)");

const musicStatusDisplay =
    document.getElementById("musicStatus");

const sessionMusicToggle =
    document.getElementById("sessionMusicToggle") ||
    Array.from(document.querySelectorAll("button")).find(button =>
        /play music|pause music/i.test(button.textContent.trim())
    );


// ==============================
// VARIABLES
// ==============================

let sessionInterval = null;

let elapsedSeconds = 0;
let sessionStarted = false;
let sessionPaused = false;
let isStartingSession = false;
let currentSessionTitle = "";

// Adaptive Music audio state
const sessionAudio = new Audio();
sessionAudio.preload = "metadata";

let selectedMusic = null;
let resumeMusicAfterPause = false;

const API_BASE_URL = "http://127.0.0.1:8000";


async function startModelProcess() {

    const response = await fetch(
        `${API_BASE_URL}/api/model/start`,
        {
            method: "POST"
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(
            result.detail || "Failed to start eye tracking model."
        );
    }

    return result;

}


async function stopModelProcess() {

    const response = await fetch(
        `${API_BASE_URL}/api/model/stop`,
        {
            method: "POST"
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(
            result.detail || "Failed to stop eye tracking model."
        );
    }

    return result;

}


let modelPollingInterval = null;
let activeSessionId = null;


// ==============================
// NOTIFICATION
// ==============================

let toastTimer;

function showToast(message) {

    if (!toast) {
        console.log(message);
        return;
    }

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);

}


// ==============================
// ADAPTIVE MUSIC
// ==============================

const DEFAULT_MUSIC = {
    name: "Deep Focus",
    subtitle: "Ambient · Recommended",
    image: "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=600",
    audio: "audio/deep-focus.mp3"
};


function setMusicStatus(message) {

    if (musicStatusDisplay) {
        musicStatusDisplay.textContent = message;
    }

}


function updateMusicButton() {

    if (!sessionMusicToggle) return;

    sessionMusicToggle.textContent = sessionAudio.paused
        ? "▶ Play Music"
        : "Ⅱ Pause Music";

    sessionMusicToggle.disabled =
        !selectedMusic || !sessionStarted || sessionPaused;

}


function loadSelectedMusic() {

    let savedMusic = null;

    try {

        savedMusic = JSON.parse(
            localStorage.getItem("artovisionSelectedTrack")
        );

    } catch (error) {

        console.warn(
            "Unable to read selected soundtrack:",
            error
        );

    }

    // Use Deep Focus as the default soundtrack.
    // A manually selected soundtrack takes priority.

    selectedMusic = savedMusic && savedMusic.audio
        ? savedMusic
        : DEFAULT_MUSIC;

    sessionAudio.pause();

    sessionAudio.currentTime = 0;

    sessionAudio.src = selectedMusic.audio;

    sessionAudio.load();

    if (musicTitleDisplay) {
        musicTitleDisplay.textContent =
            selectedMusic.name || "Deep Focus";
    }

    if (musicDescriptionDisplay) {
        musicDescriptionDisplay.textContent =
            selectedMusic.subtitle || "Ambient · Recommended";
    }

    setMusicStatus("Selected soundtrack ready");

    updateMusicButton();

}


async function playSessionMusic() {

    if (!selectedMusic || !selectedMusic.audio) {
        loadSelectedMusic();
    }

    if (!sessionStarted || sessionPaused) {
        return false;
    }

    try {

        if (
            !sessionAudio.src ||
            !sessionAudio.src.endsWith(encodeURI(selectedMusic.audio))
        ) {

            sessionAudio.src = selectedMusic.audio;

            sessionAudio.load();

        }

        await sessionAudio.play();

        resumeMusicAfterPause = false;

        setMusicStatus(
            `Playing: ${selectedMusic.name}`
        );

        updateMusicButton();

        return true;

    } catch (error) {

        console.warn(
            "Session music could not autoplay:",
            error
        );

        setMusicStatus(
            `Ready: ${selectedMusic.name} · Press Play Music`
        );

        updateMusicButton();

        return false;

    }

}


function pauseSessionMusic(forSessionPause = false) {

    const wasPlaying = !sessionAudio.paused;

    if (forSessionPause) {

        resumeMusicAfterPause = wasPlaying;

    } else {

        resumeMusicAfterPause = false;

    }

    sessionAudio.pause();

    if (selectedMusic) {

        setMusicStatus(
            `Paused: ${selectedMusic.name}`
        );

    }

    updateMusicButton();

}


async function resumeSessionMusic() {

    if (resumeMusicAfterPause && selectedMusic) {

        await playSessionMusic();

    } else if (selectedMusic) {

        setMusicStatus(
            `Ready: ${selectedMusic.name}`
        );

    }

    resumeMusicAfterPause = false;

    updateMusicButton();

}


function stopSessionMusic() {

    sessionAudio.pause();

    try {

        sessionAudio.currentTime = 0;

    } catch (error) {

        // Audio metadata may not have loaded yet.

    }

    resumeMusicAfterPause = false;

    if (selectedMusic) {

        setMusicStatus(
            `Selected soundtrack ready: ${selectedMusic.name}`
        );

    } else {

        setMusicStatus("Waiting for session");

    }

    updateMusicButton();

}


// ==============================
// MUSIC BUTTON INTERACTION
// ==============================

if (sessionMusicToggle) {

    sessionMusicToggle.addEventListener("click", async () => {

        if (!selectedMusic) {
            loadSelectedMusic();
        }

        if (!sessionStarted) {

            showToast(
                "Start your focus session before playing music."
            );

            return;

        }

        if (sessionPaused) {

            showToast(
                "Resume your focus session before playing music."
            );

            return;

        }

        if (sessionAudio.paused) {

            const started = await playSessionMusic();

            if (started) {

                showToast(
                    `Playing ${selectedMusic.name}.`
                );

            }

        } else {

            pauseSessionMusic(false);

            showToast("Music paused.");

        }

    });

}


// ==============================
// AUDIO EVENTS
// ==============================

sessionAudio.addEventListener("play", () => {

    if (selectedMusic) {

        setMusicStatus(
            `Playing: ${selectedMusic.name}`
        );

    }

    updateMusicButton();

});


sessionAudio.addEventListener("pause", () => {

    if (selectedMusic && sessionStarted && !sessionPaused) {

        setMusicStatus(
            `Paused: ${selectedMusic.name}`
        );

    }

    updateMusicButton();

});


sessionAudio.addEventListener("error", () => {

    if (selectedMusic) {

        setMusicStatus(
            `Unable to load: ${selectedMusic.name}`
        );

        showToast(
            "Music could not be loaded. Check the MP3 file in frontend/audio."
        );

    }

    updateMusicButton();

});


// ==============================
// CAMERA STREAM
// ==============================

function startCameraStream() {

    video.src = `${API_BASE_URL}/api/video-stream?t=${Date.now()}`;

    cameraContainer.classList.add("camera-active");

    cameraMessage.textContent = "Camera connected";

    cameraSubMessage.textContent =
        "Live camera preview is active";

    cameraToggleBtn.textContent = "Disable";

    showToast("Camera stream connected!");

}


function stopCameraStream() {

    video.src = "";

    video.removeAttribute("src");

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

    startCameraStream();

});


cameraToggleBtn.addEventListener("click", () => {

    if (sessionStarted && !sessionPaused) {

        showToast(
            "Pause or end your session first."
        );

        return;

    }

    if (video.getAttribute("src")) {

        stopCameraStream();

    } else {

        startCameraStream();

    }

});


// ==============================
// TIMER
// ==============================

function updateTimer() {

    const hours = Math.floor(
        elapsedSeconds / 3600
    );

    const minutes = Math.floor(
        (elapsedSeconds % 3600) / 60
    );

    const seconds = elapsedSeconds % 60;

    sessionTimer.textContent = [
        hours,
        minutes,
        seconds
    ].map(value =>
        String(value).padStart(2, "0")
    ).join(":");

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

    const sessionTitle =
        (title || "").trim() || "Focus Session";

    const confirmButton =
        document.getElementById("confirmStartSession");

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


        // 2. Create session in backend

        activeSessionId = null;

        const response = await fetch(
            `${API_BASE_URL}/api/sessions/start`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    user_id: isLoggedIn
                        ? currentUser.nickname
                        : null,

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


        // 3. Start Python eye tracking model

        await startModelProcess();

        modelStarted = true;


        // 4. Connect to Python camera stream

        startCameraStream();


        // 5. Start local session

        currentSessionTitle = sessionTitle;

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

            sessionTitleDisplay.textContent =
                currentSessionTitle;

        }


        if (sessionSubtitleDisplay) {

            sessionSubtitleDisplay.textContent =
                "Session in progress. Stay present and keep your pace.";

        }


        document.getElementById("focusBadge").textContent =
            "Active";

        document.getElementById("focusTitle").textContent =
            "Monitoring preview";

        document.getElementById("focusDescription").textContent =
            "Camera is active. Eye tracking analysis is running.";


        // 6. Load and play selected soundtrack

        loadSelectedMusic();

        // The browser may block automatic playback because
        // backend initialization uses asynchronous requests.
        // Users can press Play Music manually if required.

        await playSessionMusic();


        isStartingSession = false;

        closeSessionTitleModal();

        showToast(
            `Session "${currentSessionTitle}" started!`
        );


    } catch (error) {

        console.error(
            "Start session error:",
            error
        );


        // Clean up model if something failed after it started

        if (modelStarted) {

            try {

                await stopModelProcess();

            } catch (stopError) {

                console.error(
                    "Model cleanup error:",
                    stopError
                );

            }

        }


        stopCameraStream();

        stopSessionMusic();

        sessionStarted = false;

        sessionPaused = false;

        stopTimer();

        stopModelPolling();


        // End saved session if model startup failed

        if (activeSessionId !== null) {

            try {

                await fetch(
                    `${API_BASE_URL}/api/sessions/${activeSessionId}/end`,
                    {
                        method: "POST"
                    }
                );

            } catch (cleanupError) {

                console.error(
                    "Session cleanup error:",
                    cleanupError
                );

            }

        }


        activeSessionId = null;

        updateSessionStatus("inactive");

        startBtn.disabled = false;

        pauseBtn.disabled = true;

        endBtn.disabled = true;

        showToast(
            error.message || "Unable to start session."
        );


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

async function togglePause() {

    if (!sessionStarted) return;


    if (!sessionPaused) {

        // PAUSE SESSION

        sessionPaused = true;

        stopTimer();

        stopModelPolling();

        pauseSessionMusic(true);

        updateSessionStatus("paused");

        pauseBtn.textContent = "▶ Resume";

        document.getElementById("focusBadge").textContent =
            "Paused";

        document.getElementById("focusTitle").textContent =
            "Session paused";


        if (sessionSubtitleDisplay) {

            sessionSubtitleDisplay.textContent =
                "Session paused. Resume whenever you're ready.";

        }


        setMusicStatus(
            selectedMusic
                ? `Session paused · ${selectedMusic.name} paused`
                : "Session paused"
        );

        updateMusicButton();

        showToast("Session paused.");


    } else {

        // RESUME SESSION

        startCameraStream();

        sessionPaused = false;

        startTimer();

        startModelPolling();

        await resumeSessionMusic();

        updateSessionStatus("active");

        pauseBtn.textContent = "Ⅱ Pause";

        document.getElementById("focusBadge").textContent =
            "Active";

        document.getElementById("focusTitle").textContent =
            "Monitoring preview";


        if (sessionSubtitleDisplay) {

            sessionSubtitleDisplay.textContent =
                "Session in progress. Stay present and keep your pace.";

        }


        if (selectedMusic && sessionAudio.paused) {

            setMusicStatus(
                `Ready: ${selectedMusic.name}`
            );

        } else if (selectedMusic) {

            setMusicStatus(
                `Playing: ${selectedMusic.name}`
            );

        }

        updateMusicButton();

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

    let modelStopFailed = false;


    // 1. Stop Python eye tracking model

    try {

        await stopModelProcess();

    } catch (error) {

        console.error(
            "Stop model error:",
            error
        );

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

                throw new Error(
                    "Failed to end session in backend."
                );

            }

        } catch (error) {

            console.error(
                "End session error:",
                error
            );

            backendEndFailed = true;

        }

    }


    // 3. Stop local monitoring

    stopTimer();

    stopModelPolling();

    stopCameraStream();

    stopSessionMusic();


    sessionStarted = false;

    sessionPaused = false;

    updateSessionStatus("inactive");


    startBtn.disabled = false;

    pauseBtn.disabled = true;

    endBtn.disabled = true;

    pauseBtn.textContent = "Ⅱ Pause";


    // 4. Reset focus status

    document.getElementById("focusPercentage").textContent =
        "--";

    document.getElementById("focusBadge").textContent =
        "Completed";

    document.getElementById("focusTitle").textContent =
        "Session completed";

    document.getElementById("focusDescription").textContent =
        "Your session has ended. Take a moment to rest.";


    // 5. Reset eye tracking metrics

    document.getElementById("blinkCount").textContent =
        "--";

    document.getElementById("perclosValue").textContent =
        "--";

    document.getElementById("eyeClosure").textContent =
        "--";

    document.getElementById("gazeDirection").textContent =
        "--";


    // 6. Reset music status

    if (selectedMusic) {

        setMusicStatus(
            `Selected soundtrack ready: ${selectedMusic.name}`
        );

    } else {

        setMusicStatus("Waiting for session");

    }

    updateMusicButton();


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

        showToast(
            "Session ended, but model could not be stopped."
        );

    } else if (backendEndFailed) {

        showToast(
            "Session ended locally, but backend update failed."
        );

    } else {

        showToast(
            "Session ended. Great work!"
        );

    }

}


// ==============================
// FETCH LATEST MODEL OUTPUT
// ==============================

async function fetchLatestModelOutput() {

    if (!sessionStarted || sessionPaused) return;

    try {

        const response = await fetch(
            `${API_BASE_URL}/api/model-output/latest`
        );

        if (!response.ok) return;

        const result = await response.json();

        if (result && result.success && result.data) {

            updateEyeTrackingUI(result.data);

        }

    } catch (error) {

        // Ignore transient backend/polling errors while session runs.

    }

}


// ==============================
// UPDATE EYE TRACKING UI
// ==============================

function updateEyeTrackingUI(data) {

    if (!data) return;

    const eye = data.eye_features;

    const gaze = data.gaze_features;


    // FACE DETECTION

    if (!data.face_detected) {

        if (focusBadge) {
            focusBadge.textContent = "No Face";
        }

        if (focusTitle) {
            focusTitle.textContent = "Face Not Detected";
        }

        if (focusDescription) {

            focusDescription.textContent =
                "Please position your face in front of the camera.";

        }

        return;

    }


    // ATTENTION STATUS

    const status = data.attention_status;

    if (focusBadge) {
        focusBadge.textContent = status;
    }

    if (focusTitle) {
        focusTitle.textContent = status;
    }


    if (focusDescription) {

        if (
            status === "Focused" ||
            status === "On-screen"
        ) {

            focusDescription.textContent =
                "Your gaze and eye activity indicate an attentive state.";

        } else if (
            status === "Distracted" ||
            status === "Away"
        ) {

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

        if (blinkCountDisplay) {

            blinkCountDisplay.textContent =
                eye.blink_count;

        }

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


// ==============================
// MODEL POLLING
// ==============================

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

startBtn.addEventListener(
    "click",
    openSessionTitleModal
);


sessionTitleForm.addEventListener("submit", async event => {

    event.preventDefault();

    event.stopPropagation();

    const title = sessionTitleInput.value.trim();

    await startSession(title);

});


closeSessionModalBtn.addEventListener(
    "click",
    closeSessionTitleModal
);


cancelSessionModalBtn.addEventListener(
    "click",
    closeSessionTitleModal
);


sessionTitleModal.addEventListener("click", event => {

    if (event.target === sessionTitleModal) {

        closeSessionTitleModal();

    }

});


document.addEventListener("keydown", event => {

    if (
        event.key === "Escape" &&
        !sessionTitleModal.hidden
    ) {

        closeSessionTitleModal();

    }

});


pauseBtn.addEventListener(
    "click",
    togglePause
);


endBtn.addEventListener(
    "click",
    endSession
);


// ==============================
// USER SESSION & THEME SYNC
// ==============================

function syncUserSession() {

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

    const sidebarName =
        document.getElementById("sidebarName");

    const sidebarStatus =
        document.getElementById("sidebarStatus");

    const sidebarAvatar =
        document.getElementById("sidebarAvatar");

    const topAvatar =
        document.getElementById("topAvatar");

    const signInButton =
        document.getElementById("signInButton");

    const notificationButton =
        document.getElementById("notificationButton");


    if (isLoggedIn) {

        const nickname = currentUser.nickname;

        const initial =
            nickname.charAt(0).toUpperCase();

        if (sidebarName) {
            sidebarName.textContent = nickname;
        }

        if (sidebarStatus) {
            sidebarStatus.textContent = "Personal Account";
        }

        if (sidebarAvatar) {
            sidebarAvatar.textContent = initial;
        }

        if (topAvatar) {
            topAvatar.textContent = initial;
        }

        if (signInButton) {
            signInButton.classList.add("hidden");
        }

        if (notificationButton) {
            notificationButton.classList.remove("hidden");
        }

    } else {

        if (sidebarName) {
            sidebarName.textContent = "Guest";
        }

        if (sidebarStatus) {
            sidebarStatus.textContent = "Guest Mode";
        }

        if (sidebarAvatar) {
            sidebarAvatar.textContent = "G";
        }

        if (topAvatar) {
            topAvatar.textContent = "G";
        }

        if (signInButton) {
            signInButton.classList.remove("hidden");
        }

        if (notificationButton) {
            notificationButton.classList.add("hidden");
        }

    }


    const personalLinks = [
        "history.html",
        "analytics.html",
        "settings.html"
    ];

    document.querySelectorAll(".nav-link").forEach(link => {

        const href = link.getAttribute("href");

        if (personalLinks.includes(href)) {

            link.classList.toggle(
                "hidden",
                !isLoggedIn
            );

        }

    });


    try {

        const savedSettings = JSON.parse(
            localStorage.getItem("artovisionSettings")
        );

        if (savedSettings && savedSettings.darkMode) {

            document.body.classList.add(
                "settings-dark-preview"
            );

        }

    } catch (error) {

        // Ignore invalid saved settings.

    }

}


syncUserSession();


// ==============================
// INITIALIZATION
// ==============================

updateTimer();

updateSessionStatus("inactive");

// Load the selected soundtrack from Music Discovery.
loadSelectedMusic();


// ==============================
// MOBILE SIDEBAR
// ==============================

const sidebar = document.getElementById("sidebar");

const menuToggle =
    document.getElementById("menuToggle");

if (menuToggle && sidebar) {

    menuToggle.addEventListener("click", () => {

        sidebar.classList.toggle("open");

    });

}


document.addEventListener("click", event => {

    if (
        window.innerWidth <= 800 &&
        sidebar &&
        sidebar.classList.contains("open") &&
        !sidebar.contains(event.target) &&
        !event.target.closest("#menuToggle")
    ) {

        sidebar.classList.remove("open");

    }

});


// ==============================
// OTHER NAVIGATION
// ==============================

document.querySelectorAll("[data-page]").forEach(link => {

    link.addEventListener("click", event => {

        event.preventDefault();

        showToast(
            link.dataset.page + " page is coming next."
        );

    });

});


// ==============================
// CLEANUP
// ==============================

window.addEventListener("beforeunload", () => {

    stopTimer();

    stopModelPolling();

    stopCameraStream();

    sessionAudio.pause();

    if (sessionStarted) {

        if (navigator.sendBeacon) {

            navigator.sendBeacon(
                `${API_BASE_URL}/api/model/stop`
            );

            if (activeSessionId !== null) {

                navigator.sendBeacon(
                    `${API_BASE_URL}/api/sessions/${activeSessionId}/end`
                );

            }

        }

    }

});
