// ======================================
// ARTOVISION - FOCUS ANALYTICS
// ======================================

// DUMMY DATA

const analyticsData = {
    week: {
        studyTime: "18h 45m",
        averageFocus: "82%",
        sessionsCompleted: "24",
        longestSession: "2h 15m",

        focus: [65, 78, 72, 88, 80, 94, 82],
        focusLabels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],

        breakdown: [68, 22, 10],

        studyHours: [2.5, 3.5, 2, 4, 3, 5, 2.75],

        sessions: [
            {
                name: "Biomedical Imaging",
                date: "Today · 10:30 AM",
                duration: "1h 25m",
                score: "89%",
                status: "Completed"
            },
            {
                name: "Signal Processing",
                date: "Yesterday · 7:00 PM",
                duration: "50 min",
                score: "76%",
                status: "Completed"
            },
            {
                name: "Biomaterial Study",
                date: "Yesterday · 2:00 PM",
                duration: "1h 10m",
                score: "84%",
                status: "Completed"
            },
            {
                name: "Medical Instrumentation",
                date: "Monday · 9:00 AM",
                duration: "2h 15m",
                score: "91%",
                status: "Completed"
            }
        ]
    },

    month: {
        studyTime: "76h 30m",
        averageFocus: "79%",
        sessionsCompleted: "96",
        longestSession: "3h 10m",

        focus: [72, 76, 80, 74, 85, 79, 88, 82, 75, 84, 90, 79],
        focusLabels: ["1", "3", "5", "7", "9", "11", "13", "15", "17", "19", "21", "23"],

        breakdown: [65, 24, 11],

        studyHours: [3, 2.5, 4, 3.5, 5, 2, 4],

        sessions: [
            {
                name: "Biomedical Imaging",
                date: "Nov 24 · 10:30 AM",
                duration: "1h 25m",
                score: "89%",
                status: "Completed"
            },
            {
                name: "Signal Processing",
                date: "Nov 23 · 7:00 PM",
                duration: "50 min",
                score: "76%",
                status: "Completed"
            },
            {
                name: "Biomaterial Study",
                date: "Nov 22 · 2:00 PM",
                duration: "1h 10m",
                score: "84%",
                status: "Completed"
            },
            {
                name: "Medical Instrumentation",
                date: "Nov 20 · 9:00 AM",
                duration: "2h 15m",
                score: "91%",
                status: "Completed"
            }
        ]
    }
};


// ======================================
// TOAST NOTIFICATION
// ======================================

const toast = document.getElementById("toast");
let toastTimer;

function showToast(message) {
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}


// ======================================
// UPDATE STAT CARDS
// ======================================

function updateStats(data) {

    document.getElementById("studyTime").textContent =
        data.studyTime;

    document.getElementById("averageFocus").textContent =
        data.averageFocus;

    document.getElementById("sessionsCompleted").textContent =
        data.sessionsCompleted;

    document.getElementById("longestSession").textContent =
        data.longestSession;
}


// ======================================
// UPDATE FOCUS CHART
// ======================================

function updateFocusChart(data) {

    const chart = document.getElementById("focusChart");

    chart.innerHTML = "";

    data.focus.forEach((value, index) => {

        const barItem = document.createElement("div");
        barItem.className = "bar-item";

        const bar = document.createElement("div");
        bar.className = "bar";
        bar.style.height = value + "%";
        bar.title = `Focus: ${value}%`;

        const label = document.createElement("span");
        label.className = "bar-label";
        label.textContent = data.focusLabels[index];

        barItem.appendChild(bar);
        barItem.appendChild(label);

        chart.appendChild(barItem);
    });
}


// ======================================
// UPDATE FOCUS BREAKDOWN
// ======================================

function updateBreakdown(data) {

    const [focused, distracted, low] = data.breakdown;

    const donut = document.getElementById("donutChart");

    donut.style.background = `
        conic-gradient(
            #8B7AB8 0% ${focused}%,
            #D9C9E7 ${focused}% ${focused + distracted}%,
            #F1E8F0 ${focused + distracted}% 100%
        )
    `;

    document.getElementById("focusedPercent").textContent =
        focused + "%";

    document.getElementById("focusedValue").textContent =
        focused + "%";

    document.getElementById("distractedValue").textContent =
        distracted + "%";

    document.getElementById("lowValue").textContent =
        low + "%";
}


// ======================================
// UPDATE STUDY TIME DISTRIBUTION
// ======================================

function updateStudyDistribution(data) {

    const container = document.getElementById("studyDistribution");

    container.innerHTML = "";

    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    const maxHours = Math.max(...data.studyHours);

    data.studyHours.forEach((hours, index) => {

        const day = document.createElement("div");
        day.className = "study-day";

        const value = document.createElement("strong");
        value.textContent = hours + "h";

        const track = document.createElement("div");
        track.className = "study-track";

        const fill = document.createElement("div");
        fill.className = "study-fill";

        fill.style.height = (hours / maxHours * 100) + "%";

        const label = document.createElement("span");
        label.textContent = days[index];

        track.appendChild(fill);

        day.appendChild(value);
        day.appendChild(track);
        day.appendChild(label);

        container.appendChild(day);
    });
}


// ======================================
// UPDATE RECENT SESSIONS
// ======================================

function updateSessions(data) {

    const table = document.getElementById("sessionTable");

    table.innerHTML = "";

    data.sessions.forEach(session => {

        const row = document.createElement("tr");

        row.innerHTML = `
            <td class="session-name">${session.name}</td>
            <td>${session.date}</td>
            <td>${session.duration}</td>
            <td class="focus-score">${session.score}</td>
            <td>
                <span class="status-pill">${session.status}</span>
            </td>
        `;

        table.appendChild(row);
    });
}


// ======================================
// UPDATE ALL ANALYTICS
// ======================================

function updateAnalytics(period) {

    const data = analyticsData[period];

    updateStats(data);
    updateFocusChart(data);
    updateBreakdown(data);
    updateStudyDistribution(data);
    updateSessions(data);
}


// ======================================
// EVENT LISTENERS
// ======================================

const periodFilter = document.getElementById("periodFilter");

periodFilter.addEventListener("change", function () {

    const selectedPeriod = this.value;

    updateAnalytics(selectedPeriod);

});


// VIEW ALL BUTTON

document.getElementById("viewAllButton")
    .addEventListener("click", function () {

        if (window.artovisionNavigate) {
            window.artovisionNavigate("history.html");
        } else {
            window.location.href = "history.html";
        }

    });


// ======================================
// USER SESSION & THEME SYNC
// ======================================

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

    try {
        const savedSettings = JSON.parse(localStorage.getItem("artovisionSettings"));
        if (savedSettings && savedSettings.darkMode) {
            document.body.classList.add("settings-dark-preview");
        }
    } catch (error) {}
}

syncUserSession();


// ======================================
// MOBILE SIDEBAR & NAVIGATION
// ======================================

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

document.querySelectorAll("[data-page]").forEach(link => {
    link.addEventListener("click", event => {
        event.preventDefault();
        showToast(link.dataset.page + " page is coming next.");
    });
});


// ======================================
// INITIALIZATION
// ======================================

updateAnalytics("week");
