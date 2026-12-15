
/* ======================================
   ARTOVISION - SESSION HISTORY
====================================== */


/* ======================================
   SAMPLE SESSION DATA
====================================== */

const API_BASE_URL =
    window.location.port === "5500" || window.location.port === "5501"
        ? "http://127.0.0.1:8000"
        : window.location.origin;

const sampleSessions = [

    {
        id: 1,
        title: "Deep Work Session",
        date: "2026-12-02",
        time: "09:00 AM",
        duration: 65,
        focus: 88,
        status: "Focused",
        focused: 88,
        distracted: 8,
        drowsy: 4,
        description: "A steady study session with consistent visual attention. Only a few short attention breaks were detected."
    },

    {
        id: 2,
        title: "Morning Study",
        date: "2026-12-01",
        time: "08:30 AM",
        duration: 45,
        focus: 76,
        status: "Mixed",
        focused: 76,
        distracted: 18,
        drowsy: 6,
        description: "Attention was mostly stable, with a few periods of looking away from the screen."
    },

    {
        id: 3,
        title: "Biomaterials Review",
        date: "2026-11-30",
        time: "02:15 PM",
        duration: 80,
        focus: 91,
        status: "Focused",
        focused: 91,
        distracted: 6,
        drowsy: 3,
        description: "Your longest session in this sample. Visual attention remained relatively consistent."
    },

    {
        id: 4,
        title: "Evening Reading",
        date: "2026-11-29",
        time: "07:00 PM",
        duration: 35,
        focus: 62,
        status: "Distracted",
        focused: 62,
        distracted: 29,
        drowsy: 9,
        description: "Several attention shifts were detected. Consider taking a short break before your next session."
    },

    {
        id: 5,
        title: "Signal Processing",
        date: "2026-11-28",
        time: "10:00 AM",
        duration: 55,
        focus: 79,
        status: "Mixed",
        focused: 79,
        distracted: 15,
        drowsy: 6,
        description: "A generally productive session with some variation in visual attention."
    },

    {
        id: 6,
        title: "Assignment Session",
        date: "2026-11-27",
        time: "01:30 PM",
        duration: 45,
        focus: 72,
        status: "Mixed",
        focused: 72,
        distracted: 20,
        drowsy: 8,
        description: "Attention varied throughout the session. A short pause may help reset your focus."
    }

];

let sessions = [...sampleSessions];


/* ======================================
   ELEMENTS
====================================== */

const historyTableBody = document.getElementById("historyTableBody");

const historySearch = document.getElementById("historySearch");
const dateFilter = document.getElementById("dateFilter");
const statusFilter = document.getElementById("statusFilter");

const historyEmpty = document.getElementById("historyEmpty");
const resultCount = document.getElementById("resultCount");

const historyModal = document.getElementById("historyModal");
const closeModalButton = document.getElementById("closeModal");

const exportButton = document.getElementById("exportButton");


/* ======================================
   HELPER FUNCTIONS
====================================== */

function formatDuration(minutes) {

    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (hours > 0) {
        return `${hours}h ${remainingMinutes}m`;
    }

    return `${minutes} min`;
}


function formatDate(dateString) {

    const date = new Date(dateString + "T00:00:00");

    return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
    });

}


/* ======================================
   SUMMARY CARDS
====================================== */

function updateSummary() {

    const totalSessions = sessions.length;

    const totalMinutes = sessions.reduce(
        (total, session) => total + session.duration,
        0
    );

    const averageFocus = Math.round(
        sessions.reduce(
            (total, session) => total + session.focus,
            0
        ) / totalSessions
    );

    const longestSession = Math.max(
        ...sessions.map(session => session.duration)
    );

    const totalHours = Math.floor(totalMinutes / 60);
    const remainingMinutes = totalMinutes % 60;

    document.getElementById("totalSessions").textContent =
        totalSessions;

    document.getElementById("totalStudyTime").textContent =
        `${totalHours}h ${remainingMinutes}m`;

    document.getElementById("averageFocus").textContent =
        `${averageFocus}%`;

    document.getElementById("longestSession").textContent =
        formatDuration(longestSession);

}


/* ======================================
   RENDER SESSION TABLE
====================================== */

function renderHistory() {

    const query = historySearch.value.trim().toLowerCase();

    const selectedDate = dateFilter.value;
    const selectedStatus = statusFilter.value;

    // Use current date for filtering
    const today = new Date();

    const filteredSessions = sessions.filter(session => {

        const matchesSearch =
            session.title.toLowerCase().includes(query) ||
            session.status.toLowerCase().includes(query) ||
            session.date.includes(query);

        const sessionDate = new Date(session.date + "T00:00:00");

        const daysDifference =
            (today - sessionDate) / (1000 * 60 * 60 * 24);

        const matchesDate =
            selectedDate === "all" ||
            daysDifference <= Number(selectedDate);

        const matchesStatus =
            selectedStatus === "all" ||
            session.status === selectedStatus;

        return matchesSearch && matchesDate && matchesStatus;

    });


    historyTableBody.innerHTML = "";


    filteredSessions.forEach(session => {

        const row = document.createElement("tr");

        row.innerHTML = `

            <td>
                <div class="session-name">
                    <span class="session-symbol">◷</span>
                    ${session.title}
                </div>
            </td>

            <td>
                <div class="session-date">
                    <strong>${formatDate(session.date)}</strong>
                    <span>${session.time}</span>
                </div>
            </td>

            <td>
                ${formatDuration(session.duration)}
            </td>

            <td>
                <span class="focus-score">
                    ${session.focus}%
                </span>
            </td>

            <td>
                <span class="status-badge ${session.status.toLowerCase()}">
                    ${session.status}
                </span>
            </td>

            <td>
                <button
                    class="view-detail-button"
                    data-session-id="${session.id}">
                    View details ↗
                </button>
            </td>

        `;

        historyTableBody.appendChild(row);

    });


    historyEmpty.hidden = filteredSessions.length > 0;

    resultCount.textContent =
        `Showing ${filteredSessions.length} session${filteredSessions.length === 1 ? "" : "s"}`;

}


/* ======================================
   SESSION DETAIL MODAL
====================================== */

function showSessionDetails(sessionId) {

    const session = sessions.find(
        item => String(item.id) === String(sessionId)
    );

    if (!session) return;


    document.getElementById("detailTitle").textContent =
        session.title;

    document.getElementById("detailDate").textContent =
        `${formatDate(session.date)} · ${session.time}`;

    document.getElementById("detailDuration").textContent =
        formatDuration(session.duration);

    document.getElementById("detailFocus").textContent =
        `${session.focus}%`;

    document.getElementById("detailStatus").textContent =
        session.status;

    document.getElementById("detailDescription").textContent =
        session.description;


    // Attention breakdown

    const attentionData = [
        {
            id: "focused",
            value: session.focused
        },
        {
            id: "distracted",
            value: session.distracted
        },
        {
            id: "drowsy",
            value: session.drowsy
        }
    ];


    attentionData.forEach(item => {

        document.getElementById(`${item.id}Bar`).style.width =
            `${item.value}%`;

        document.getElementById(`${item.id}Value`).textContent =
            `${item.value}%`;

    });


    historyModal.hidden = false;

}


historyTableBody.addEventListener("click", event => {

    const button = event.target.closest("[data-session-id]");

    if (!button) return;

    showSessionDetails(button.dataset.sessionId);

});


/* ======================================
   CLOSE MODAL
====================================== */

closeModalButton.addEventListener("click", () => {

    historyModal.hidden = true;

});


historyModal.addEventListener("click", event => {

    if (event.target === historyModal) {
        historyModal.hidden = true;
    }

});


document.addEventListener("keydown", event => {

    if (event.key === "Escape") {
        historyModal.hidden = true;
    }

});


/* ======================================
   SEARCH & FILTER EVENTS
====================================== */

historySearch.addEventListener("input", renderHistory);

dateFilter.addEventListener("change", renderHistory);

statusFilter.addEventListener("change", renderHistory);


/* ======================================
   EXPORT CSV
====================================== */

exportButton.addEventListener("click", () => {

    const headers = [
        "Session",
        "Date",
        "Time",
        "Duration (minutes)",
        "Focus Score",
        "Main Status"
    ];

    const rows = sessions.map(session => [

        session.title,
        session.date,
        session.time,
        session.duration,
        session.focus,
        session.status

    ]);

    const csvContent = [headers, ...rows]
        .map(row =>
            row.map(value =>
                `"${String(value).replace(/"/g, '""')}"`
            ).join(",")
        )
        .join("\n");


    const blob = new Blob(
        [csvContent],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "artovision-session-history.csv";

    link.click();

    URL.revokeObjectURL(url);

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
   SETTINGS PLACEHOLDER
====================================== */

document.querySelectorAll("[data-page]").forEach(link => {

    link.addEventListener("click", event => {

        event.preventDefault();

        showHistoryToast(
            link.dataset.page + " page is coming next."
        );

    });

});


/* ======================================
   TOAST
====================================== */

let historyToastTimer;

function showHistoryToast(message) {

    const toast = document.getElementById("historyToast");

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(historyToastTimer);

    historyToastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);

}


/* ======================================
   USER SESSION & THEME SYNC
====================================== */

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


function mapBackendSessionToHistory(item) {

    const startedAt = item.started_at ? new Date(item.started_at) : new Date();
    const year = startedAt.getFullYear();
    const month = String(startedAt.getMonth() + 1).padStart(2, "0");
    const day = String(startedAt.getDate()).padStart(2, "0");

    const focus = Number.isFinite(item.focused_pct) ? item.focused_pct : 100;
    const distracted = Number.isFinite(item.distracted_pct) ? item.distracted_pct : 0;
    const drowsy = Number.isFinite(item.drowsy_pct) ? item.drowsy_pct : 0;

    let status = "Focused";
    let description = "A live study session recorded with consistent visual attention.";

    if (focus < 65) {
        status = "Distracted";
        description = "Multiple visual attention shifts were detected during this live session.";
    } else if (focus < 80) {
        status = "Mixed";
        description = "Visual attention stayed mostly steady with some brief periods of distraction.";
    }

    return {
        id: `db-${item.id}`,
        title: item.session_title || "Study Session",
        date: `${year}-${month}-${day}`,
        time: startedAt.toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit"
        }),
        duration: Math.max(1, Number(item.duration_minutes) || 1),
        focus,
        status,
        focused: focus,
        distracted,
        drowsy,
        description
    };
}

async function loadHistoryWithSavedSessions() {

    let currentUser = null;
    try {
        currentUser = JSON.parse(localStorage.getItem("artovisionUser"));
    } catch (error) {
        currentUser = null;
    }

    const isLoggedIn = Boolean(currentUser && currentUser.nickname);

    // Guest sessions are temporary and never saved or loaded from backend.
    if (!isLoggedIn) {
        sessions = [...sampleSessions];
        updateSummary();
        renderHistory();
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
        const savedSessions = (result.items || []).map(mapBackendSessionToHistory);

        sessions = [...savedSessions, ...sampleSessions];
    } catch (error) {
        sessions = [...sampleSessions];
    }

    updateSummary();
    renderHistory();
}


/* ======================================
   INITIALIZE
====================================== */

syncUserSession();
updateSummary();
renderHistory();
loadHistoryWithSavedSessions();

window.addEventListener("message", event => {
    if (event.data?.type === "artovision:refresh") {
        loadHistoryWithSavedSessions();
    }
});
