const appPages = {
    "index.html": "frame-dashboard",
    "livesesh.html": "frame-live",
    "music.html": "frame-music",
    "history.html": "frame-history",
    "analytics.html": "frame-analytics",
    "settings.html": "frame-settings"
};

const protectedPages = new Set([
    "history.html",
    "analytics.html",
    "settings.html"
]);

function isUserLoggedIn() {
    try {
        const user = JSON.parse(localStorage.getItem("artovisionUser"));
        return Boolean(user && user.nickname && user.user_id);
    } catch (error) {
        return false;
    }
}

function showPage(page) {
    const frameId = appPages[page];

    if (!frameId) return;

    if (protectedPages.has(page) && !isUserLoggedIn()) {
        sessionStorage.setItem("artovisionReturnTo", "app.html");
        sessionStorage.removeItem("artovisionActivePage");
        window.location.href = "login.html";
        return;
    }

    document.querySelectorAll(".app-frame").forEach(frame => {
        frame.classList.remove("active");
    });

    const targetFrame = document.getElementById(frameId);

    if (targetFrame) {
        targetFrame.classList.add("active");
        sessionStorage.setItem("artovisionActivePage", page);
        if (targetFrame.title) {
            document.title = `ARTOVISION — ${targetFrame.title}`;
        }
        try {
            const targetOrigin =
                window.location.origin === "null" ? "*" : window.location.origin;
            targetFrame.contentWindow?.postMessage(
                { type: "artovision:refresh", page },
                targetOrigin
            );
        } catch (error) {}
    }
}

window.addEventListener("message", event => {
    const isFileProtocol = window.location.origin === "null";
    if (!isFileProtocol && event.origin !== window.location.origin) return;

    const senderIsAppFrame = Object.values(appPages).some(id => {
        const frame = document.getElementById(id);
        return frame && frame.contentWindow === event.source;
    });

    if (!senderIsAppFrame) return;

    if (event.data?.type === "artovision:navigate") {
        showPage(event.data.page);
    }

    if (event.data?.type === "artovision:auth") {
        const target = event.data.href;
        if (target === "login.html" || target === "signup.html") {
            sessionStorage.setItem("artovisionReturnTo", "app.html");
            sessionStorage.removeItem("artovisionActivePage");
            window.location.href = target;
        }
    }

    if (event.data?.type === "artovision:reload") {
        sessionStorage.removeItem("artovisionActivePage");
        window.location.reload();
    }
});

// Restore last active page or default to Dashboard
const initialPage = sessionStorage.getItem("artovisionActivePage");
showPage(appPages[initialPage] ? initialPage : "index.html");
