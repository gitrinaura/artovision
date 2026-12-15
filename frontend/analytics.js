// ======================================
// ARTOVISION - FOCUS ANALYTICS
// ======================================

const API_BASE_URL =
    window.location.port === "5500" || window.location.port === "5501"
        ? "http://127.0.0.1:8000"
        : window.location.origin;

// DUMMY DATA (Baseline)

const baseAnalyticsData = {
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

let analyticsData = cloneAnalyticsData(baseAnalyticsData);
let currentPeriod = "week";

function cloneAnalyticsData(source) {
    return JSON.parse(JSON.stringify(source));
}

function parseDurationTextToMinutes(text) {
    const hoursMatch = String(text || "").match(/(\d+)\s*h/i);
    const minsMatch = String(text || "").match(/(\d+)\s*m/i);
    const hours = hoursMatch ? Number(hoursMatch[1]) : 0;
    const mins = minsMatch ? Number(minsMatch[1]) : 0;
    return hours * 60 + mins;
}

function formatMinutesLabel(totalMinutes) {
    const rounded = Math.max(0, Math.round(totalMinutes));
    const hours = Math.floor(rounded / 60);
    const mins = rounded % 60;
    if (hours > 0) {
        return `${hours}h ${mins}m`;
    }
    return `${mins} min`;
}

function formatSessionDateLabel(isoString) {
    const date = isoString ? new Date(isoString) : new Date();
    const now = new Date();
    const timePart = date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit"
    });

    const isSameDay =
        date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth() &&
        date.getDate() === now.getDate();

    if (isSameDay) {
        return `Today · ${timePart}`;
    }

    const dayPart = date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric"
    });
    return `${dayPart} · ${timePart}`;
}

function buildMergedPeriodData(basePeriod, savedItems, maxRecentRows) {
    const merged = cloneAnalyticsData(basePeriod);
    if (!savedItems || savedItems.length === 0) {
        return merged;
    }

    const baseCount = Number(basePeriod.sessionsCompleted) || 1;
    const baseTotalMinutes = parseDurationTextToMinutes(basePeriod.studyTime);
    const baseAvgFocus = parseFloat(basePeriod.averageFocus) || 80;
    const baseLongestMinutes = parseDurationTextToMinutes(basePeriod.longestSession);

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
    const combinedAvgFocus = Math.round(
        (baseAvgFocus * baseCount + savedAvgFocus * savedItems.length) / totalCount
    );
    const maxSavedMinutes = Math.max(
        ...savedItems.map(item => Math.max(1, Number(item.duration_minutes) || 1))
    );

    merged.studyTime = formatMinutesLabel(baseTotalMinutes + addedMinutes);
    merged.averageFocus = `${combinedAvgFocus}%`;
    merged.sessionsCompleted = String(totalCount);
    merged.longestSession = formatMinutesLabel(
        Math.max(baseLongestMinutes, maxSavedMinutes)
    );

    // Blend breakdown percentages
    const savedFocused =
        savedItems.reduce((s, item) => s + (item.focused_pct ?? 100), 0) / savedItems.length;
    const savedDistracted =
        savedItems.reduce((s, item) => s + (item.distracted_pct ?? 0), 0) / savedItems.length;
    const [bFocus, bDistract] = basePeriod.breakdown;
    const nextFocus = Math.round((bFocus * baseCount + savedFocused * savedItems.length) / totalCount);
    const nextDistract = Math.round(
        (bDistract * baseCount + savedDistracted * savedItems.length) / totalCount
    );
    const nextLow = Math.max(0, 100 - nextFocus - nextDistract);
    merged.breakdown = [nextFocus, nextDistract, nextLow];

    // Add real sessions to weekday distribution and focus bars
    savedItems.forEach(item => {
        const dt = item.started_at ? new Date(item.started_at) : new Date();
        const weekdayIndex = (dt.getDay() + 6) % 7; // Mon=0 .. Sun=6
        const hours = Math.max(0.1, (Number(item.duration_minutes) || 1) / 60);
        merged.studyHours[weekdayIndex] = Number(
            (merged.studyHours[weekdayIndex] + hours).toFixed(1)
        );

        const focusTargetIdx =
            merged.focus.length === 7 ? weekdayIndex : merged.focus.length - 1;
        const itemFocus = Number.isFinite(item.focused_pct) ? item.focused_pct : 100;
        merged.focus[focusTargetIdx] = Math.round(
            (merged.focus[focusTargetIdx] + itemFocus) / 2
        );
    });

    const recentReal = savedItems.map(item => ({
        name: item.session_title || "Study Session",
        date: formatSessionDateLabel(item.started_at),
        duration: formatMinutesLabel(Math.max(1, Number(item.duration_minutes) || 1)),
        score: `${Number.isFinite(item.focused_pct) ? item.focused_pct : 100}%`,
        status: "Completed"
    }));

    merged.sessions = [...recentReal, ...basePeriod.sessions].slice(
        0,
        Math.max(maxRecentRows, recentReal.length + 2)
    );

    return merged;
}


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

    currentPeriod = period;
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

async function loadAnalyticsWithSavedSessions() {
    let currentUser = null;
    try {
        currentUser = JSON.parse(localStorage.getItem("artovisionUser"));
    } catch (error) {
        currentUser = null;
    }

    const isLoggedIn = Boolean(currentUser && currentUser.nickname);

    // Guest sessions are not saved; keep baseline data only.
    if (!isLoggedIn) {
        analyticsData = cloneAnalyticsData(baseAnalyticsData);
        updateAnalytics(currentPeriod);
        return;
    }

    try {
        const response = await fetch(
            `${API_BASE_URL}/api/sessions?user_id=${encodeURIComponent(currentUser.nickname)}`
        );

        if (!response.ok) {
            throw new Error("Unable to load saved sessions.");
        }

        const result = await response.json();
        const savedItems = result.items || [];

        const now = Date.now();
        const weekItems = savedItems.filter(item => {
            if (!item.started_at) return true;
            return now - new Date(item.started_at).getTime() <= 7 * 24 * 60 * 60 * 1000;
        });

        analyticsData = {
            week: buildMergedPeriodData(baseAnalyticsData.week, weekItems, 6),
            month: buildMergedPeriodData(baseAnalyticsData.month, savedItems, 6)
        };
    } catch (error) {
        analyticsData = cloneAnalyticsData(baseAnalyticsData);
    }

    updateAnalytics(currentPeriod);
}

updateAnalytics("week");
loadAnalyticsWithSavedSessions();

window.addEventListener("message", event => {
    if (event.data?.type === "artovision:refresh") {
        loadAnalyticsWithSavedSessions();
    }
});
