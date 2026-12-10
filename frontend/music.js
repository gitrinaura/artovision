
// ======================================
// ARTOVISION - MUSIC DISCOVERY
// 6 PLAYLISTS × 5 TRACKS = 30 SONGS
// REAL MP3 PLAYER + LIVE SESSION INTEGRATION
// ======================================

const musicHub = window.artovisionMusicHub;


// ======================================
// 1. PLAYLIST DATA
// ======================================

const playlists = musicHub.playlists;
const recommendedTrack = musicHub.recommendedTrack;


// ======================================
// 2. ELEMENTS
// ======================================

const musicCards = Array.from(
    document.querySelectorAll(".music-card")
);

const categoryButtons = document.querySelectorAll(
    ".category-button"
);

const searchInput = document.getElementById("musicSearch");
const emptyMessage = document.getElementById("emptyMessage");
const favoritesList = document.getElementById("favoritesList");

// Queue elements
const queueList = document.getElementById("queueList");
const clearQueueButton = document.getElementById("clearQueueButton");
const adaptiveQueueToggle = document.getElementById("adaptiveQueueToggle");

const playRecommendationBtn =
    document.getElementById("playRecommendation");

const playerImage = document.getElementById("playerImage");
const playerTitle = document.getElementById("playerTitle");
const playerSubtitle = document.getElementById("playerSubtitle");

const previousButton = document.getElementById("previousButton");
const playButton = document.getElementById("playButton");
const nextButton = document.getElementById("nextButton");

const currentTimeEl = document.getElementById("currentTime");
const totalTimeEl = document.getElementById("totalTime");

const progressTrack = document.getElementById("progressTrack");
const progressFill = document.getElementById("progressFill");

const volumeControl = document.getElementById("volumeControl");

const toast = document.getElementById("toast");


// Playlist modal elements

const playlistModal = document.getElementById("playlistModal");

const playlistModalTitle =
    document.getElementById("playlistModalTitle");

const playlistModalDescription =
    document.getElementById("playlistModalDescription");

const playlistTracksList =
    document.getElementById("playlistTracksList");

const closePlaylistModal =
    document.getElementById("closePlaylistModal");

const playlistModalBackdrop =
    document.getElementById("playlistModalBackdrop");


// ======================================
// 3. PLAYER STATE
// ======================================

let activeCategory = "All";

let currentPlaylistIndex = -1;
let currentSongIndex = -1;

let currentTrack = null;
let isPlaying = false;
let unsubscribeMusicHub = null;

const favorites = new Set();


// ======================================
// 4. TOAST NOTIFICATION
// ======================================

let toastTimer = null;

function showToast(message) {

    if (!toast) {
        console.log(message);
        return;
    }

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);

}


// ======================================
// 5. TIME FORMAT
// ======================================

function formatTime(totalSeconds) {

    const safeSeconds = Number.isFinite(totalSeconds)
        ? Math.max(0, totalSeconds)
        : 0;

    const minutes = Math.floor(safeSeconds / 60);
    const seconds = Math.floor(safeSeconds % 60);

    return `${minutes}:${String(seconds).padStart(2, "0")}`;

}


// ======================================
// 6. UPDATE PROGRESS BAR
// ======================================

function updateProgressUI(state) {

    if (!currentTimeEl || !totalTimeEl || !progressFill) {
        return;
    }

    if (!state || !state.track) {

        currentTimeEl.textContent = "0:00";
        totalTimeEl.textContent = "0:00";

        progressFill.style.width = "0%";

        return;
    }

    const duration = Number.isFinite(state.duration)
        ? state.duration
        : 0;

    const current = state.currentTime || 0;

    currentTimeEl.textContent = formatTime(current);
    totalTimeEl.textContent = formatTime(duration);

    const percent = duration > 0
        ? Math.min(100, (current / duration) * 100)
        : 0;

    progressFill.style.width = `${percent}%`;

}


// ======================================
// 7. UPDATE PLAYER STATES
// ======================================

function updateCardStates() {

    musicCards.forEach((card, index) => {

        const playBtn = card.querySelector(".card-play");

        const isCurrent = index === currentPlaylistIndex;

        card.classList.toggle(
            "playing",
            isCurrent && isPlaying
        );

        if (playBtn) {

            playBtn.textContent =
                isCurrent && isPlaying ? "Ⅱ" : "▶";

        }

    });

    updatePlaylistTrackStates();

}


// ======================================
// MUSIC QUEUE
// ======================================

let lastQueueRenderKey = "";

function renderQueue(state) {

    if (!queueList || !state) return;

    const manualQueue = state.queue || [];
    const adaptiveTrack = state.adaptiveTrack;

    // Sync adaptive toggle
    if (adaptiveQueueToggle) {
        adaptiveQueueToggle.checked = Boolean(state.adaptiveEnabled);
    }

    const queueRenderKey = JSON.stringify({
        manual: manualQueue.map(item => item.queueId),
        adaptive: state.adaptiveEnabled && adaptiveTrack
            ? adaptiveTrack.queueId
            : null,
        adaptiveEnabled: Boolean(state.adaptiveEnabled)
    });

    if (queueRenderKey === lastQueueRenderKey) {
        return;
    }

    lastQueueRenderKey = queueRenderKey;
    queueList.innerHTML = "";

    // Empty queue
    if (manualQueue.length === 0 && (!adaptiveTrack || !state.adaptiveEnabled)) {

        queueList.innerHTML = `
            <div class="queue-empty">
                <span>♫</span>
                <strong>Your queue is empty</strong>
                <p>Add some music to decide what plays next.</p>
            </div>
        `;

    }

    // Manual queue items
    manualQueue.forEach((item, index) => {

        const track = item.track;

        const row = document.createElement("div");
        row.className = "queue-item";

        const image = document.createElement("img");
        image.className = "queue-item-image";
        image.src = track.image;
        image.alt = `${track.name} artwork`;

        const info = document.createElement("div");
        info.className = "queue-item-info";

        const title = document.createElement("strong");
        title.textContent = track.name;

        const subtitle = document.createElement("span");
        subtitle.textContent = track.playlistName;

        const badge = document.createElement("span");
        badge.className = "queue-item-badge";
        badge.textContent = `Queue #${index + 1}`;

        info.append(title, subtitle, badge);

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "queue-remove-button";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", `Remove ${track.name}`);

        removeButton.addEventListener("click", () => {
            musicHub.removeFromQueue(item.queueId);
            showToast(`Removed ${track.name} from queue.`);
        });

        row.append(image, info, removeButton);
        queueList.appendChild(row);

    });

    // Adaptive recommendation
    if (adaptiveTrack && state.adaptiveEnabled) {

        const track = adaptiveTrack.track;

        const row = document.createElement("div");
        row.className = "queue-item";

        const image = document.createElement("img");
        image.className = "queue-item-image";
        image.src = track.image;
        image.alt = `${track.name} artwork`;

        const info = document.createElement("div");
        info.className = "queue-item-info";

        const title = document.createElement("strong");
        title.textContent = track.name;

        const subtitle = document.createElement("span");
        subtitle.textContent = track.playlistName;

        const badge = document.createElement("span");
        badge.className = "queue-item-badge";
        badge.textContent = "ARTOVISION Pick";

        info.append(title, subtitle, badge);

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "queue-remove-button";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", `Remove ${track.name}`);

        removeButton.addEventListener("click", () => {
            musicHub.removeFromQueue(adaptiveTrack.queueId);
            showToast("Adaptive recommendation removed.");
        });

        row.append(image, info, removeButton);
        queueList.appendChild(row);

    }

}



// ======================================
// 8. SYNC FROM SHARED MUSIC HUB
// ======================================

function syncFromMusicHub(state, eventType) {

    if (!state) return;

    currentTrack = state.track;
    currentPlaylistIndex = state.playlistIndex;
    currentSongIndex = state.songIndex;
    isPlaying = Boolean(state.isPlaying);

    if (state.track) {

        playerImage.src = state.track.image;
        playerImage.alt = `${state.track.playlistName} artwork`;
        playerTitle.textContent = state.track.name;
        playerSubtitle.textContent =
            `${state.track.playlistName} · ${state.track.subtitle}`;

    } else {

        playerTitle.textContent = "Select a playlist";
        playerSubtitle.textContent = "Music Discovery";

    }

    playButton.textContent = isPlaying ? "Ⅱ" : "▶";

    if (volumeControl && document.activeElement !== volumeControl) {
        const volPercent = Math.round((state.volume ?? 0.7) * 100);
        volumeControl.value = String(volPercent);
        volumeControl.title = `Volume: ${volPercent}%`;
    }

    // Sync favorites
    const nextFavs = new Set(state.favorites || []);
    const favChanged =
        eventType === "init" ||
        eventType === "favorites" ||
        nextFavs.size !== favorites.size ||
        [...nextFavs].some(i => !favorites.has(i));

    if (favChanged) {
        favorites.clear();
        nextFavs.forEach(i => favorites.add(i));

        musicCards.forEach((card, index) => {
            const favoriteButton = card.querySelector(".favorite-button");
            const isFav = favorites.has(index);
            if (favoriteButton) {
                favoriteButton.classList.toggle("favorited", isFav);
                favoriteButton.textContent = isFav ? "♥" : "♡";
            }
        });

        renderFavorites();
    }

    updateProgressUI(state);
    updateCardStates();
    renderQueue(state);

    if (eventType === "error" && state.errorMessage) {
        showToast(state.errorMessage);
    }

}


// ======================================
// 9. PLAYLIST MODAL
// ======================================

function openPlaylistModal(playlistIndex) {

    const playlist = playlists[playlistIndex];

    if (
        !playlist ||
        !playlistModal ||
        !playlistTracksList
    ) {
        return;
    }

    playlistModalTitle.textContent = playlist.name;

    playlistModalDescription.textContent =
        `Choose one of ${playlist.tracks.length} tracks to play.`;

    playlistTracksList.innerHTML = "";


    playlist.tracks.forEach((track, songIndex) => {

        const row = document.createElement("div");

        row.className = "playlist-track-row";

        row.dataset.playlistIndex = String(playlistIndex);

        row.dataset.songIndex = String(songIndex);


        const isCurrent =
            currentPlaylistIndex === playlistIndex &&
            currentSongIndex === songIndex;

        if (isCurrent) {
            row.classList.add("is-current");
        }


        // Track number

        const number = document.createElement("div");

        number.className = "playlist-track-number";

        number.textContent =
            String(songIndex + 1).padStart(2, "0");


        // Track information

        const info = document.createElement("div");

        info.className = "playlist-track-info";

        const title = document.createElement("strong");

        title.textContent = track.name;

        const subtitle = document.createElement("span");

        subtitle.textContent = track.subtitle;

        info.appendChild(title);

        info.appendChild(subtitle);


        // Play button

        const button = document.createElement("button");

        button.type = "button";

        button.className = "playlist-track-play";

        button.textContent =
            isCurrent && isPlaying ? "Playing" : "▶ Play";


        button.addEventListener("click", () => {

            musicHub.loadTrack(
                track,
                playlistIndex,
                songIndex,
                true
            );

            showToast(`Now playing: ${track.name}`);

            closePlaylistSelector();

        });

        // Add to Queue button

        const queueButton = document.createElement("button");

        queueButton.type = "button";
        queueButton.className = "queue-add-button";
        queueButton.textContent = "+ Queue";

        queueButton.addEventListener("click", event => {

            event.stopPropagation();

            const added = musicHub.addToQueue(track);

            if (added) {
                showToast(`Added ${track.name} to queue!`);
            } else {
                showToast("Unable to add this track.");
            }

        });


        row.appendChild(number);

        row.appendChild(info);

        row.appendChild(button);

        row.appendChild(queueButton);

        playlistTracksList.appendChild(row);

    });


    playlistModal.hidden = false;

    document.body.style.overflow = "hidden";

}


// ======================================
// 10. CLOSE PLAYLIST MODAL
// ======================================

function closePlaylistSelector() {

    if (!playlistModal) return;

    playlistModal.hidden = true;

    document.body.style.overflow = "";

}


if (closePlaylistModal) {

    closePlaylistModal.addEventListener(
        "click",
        closePlaylistSelector
    );

}


if (playlistModalBackdrop) {

    playlistModalBackdrop.addEventListener(
        "click",
        closePlaylistSelector
    );

}


document.addEventListener("keydown", event => {

    if (
        event.key === "Escape" &&
        playlistModal &&
        !playlistModal.hidden
    ) {

        closePlaylistSelector();

    }

});


// ======================================
// 11. UPDATE TRACK INDICATORS
// ======================================

function updatePlaylistTrackStates() {

    if (
        !playlistModal ||
        playlistModal.hidden ||
        !playlistTracksList
    ) {
        return;
    }

    const rows = playlistTracksList.querySelectorAll(
        ".playlist-track-row"
    );

    rows.forEach(row => {

        const playlistIndex =
            Number(row.dataset.playlistIndex);

        const songIndex =
            Number(row.dataset.songIndex);

        const isCurrent =
            playlistIndex === currentPlaylistIndex &&
            songIndex === currentSongIndex;

        row.classList.toggle("is-current", isCurrent);

        const button = row.querySelector(
            ".playlist-track-play"
        );

        if (button) {

            button.textContent =
                isCurrent && isPlaying ? "Playing" : "▶ Play";

        }

    });

}


// ======================================
// 12. PLAYER CONTROLS
// ======================================

playRecommendationBtn.addEventListener("click", () => {

    // Deep Focus uses Soft Focus track 01.

    musicHub.loadTrack(
        recommendedTrack,
        0,
        0,
        true
    );

    showToast(`Now playing: ${recommendedTrack.name}`);

});


playButton.addEventListener("click", () => {

    musicHub.togglePlayPause();

});


previousButton.addEventListener("click", () => {

    musicHub.previousTrack(true);

});


nextButton.addEventListener("click", () => {

    musicHub.nextTrack(true);

});

// ======================================
// QUEUE CONTROLS
// ======================================

// Clear Queue

if (clearQueueButton) {

    clearQueueButton.addEventListener("click", () => {

        musicHub.clearQueue();

        showToast("Queue cleared!");

    });

}


// Adaptive Queue Toggle

if (adaptiveQueueToggle) {

    adaptiveQueueToggle.addEventListener("change", () => {

        const enabled = adaptiveQueueToggle.checked;

        musicHub.setAdaptiveEnabled(enabled);

        showToast(
            enabled
                ? "Adaptive Queue enabled."
                : "Adaptive Queue disabled."
        );

    });

}

// ======================================
// 13. PROGRESS BAR
// ======================================

progressTrack.addEventListener("click", event => {

    const state = musicHub.getState();

    if (
        !Number.isFinite(state.duration) ||
        state.duration <= 0
    ) {
        return;
    }

    const rect = progressTrack.getBoundingClientRect();

    if (rect.width <= 0) return;

    const ratio = Math.max(
        0,
        Math.min(
            1,
            (event.clientX - rect.left) / rect.width
        )
    );

    musicHub.seekRatio(ratio);

});


// ======================================
// 14. VOLUME
// ======================================

volumeControl.addEventListener("input", () => {

    const vol = Math.max(
        0,
        Math.min(
            1,
            Number(volumeControl.value) / 100
        )
    );

    musicHub.setVolume(vol);

    volumeControl.title =
        `Volume: ${volumeControl.value}%`;

});


// ======================================
// 15. FILTER AND SEARCH
// ======================================

function filterMusic() {

    const query = searchInput.value.trim().toLowerCase();

    let visibleCount = 0;


    musicCards.forEach((card, index) => {

        const playlist = playlists[index];

        if (!playlist) return;

        const name = playlist.name.toLowerCase();

        const category = playlist.category.toLowerCase();

        const genre = playlist.genre.toLowerCase();


        const matchesCategory =
            activeCategory === "All" ||
            playlist.category === activeCategory;


        const matchesQuery =
            !query ||
            name.includes(query) ||
            category.includes(query) ||
            genre.includes(query) ||
            playlist.tracks.some(track =>
                track.name.toLowerCase().includes(query)
            );


        const show =
            matchesCategory && matchesQuery;

        card.style.display = show ? "" : "none";

        if (show) {
            visibleCount++;
        }

    });


    emptyMessage.hidden = visibleCount > 0;

}


categoryButtons.forEach(button => {

    button.addEventListener("click", () => {

        categoryButtons.forEach(btn => {
            btn.classList.remove("active");
        });

        button.classList.add("active");

        activeCategory =
            button.dataset.category || "All";

        filterMusic();

    });

});


searchInput.addEventListener("input", filterMusic);


// ======================================
// 16. FAVORITES
// ======================================

function renderFavorites() {

    favoritesList.innerHTML = "";


    if (favorites.size === 0) {

        favoritesList.innerHTML =
            '<p class="favorite-empty">You haven\'t saved any music yet. Tap ♡ to add your favorites!</p>';

        return;

    }


    favorites.forEach(index => {

        const playlist = playlists[index];

        if (!playlist) return;

        const item = document.createElement("div");

        item.className = "favorite-item";


        const title = document.createElement("span");

        title.textContent = `♫ ${playlist.name}`;

        title.addEventListener("click", () => {

            openPlaylistModal(index);

        });


        const removeButton = document.createElement("button");

        removeButton.type = "button";

        removeButton.textContent = "♥";

        removeButton.setAttribute(
            "aria-label",
            `Remove ${playlist.name} from favorites`
        );

        removeButton.addEventListener("click", () => {

            toggleFavorite(index);

        });


        item.appendChild(title);

        item.appendChild(removeButton);

        favoritesList.appendChild(item);

    });

}


function toggleFavorite(index) {

    const playlist = playlists[index];

    if (!playlist) return;

    const added = musicHub.toggleFavorite(index);

    if (added) {
        showToast(`Saved ${playlist.name} to favorites!`);
    } else {
        showToast(`Removed ${playlist.name} from favorites.`);
    }

}


// ======================================
// 17. PLAYLIST CARD INTERACTIONS
// ======================================

musicCards.forEach((card, index) => {

    const playlist = playlists[index];

    if (!playlist) return;


    const playBtn = card.querySelector(".card-play");

    const favoriteButton =
        card.querySelector(".favorite-button");


    // Click card to show five available songs.

    card.addEventListener("click", () => {

        openPlaylistModal(index);

    });


    // Click play button to open playlist selector.

    if (playBtn) {

        playBtn.addEventListener("click", event => {

            event.stopPropagation();

            openPlaylistModal(index);

        });

    }


    // Favorite playlist.

    if (favoriteButton) {

        favoriteButton.addEventListener("click", event => {

            event.stopPropagation();

            toggleFavorite(index);

        });

    }

});


// ======================================
// 18. USER SESSION & THEME SYNC
// ======================================

function syncUserSession() {

    let currentUser = null;

    try {

        currentUser = JSON.parse(
            localStorage.getItem("artovisionUser")
        );

    } catch (error) {

        currentUser = null;

    }


    const isLoggedIn = Boolean(
        currentUser && currentUser.nickname
    );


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


    if (isLoggedIn) {

        const nickname = currentUser.nickname;

        const initial =
            nickname.charAt(0).toUpperCase();

        if (sidebarName) {
            sidebarName.textContent = nickname;
        }

        if (sidebarStatus) {
            sidebarStatus.textContent = "Personal Account";
        }

        if (sidebarAvatar) {
            sidebarAvatar.textContent = initial;
        }

        if (topAvatar) {
            topAvatar.textContent = initial;
        }

        if (signInButton) {
            signInButton.classList.add("hidden");
        }

        if (notificationButton) {
            notificationButton.classList.remove("hidden");
        }

    } else {

        if (sidebarName) {
            sidebarName.textContent = "Guest";
        }

        if (sidebarStatus) {
            sidebarStatus.textContent = "Guest Mode";
        }

        if (sidebarAvatar) {
            sidebarAvatar.textContent = "G";
        }

        if (topAvatar) {
            topAvatar.textContent = "G";
        }

        if (signInButton) {
            signInButton.classList.remove("hidden");
        }

        if (notificationButton) {
            notificationButton.classList.add("hidden");
        }

    }


    const personalLinks = [
        "history.html",
        "analytics.html",
        "settings.html"
    ];


    document.querySelectorAll(".nav-link").forEach(link => {

        const href = link.getAttribute("href");

        if (personalLinks.includes(href)) {

            link.classList.toggle(
                "hidden",
                !isLoggedIn
            );

        }

    });


    try {

        const savedSettings = JSON.parse(
            localStorage.getItem("artovisionSettings")
        );

        if (savedSettings && savedSettings.darkMode) {

            document.body.classList.add(
                "settings-dark-preview"
            );

        }

    } catch (error) {

        // Ignore invalid settings.

    }

}


// ======================================
// 19. MOBILE SIDEBAR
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


// ======================================
// 20. OTHER NAVIGATION
// ======================================

document.querySelectorAll("[data-page]").forEach(link => {

    link.addEventListener("click", event => {

        event.preventDefault();

        showToast(
            link.dataset.page + " page is coming next."
        );

    });

});


// ======================================
// 21. INITIALIZATION
// ======================================

function initializeMusicPage() {

    syncUserSession();

    if (musicHub) {
        unsubscribeMusicHub = musicHub.subscribe(syncFromMusicHub);
    }

    filterMusic();

}

initializeMusicPage();


// ======================================
// 22. CLEANUP
// ======================================

window.addEventListener("beforeunload", () => {

    if (typeof unsubscribeMusicHub === "function") {
        unsubscribeMusicHub();
    }

});
