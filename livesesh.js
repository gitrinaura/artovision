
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

const toast = document.getElementById("toast");

// ==============================
// VARIABLES
// ==============================

let cameraStream = null;
let sessionInterval = null;

let elapsedSeconds = 0;
let sessionStarted = false;
let sessionPaused = false;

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
// START SESSION
// ==============================

function startSession() {

    if (!cameraStream) {
        showToast("Please enable your camera first.");
        return;
    }

    if (sessionStarted) return;

    sessionStarted = true;
    sessionPaused = false;

    startTimer();

    updateSessionStatus("active");

    startBtn.disabled = true;
    pauseBtn.disabled = false;
    endBtn.disabled = false;

    pauseBtn.textContent = "Ⅱ Pause";

    document.getElementById("focusBadge").textContent = "Active";

    document.getElementById("focusTitle").textContent =
        "Monitoring preview";

    document.getElementById("focusDescription").textContent =
        "Camera is active. Eye tracking analysis is not connected yet.";

    document.getElementById("musicStatus").innerHTML =
        '<span class="pulse-dot"></span> Music integration pending';

    showToast("Focus session started!");

}

// ==============================
// PAUSE / RESUME SESSION
// ==============================

function togglePause() {

    if (!sessionStarted) return;

    if (!sessionPaused) {

        sessionPaused = true;

        stopTimer();

        updateSessionStatus("paused");

        pauseBtn.textContent = "▶ Resume";

        document.getElementById("focusBadge").textContent = "Paused";

        document.getElementById("focusTitle").textContent =
            "Session paused";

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

        updateSessionStatus("active");

        pauseBtn.textContent = "Ⅱ Pause";

        document.getElementById("focusBadge").textContent = "Active";

        document.getElementById("focusTitle").textContent =
            "Monitoring preview";

        document.getElementById("musicStatus").innerHTML =
            '<span class="pulse-dot"></span> Music integration pending';

        showToast("Welcome back! Session resumed.");

    }

}

// ==============================
// END SESSION
// ==============================

function endSession() {

    if (!sessionStarted) return;

    stopTimer();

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

    updateTimer();

    showToast("Session ended. Great work!");

}

// ==============================
// EVENT LISTENERS
// ==============================

startBtn.addEventListener("click", startSession);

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

    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
    }

});