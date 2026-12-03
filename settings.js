
/* ======================================
   ARTOVISION - SETTINGS
====================================== */


/* ======================================
   ELEMENTS
====================================== */

const fullName = document.getElementById("fullName");
const emailAddress = document.getElementById("emailAddress");

const accountDisplayName = document.getElementById("accountDisplayName");
const accountAvatar = document.getElementById("accountAvatar");

const sidebarName = document.getElementById("sidebarName");
const sidebarAvatar = document.getElementById("sidebarAvatar");
const topAvatar = document.getElementById("topAvatar");

const settingsToast = document.getElementById("settingsToast");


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

    name: "Amanda",
    email: "amanda@example.com",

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


/* ======================================
   UPDATE PROFILE DISPLAY
====================================== */

function updateProfileDisplay() {

    const name = userSettings.name || "Amanda";

    fullName.value = name;
    emailAddress.value = userSettings.email;

    accountDisplayName.textContent = name;

    const initial = name.charAt(0).toUpperCase();

    accountAvatar.textContent = initial;
    sidebarAvatar.textContent = initial;
    topAvatar.textContent = initial;

    sidebarName.textContent = name;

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

document.getElementById("saveProfileButton").addEventListener("click", () => {

    const name = fullName.value.trim();
    const email = emailAddress.value.trim();

    if (!name || !email) {

        showToast("Please complete your profile information.");

        return;

    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {

        showToast("Please enter a valid email address.");

        return;

    }

    userSettings.name = name;
    userSettings.email = email;

    if (saveSettings()) {

        updateProfileDisplay();

        showToast("Profile updated successfully!");

    }

});


document.getElementById("editProfileButton").addEventListener("click", () => {

    fullName.focus();

    fullName.scrollIntoView({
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

        showToast("Sign out is not connected to authentication yet.");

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
