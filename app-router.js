
const appPages = {
    "index.html": "frame-dashboard",
    "livesesh.html": "frame-live",
    "music.html": "frame-music",
    "history.html": "frame-history",
    "analytics.html": "frame-analytics",
    "settings.html": "frame-settings"
};

function showPage(page) {
    const frameId = appPages[page];

    if (!frameId) return;

    document.querySelectorAll(".app-frame").forEach(frame => {
        frame.classList.remove("active");
    });

    const targetFrame = document.getElementById(frameId);

    if (targetFrame) {
        targetFrame.classList.add("active");
    }
}

window.addEventListener("message", event => {
    if (event.origin !== window.location.origin) return;

    const senderIsAppFrame = Object.values(appPages).some(id => {
        const frame = document.getElementById(id);
        return frame && frame.contentWindow === event.source;
    });

    if (!senderIsAppFrame) return;

    if (event.data?.type === "artovision:navigate") {
        showPage(event.data.page);
    }
});
