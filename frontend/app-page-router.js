(() => {

    // Router hanya aktif jika halaman berada
    // di dalam app.html (bukan embed drawer).
    if (window.parent === window) return;
    if (new URLSearchParams(window.location.search).has("embed")) return;

    const appPages = [
        "index.html",
        "livesesh.html",
        "music.html",
        "history.html",
        "analytics.html",
        "settings.html"
    ];

    const authPages = [
        "login.html",
        "signup.html"
    ];

    const targetOrigin =
        window.location.origin === "null" ? "*" : window.location.origin;

    function navigateAppPage(page) {
        if (!appPages.includes(page)) return false;

        const sidebar = document.getElementById("sidebar");
        if (sidebar) {
            sidebar.classList.remove("open");
        }

        window.parent.postMessage({
            type: "artovision:navigate",
            page: page
        }, targetOrigin);

        return true;
    }

    window.artovisionNavigate = navigateAppPage;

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

        const rawHref = link.getAttribute("href");
        if (!rawHref || rawHref === "#" || rawHref.startsWith("#")) return;

        const url = new URL(link.href, window.location.href);

        if (
            window.location.origin !== "null" &&
            url.origin !== window.location.origin
        ) return;

        const page = url.pathname.split("/").pop();

        if (authPages.includes(page)) {
            event.preventDefault();
            window.parent.postMessage({
                type: "artovision:auth",
                href: page
            }, targetOrigin);
            return;
        }

        if (!appPages.includes(page)) return;

        event.preventDefault();
        navigateAppPage(page);

    }, true);

    // Sinkronkan Dark Mode & Nickname saat berubah di tab/iframe lain (misal Settings)
    window.addEventListener("storage", event => {
        if (event.key === "artovisionSettings") {
            try {
                const settings = JSON.parse(event.newValue);
                document.body.classList.toggle(
                    "settings-dark-preview",
                    Boolean(settings && settings.darkMode)
                );
            } catch (error) {}
        }

        if (event.key === "artovisionUser") {
            try {
                const user = JSON.parse(event.newValue);
                if (user && user.nickname) {
                    const initial = user.nickname.charAt(0).toUpperCase();
                    const sidebarName = document.getElementById("sidebarName");
                    const sidebarAvatar = document.getElementById("sidebarAvatar");
                    const topAvatar = document.getElementById("topAvatar");
                    const welcomeTitle = document.getElementById("welcomeTitle");

                    if (sidebarName) sidebarName.textContent = user.nickname;
                    if (sidebarAvatar) sidebarAvatar.textContent = initial;
                    if (topAvatar) topAvatar.textContent = initial;
                    if (welcomeTitle) {
                        welcomeTitle.innerHTML =
                            `Welcome back, ${user.nickname} <span class="wave">✦</span>`;
                    }
                }
            } catch (error) {}
        }
    });

})();
