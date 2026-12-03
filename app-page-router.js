
(() => {

    // Router hanya aktif jika halaman berada
    // di dalam app.html.
    if (window.parent === window) return;

    const appPages = [
        "index.html",
        "livesesh.html",
        "music.html",
        "history.html",
        "analytics.html",
        "settings.html"
    ];

    document.addEventListener("click", event => {

        const link = event.target.closest("a[href]");

        if (!link) return;

        if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
        ) return;

        if (link.target && link.target !== "_self") return;

        const url = new URL(link.href, window.location.href);

        if (url.origin !== window.location.origin) return;

        const page = url.pathname.split("/").pop();

        if (!appPages.includes(page)) return;

        event.preventDefault();

        window.parent.postMessage({
            type: "artovision:navigate",
            page: page
        }, window.location.origin);

    }, true);

})();
