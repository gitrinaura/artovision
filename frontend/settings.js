
/* ======================================
   ARTOVISION - SETTINGS
====================================== */



/* ======================================
   ELEMENTS
====================================== */

const nicknameInput = document.getElementById("nickname");

const accountDisplayName =
    document.getElementById("accountDisplayName");

const accountAvatar =
    document.getElementById("accountAvatar");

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

const settingsToast =
    document.getElementById("settingsToast");


/* ======================================
   TOAST MESSAGE
====================================== */

let toastTimer;

function showToast(message) {

    settingsToast.textContent = message;
    settingsToast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        settingsToast.classList.remove("show");
    }, 2500);

}


/* ======================================
   LOAD SAVED SETTINGS
====================================== */


const defaultSettings = {

    nickname: "Amanda",

    musicPreference: "Focus",

    darkMode: false,
    autoplay: false,

    sessionDuration: "45",
    recommendationMode: "adaptive",
    reminder: true,

    saveHistory: true,

    sessionNotification: true,
    musicNotification: true,
    weeklyNotification: false

};

let userSettings = { ...defaultSettings };


try {

    const savedSettings = localStorage.getItem("artovisionSettings");

    if (savedSettings) {

        userSettings = {
            ...defaultSettings,
            ...JSON.parse(savedSettings)
        };

    }

} catch (error) {

    console.warn("Could not load saved settings:", error);

}


/* ======================================
   SAVE SETTINGS
====================================== */

function saveSettings() {

    try {

        localStorage.setItem(
            "artovisionSettings",
            JSON.stringify(userSettings)
        );

        return true;

    } catch (error) {

        console.error("Could not save settings:", error);

        showToast("Unable to save settings in this browser.");

        return false;

    }

}


const API_BASE_URL =
    window.location.port === "5500" || window.location.port === "5501"
        ? "http://127.0.0.1:8000"
        : window.location.origin;

function getLoggedInUser() {
    try {
        return JSON.parse(localStorage.getItem("artovisionUser"));
    } catch (error) {
        return null;
    }
}

const activeAuthUser = getLoggedInUser();
if (activeAuthUser && activeAuthUser.nickname) {
    userSettings.nickname = activeAuthUser.nickname;
}


/* ======================================
   UPDATE PROFILE DISPLAY
====================================== */


function updateProfileDisplay() {

    const loggedInUser = getLoggedInUser();
    const isLoggedIn = Boolean(loggedInUser && loggedInUser.nickname);
    const nickname = isLoggedIn
        ? loggedInUser.nickname
        : (userSettings.nickname || "Guest");

    nicknameInput.value = nickname;

    accountDisplayName.textContent = nickname;

    const initial = nickname.charAt(0).toUpperCase();

    accountAvatar.textContent = initial;
    sidebarAvatar.textContent = initial;
    topAvatar.textContent = initial;

    sidebarName.textContent = nickname;

    if (sidebarStatus) {
        sidebarStatus.textContent = isLoggedIn ? "Personal Account" : "Guest Mode";
    }

    if (signInButton) {
        signInButton.classList.toggle("hidden", isLoggedIn);
    }

    if (notificationButton) {
        notificationButton.classList.toggle("hidden", !isLoggedIn);
    }

}



/* ======================================
   LOAD SETTINGS INTO INPUTS
====================================== */

function loadSettings() {

    updateProfileDisplay();

    document.getElementById("musicPreference").value =
        userSettings.musicPreference;

    document.getElementById("darkModeToggle").checked =
        userSettings.darkMode;

    document.getElementById("autoplayToggle").checked =
        userSettings.autoplay;

    document.getElementById("sessionDuration").value =
        userSettings.sessionDuration;

    document.getElementById("recommendationMode").value =
        userSettings.recommendationMode;

    document.getElementById("reminderToggle").checked =
        userSettings.reminder;

    document.getElementById("saveHistoryToggle").checked =
        userSettings.saveHistory;

    document.getElementById("sessionNotification").checked =
        userSettings.sessionNotification;

    document.getElementById("musicNotification").checked =
        userSettings.musicNotification;

    document.getElementById("weeklyNotification").checked =
        userSettings.weeklyNotification;

    updateModeDescription();
    applyDarkMode();

}



/* ======================================
   ACCOUNT SETTINGS
====================================== */

document.getElementById("saveProfileButton").addEventListener("click", async () => {

    const nickname = nicknameInput.value.trim();

    if (!nickname) {

        showToast("Please enter a nickname.");

        return;

    }

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(nickname)) {

        showToast(
            "Use 3-20 characters: letters, numbers, or underscores."
        );

        return;

    }

    const loggedInUser = getLoggedInUser();

    if (loggedInUser && loggedInUser.user_id) {
        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/profile`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    user_id: loggedInUser.user_id,
                    nickname
                })
            });

            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                showToast(result.detail || "Unable to update profile.");
                return;
            }

            localStorage.setItem(
                "artovisionUser",
                JSON.stringify({
                    user_id: result.user_id,
                    nickname: result.nickname
                })
            );
        } catch (error) {
            showToast("Unable to connect to server to update profile.");
            return;
        }
    }

    userSettings.nickname = nickname;

    if (saveSettings()) {

        updateProfileDisplay();

        showToast("Nickname updated successfully!");

    }

});


document.getElementById("editProfileButton").addEventListener("click", () => {

    nicknameInput.focus();

    nicknameInput.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });

});



/* ======================================
   PREFERENCES
====================================== */

document.getElementById("musicPreference").addEventListener("change", event => {

    userSettings.musicPreference = event.target.value;

    if (saveSettings()) {
        showToast("Music preference saved!");
    }

});


document.getElementById("autoplayToggle").addEventListener("change", event => {

    userSettings.autoplay = event.target.checked;

    if (saveSettings()) {
        showToast("Autoplay preference updated.");
    }

});


/* ======================================
   DARK MODE
====================================== */

const darkModeToggle = document.getElementById("darkModeToggle");

function applyDarkMode() {

    document.body.classList.toggle(
        "settings-dark-preview",
        userSettings.darkMode
    );

}


darkModeToggle.addEventListener("change", event => {

    userSettings.darkMode = event.target.checked;

    applyDarkMode();

    if (saveSettings()) {
        showToast("Display preference saved.");
    }

});


/* ======================================
   SESSION SETTINGS
====================================== */

const recommendationMode =
    document.getElementById("recommendationMode");

const modeDescription =
    document.getElementById("modeDescription");


function updateModeDescription() {

    if (recommendationMode.value === "adaptive") {

        modeDescription.textContent =
            "ARTOVISION recommends music based on your detected visual attention state.";

    } else {

        modeDescription.textContent =
            "You can manually select your preferred music from the Music Discovery page.";

    }

}


recommendationMode.addEventListener("change", updateModeDescription);


document.getElementById("saveSessionButton").addEventListener("click", () => {

    userSettings.sessionDuration =
        document.getElementById("sessionDuration").value;

    userSettings.recommendationMode =
        recommendationMode.value;

    userSettings.reminder =
        document.getElementById("reminderToggle").checked;

    if (saveSettings()) {
        showToast("Study session preferences saved!");
    }

});


/* ======================================
   PRIVACY SETTINGS
====================================== */

document.getElementById("saveHistoryToggle").addEventListener("change", event => {

    userSettings.saveHistory = event.target.checked;

    if (saveSettings()) {

        showToast(
            event.target.checked
                ? "Session history saving enabled."
                : "Session history saving disabled."
        );

    }

});


/* ======================================
   CAMERA PERMISSION CHECK
====================================== */

document.getElementById("checkCameraButton").addEventListener("click", async () => {

    const cameraStatus = document.getElementById("cameraStatus");

    if (!navigator.permissions || !navigator.permissions.query) {

        cameraStatus.textContent =
            "Camera permission status is not supported by this browser.";

        return;

    }

    try {

        const permission = await navigator.permissions.query({
            name: "camera"
        });

        if (permission.state === "granted") {

            cameraStatus.textContent = "Camera permission: Allowed.";

        } else if (permission.state === "denied") {

            cameraStatus.textContent =
                "Camera permission: Blocked. Check your browser settings.";

        } else {

            cameraStatus.textContent =
                "Camera permission: Not granted yet.";

        }

    } catch (error) {

        cameraStatus.textContent =
            "Camera permission status is unavailable in this browser.";

    }

});


/* ======================================
   NOTIFICATIONS
====================================== */

document.getElementById("saveNotificationButton").addEventListener("click", () => {

    userSettings.sessionNotification =
        document.getElementById("sessionNotification").checked;

    userSettings.musicNotification =
        document.getElementById("musicNotification").checked;

    userSettings.weeklyNotification =
        document.getElementById("weeklyNotification").checked;

    if (saveSettings()) {
        showToast("Notification preferences saved!");
    }

});


/* ======================================
   SETTINGS MENU NAVIGATION
====================================== */

const settingsMenuItems =
    document.querySelectorAll(".settings-menu-item");


settingsMenuItems.forEach(item => {

    item.addEventListener("click", () => {

        settingsMenuItems.forEach(menuItem => {
            menuItem.classList.remove("active");
        });

        item.classList.add("active");

        const targetId = item.dataset.target;
        const targetSection = document.getElementById(targetId);

        if (targetSection) {

            targetSection.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        }

    });

});


/* ======================================
   SIGN OUT
====================================== */

document.getElementById("signOutButton").addEventListener("click", () => {

    const confirmation = confirm(
        "Are you sure you want to sign out?"
    );

    if (confirmation) {

        localStorage.removeItem("artovisionUser");
        showToast("Signed out successfully!");

        setTimeout(() => {
            if (window.parent !== window) {
                const targetOrigin =
                    window.location.origin === "null" ? "*" : window.location.origin;
                window.parent.postMessage({ type: "artovision:reload" }, targetOrigin);
            } else {
                window.location.href = "index.html";
            }
        }, 800);

    }

});


/* ======================================
   MOBILE SIDEBAR
====================================== */

const sidebar = document.getElementById("sidebar");
const menuToggle = document.getElementById("menuToggle");


if (menuToggle && sidebar) {

    menuToggle.addEventListener("click", () => {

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

}


/* ======================================
   INITIALIZE
====================================== */

loadSettings();
