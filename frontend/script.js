
// ==============================
// ARTOVISION - DASHBOARD
// GUEST MODE & USER MODE
// ==============================


// ==============================
// TOAST NOTIFICATION
// ==============================

const toast = document.getElementById("toast");
let toastTimer;

function showToast(message) {
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2800);
}


// ==============================
// AUTOMATIC DATE
// ==============================

const dateNode = document.getElementById("todayDate");

if (dateNode) {
    dateNode.textContent = new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric"
    }).format(new Date());
}


// ==============================
// USER SESSION
// ==============================

// Jika belum ada data user, otomatis masuk sebagai Guest.
function getCurrentUser() {
    try {
        return JSON.parse(localStorage.getItem("artovisionUser"));
    } catch (error) {
        return null;
    }
}

const currentUser = getCurrentUser();
const isLoggedIn = Boolean(currentUser && currentUser.nickname);


// ==============================
// DASHBOARD DISPLAY
// ==============================

function setupDashboard() {

    const welcomeTitle = document.getElementById("welcomeTitle");
    const welcomeSubtitle = document.getElementById("welcomeSubtitle");

    const sidebarName = document.getElementById("sidebarName");
    const sidebarStatus = document.getElementById("sidebarStatus");
    const sidebarAvatar = document.getElementById("sidebarAvatar");
    const topAvatar = document.getElementById("topAvatar");

    const signInButton = document.getElementById("signInButton");
    const signUpButton = document.getElementById("signUpButton");
    const guestPrompt = document.getElementById("guestPrompt");

    const personalContent = document.querySelectorAll(".personal-content");

    if (isLoggedIn) {

        // LOGGED-IN MODE

        const nickname = currentUser.nickname;
        const initial = nickname.charAt(0).toUpperCase();

        welcomeTitle.innerHTML =
            `Welcome back, ${nickname} <span class="wave">✦</span>`;

        welcomeSubtitle.textContent =
            "A little progress each day adds up. Ready to focus?";

        sidebarName.textContent = nickname;
        sidebarStatus.textContent = "Personal Account";

        sidebarAvatar.textContent = initial;
        topAvatar.textContent = initial;

        // Show personal dashboard content
        personalContent.forEach(section => {
            section.classList.remove("hidden");
        });

        // Hide guest prompt and Sign In button
        if (guestPrompt) guestPrompt.classList.add("hidden");
        if (signInButton) signInButton.classList.add("hidden");
        if (signUpButton) signUpButton.classList.add("hidden");


    } else {

        // GUEST MODE

        welcomeTitle.innerHTML =
            'Welcome to ARTOVISION! <span class="wave">✦</span>';

        welcomeSubtitle.textContent =
            "Your space to study, stay present, and find your flow.";

        sidebarName.textContent = "Guest";
        sidebarStatus.textContent = "Guest Mode";

        sidebarAvatar.textContent = "G";
        topAvatar.textContent = "G";

        // Hide personal dashboard content
        personalContent.forEach(section => {
            section.classList.add("hidden");
        });

        // Show guest prompt and Sign In button
        if (guestPrompt) guestPrompt.classList.remove("hidden");
        if (signInButton) signInButton.classList.remove("hidden");
        if (signUpButton) signUpButton.classList.remove("hidden");
    }

    // Restrict personal navigation for Guest
    const personalLinks = [
        "history.html",
        "analytics.html",
        "settings.html"
    ];

    document.querySelectorAll(".nav-link").forEach(link => {
        const href = link.getAttribute("href");

        if (personalLinks.includes(href)) {
            link.classList.toggle("hidden", !isLoggedIn);
        }
    });
}

setupDashboard();

// Sync dashboard overview stats with saved (logged-in) sessions + baseline
async function syncDashboardStats() {
    if (!isLoggedIn || !currentUser?.nickname) return;

    const statsSection = document.getElementById("statsSection");
    if (!statsSection) return;

    const cards = statsSection.querySelectorAll(".stat-card");
    if (cards.length < 2) return;

    const API_BASE_URL =
        window.location.port === "5500" || window.location.port === "5501"
            ? "http://127.0.0.1:8000"
            : window.location.origin;

    try {
        const response = await fetch(
            `${API_BASE_URL}/api/sessions?user_id=${encodeURIComponent(currentUser.nickname)}`
        );
        if (!response.ok) return;

        const result = await response.json();
        const savedItems = result.items || [];
        if (savedItems.length === 0) return;

        // Baseline overview stats shown on dashboard (6 sessions, 4h 15m, 86%)
        const baseCount = 6;
        const baseMinutes = 4 * 60 + 15;
        const baseFocus = 86;

        const addedMinutes = savedItems.reduce(
            (sum, item) => sum + Math.max(1, Number(item.duration_minutes) || 1),
            0
        );
        const savedAvgFocus =
            savedItems.reduce(
                (sum, item) => sum + (Number.isFinite(item.focused_pct) ? item.focused_pct : 100),
                0
            ) / savedItems.length;

        const totalCount = baseCount + savedItems.length;
        const totalMinutes = baseMinutes + addedMinutes;
        const avgFocus = Math.round(
            (baseFocus * baseCount + savedAvgFocus * savedItems.length) / totalCount
        );

        const attentionValue = cards[0].querySelector(".stat-value");
        const attentionBar = cards[0].querySelector(".progress-fill");
        if (attentionValue) {
            attentionValue.innerHTML = `${avgFocus}<span>%</span>`;
        }
        if (attentionBar) {
            attentionBar.style.width = `${avgFocus}%`;
        }

        const totalHours = Math.floor(totalMinutes / 60);
        const remMinutes = totalMinutes % 60;
        const focusTimeValue = cards[1].querySelector(".stat-value");
        const focusTimeFoot = cards[1].querySelector(".stat-foot");
        if (focusTimeValue) {
            focusTimeValue.innerHTML = `${totalHours}h ${remMinutes}<span>m</span>`;
        }
        if (focusTimeFoot) {
            focusTimeFoot.textContent = `Across ${totalCount} sessions this week`;
        }
    } catch (error) {
        // Keep baseline stats if backend is unavailable
    }
}

syncDashboardStats();

window.addEventListener("message", event => {
    if (event.data?.type === "artovision:refresh") {
        syncDashboardStats();
    }
});

// Apply saved dark mode preference
try {
    const savedSettings = JSON.parse(localStorage.getItem("artovisionSettings"));
    if (savedSettings && savedSettings.darkMode) {
        document.body.classList.add("settings-dark-preview");
    }
} catch (error) {}


// ==============================
// START SESSION BUTTON
// ==============================

function beginSession() {
    if (window.artovisionNavigate) {
        window.artovisionNavigate("livesesh.html");
    } else {
        window.location.href = "livesesh.html";
    }
}

const startSessionButton = document.getElementById("startSession");
const quickStartButton = document.getElementById("quickStart");

if (startSessionButton) {
    startSessionButton.addEventListener("click", beginSession);
}

if (quickStartButton) {
    quickStartButton.addEventListener("click", beginSession);
}


// ==============================
// MUSIC DISCOVERY BUTTON
// ==============================

const exploreMusicButton = document.getElementById("exploreMusic");

if (exploreMusicButton) {
    exploreMusicButton.addEventListener("click", () => {
        if (window.artovisionNavigate) {
            window.artovisionNavigate("music.html");
        } else {
            window.location.href = "music.html";
        }
    });
}


// ==============================
// SIDEBAR NAVIGATION
// ==============================

document.querySelectorAll(".nav-link").forEach(link => {

    link.addEventListener("click", event => {

        const href = link.getAttribute("href");

        if (href && href !== "#") {
            return;
        }

        event.preventDefault();

        const label = link.textContent.trim();

        if (label.includes("Dashboard")) {
            return;
        }

        showToast(`${label} page is coming next.`);
    });

});


// ==============================
// MOBILE SIDEBAR
// ==============================

const sidebar = document.getElementById("sidebar");
const menuToggle = document.getElementById("menuToggle");

if (sidebar && menuToggle) {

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
