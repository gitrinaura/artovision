// ======================================
// ARTOVISION - MUSIC DISCOVERY
// ======================================

// TRACK DATA

const recommendedTrack = {
    name: "Deep Focus",
    subtitle: "Ambient · Recommended",
    durationSeconds: 45 * 60,
    image: "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=600"
};

const tracks = [
    {
        name: "Soft Focus",
        category: "Focus",
        subtitle: "Instrumental · 45 min",
        durationSeconds: 45 * 60,
        image: "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=500"
    },
    {
        name: "Lo-fi Study",
        category: "Focus",
        subtitle: "Lo-fi · 60 min",
        durationSeconds: 60 * 60,
        image: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500"
    },
    {
        name: "Calm Waves",
        category: "Relax",
        subtitle: "Nature Sounds · 30 min",
        durationSeconds: 30 * 60,
        image: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=500"
    },
    {
        name: "Energy Boost",
        category: "Energize",
        subtitle: "Electronic · 40 min",
        durationSeconds: 40 * 60,
        image: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500"
    },
    {
        name: "Dreamy Space",
        category: "Ambient",
        subtitle: "Ambient · 50 min",
        durationSeconds: 50 * 60,
        image: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=500"
    },
    {
        name: "Morning Breeze",
        category: "Relax",
        subtitle: "Nature Sounds · 35 min",
        durationSeconds: 35 * 60,
        image: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=500"
    }
];


// ======================================
// ELEMENTS
// ======================================

const musicCards = Array.from(document.querySelectorAll(".music-card"));
const categoryButtons = document.querySelectorAll(".category-button");
const searchInput = document.getElementById("musicSearch");
const emptyMessage = document.getElementById("emptyMessage");
const favoritesList = document.getElementById("favoritesList");

const playRecommendationBtn = document.getElementById("playRecommendation");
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


// ======================================
// STATE
// ======================================

let activeCategory = "All";
let currentTrackIndex = -1;
let currentTrack = null;
let isPlaying = false;
let currentSeconds = 0;
let playbackTimer = null;
const favorites = new Set();


// ======================================
// TOAST NOTIFICATION
// ======================================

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
// HELPERS
// ======================================

function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = Math.floor(totalSeconds % 60);
    return `${mins}:${String(secs).padStart(2, "0")}`;
}

function updateProgressUI() {
    if (!currentTrack) {
        currentTimeEl.textContent = "0:00";
        totalTimeEl.textContent = "0:00";
        progressFill.style.width = "0%";
        return;
    }

    currentTimeEl.textContent = formatTime(currentSeconds);
    totalTimeEl.textContent = formatTime(currentTrack.durationSeconds);

    const percent = Math.min(
        (currentSeconds / currentTrack.durationSeconds) * 100,
        100
    );
    progressFill.style.width = percent + "%";
}

function updateCardStates() {
    musicCards.forEach((card, index) => {
        const playBtn = card.querySelector(".card-play");
        const isCurrent = index === currentTrackIndex;

        card.classList.toggle("playing", isCurrent && isPlaying);
        if (playBtn) {
            playBtn.textContent = isCurrent && isPlaying ? "Ⅱ" : "▶";
        }
    });
}


// ======================================
// PLAYER CONTROLS
// ======================================

function startPlaybackTimer() {
    clearInterval(playbackTimer);

    playbackTimer = setInterval(() => {
        if (!currentTrack || !isPlaying) return;

        currentSeconds++;

        if (currentSeconds >= currentTrack.durationSeconds) {
            playNextTrack();
            return;
        }

        updateProgressUI();
    }, 1000);
}

function stopPlaybackTimer() {
    clearInterval(playbackTimer);
    playbackTimer = null;
}

function loadTrack(track, index = -1, autoPlay = true) {
    currentTrack = track;
    currentTrackIndex = index;
    currentSeconds = 0;

    playerImage.src = track.image;
    playerTitle.textContent = track.name;
    playerSubtitle.textContent = track.subtitle;

    isPlaying = autoPlay;
    playButton.textContent = isPlaying ? "Ⅱ" : "▶";

    updateProgressUI();
    updateCardStates();

    if (isPlaying) {
        startPlaybackTimer();
        showToast(`Now playing: ${track.name}`);
    } else {
        stopPlaybackTimer();
    }
}

function togglePlayPause() {
    if (!currentTrack) {
        loadTrack(tracks[0], 0, true);
        return;
    }

    isPlaying = !isPlaying;
    playButton.textContent = isPlaying ? "Ⅱ" : "▶";
    updateCardStates();

    if (isPlaying) {
        startPlaybackTimer();
    } else {
        stopPlaybackTimer();
    }
}

function playPreviousTrack() {
    const prevIndex = currentTrackIndex <= 0
        ? tracks.length - 1
        : currentTrackIndex - 1;
    loadTrack(tracks[prevIndex], prevIndex, true);
}

function playNextTrack() {
    const nextIndex = currentTrackIndex < 0 || currentTrackIndex >= tracks.length - 1
        ? 0
        : currentTrackIndex + 1;
    loadTrack(tracks[nextIndex], nextIndex, true);
}

playRecommendationBtn.addEventListener("click", () => {
    loadTrack(recommendedTrack, -1, true);
});

playButton.addEventListener("click", togglePlayPause);
previousButton.addEventListener("click", playPreviousTrack);
nextButton.addEventListener("click", playNextTrack);

progressTrack.addEventListener("click", event => {
    if (!currentTrack) return;

    const rect = progressTrack.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    currentSeconds = Math.floor(ratio * currentTrack.durationSeconds);
    updateProgressUI();
});

volumeControl.addEventListener("input", () => {
    volumeControl.title = `Volume: ${volumeControl.value}%`;
});


// ======================================
// FILTER & SEARCH
// ======================================

function filterMusic() {
    const query = searchInput.value.trim().toLowerCase();
    let visibleCount = 0;

    musicCards.forEach(card => {
        const name = (card.dataset.name || "").toLowerCase();
        const category = card.dataset.category || "";
        const genre = (card.dataset.genre || "").toLowerCase();

        const matchesCategory =
            activeCategory === "All" || category === activeCategory;
        const matchesQuery =
            !query ||
            name.includes(query) ||
            category.toLowerCase().includes(query) ||
            genre.includes(query);

        const show = matchesCategory && matchesQuery;
        card.style.display = show ? "" : "none";

        if (show) visibleCount++;
    });

    emptyMessage.hidden = visibleCount > 0;
}

categoryButtons.forEach(button => {
    button.addEventListener("click", () => {
        categoryButtons.forEach(btn => btn.classList.remove("active"));
        button.classList.add("active");
        activeCategory = button.dataset.category;
        filterMusic();
    });
});

searchInput.addEventListener("input", filterMusic);


// ======================================
// FAVORITES & CARD INTERACTIONS
// ======================================

function renderFavorites() {
    favoritesList.innerHTML = "";

    if (favorites.size === 0) {
        favoritesList.innerHTML =
            '<p class="favorite-empty">You haven\'t saved any music yet. Tap ♡ to add your favorites!</p>';
        return;
    }

    favorites.forEach(index => {
        const track = tracks[index];
        if (!track) return;

        const item = document.createElement("div");
        item.className = "favorite-item";

        const title = document.createElement("span");
        title.textContent = `♫ ${track.name}`;
        title.addEventListener("click", () => {
            loadTrack(track, index, true);
        });

        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.textContent = "♥";
        removeBtn.setAttribute("aria-label", `Remove ${track.name} from favorites`);
        removeBtn.addEventListener("click", () => {
            toggleFavorite(index);
        });

        item.appendChild(title);
        item.appendChild(removeBtn);
        favoritesList.appendChild(item);
    });
}

function toggleFavorite(index) {
    const card = musicCards[index];
    const favBtn = card ? card.querySelector(".favorite-button") : null;
    const track = tracks[index];

    if (favorites.has(index)) {
        favorites.delete(index);
        if (favBtn) {
            favBtn.classList.remove("favorited");
            favBtn.textContent = "♡";
        }
        if (track) showToast(`Removed ${track.name} from favorites.`);
    } else {
        favorites.add(index);
        if (favBtn) {
            favBtn.classList.add("favorited");
            favBtn.textContent = "♥";
        }
        if (track) showToast(`Saved ${track.name} to favorites!`);
    }

    renderFavorites();
}

musicCards.forEach((card, index) => {
    const playBtn = card.querySelector(".card-play");
    const favBtn = card.querySelector(".favorite-button");

    card.addEventListener("click", () => {
        if (currentTrackIndex === index) {
            togglePlayPause();
        } else {
            loadTrack(tracks[index], index, true);
        }
    });

    if (playBtn) {
        playBtn.addEventListener("click", event => {
            event.stopPropagation();
            if (currentTrackIndex === index) {
                togglePlayPause();
            } else {
                loadTrack(tracks[index], index, true);
            }
        });
    }

    if (favBtn) {
        favBtn.addEventListener("click", event => {
            event.stopPropagation();
            toggleFavorite(index);
        });
    }
});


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

    const personalLinks = ["history.html", "analytics.html", "settings.html"];
    document.querySelectorAll(".nav-link").forEach(link => {
        const href = link.getAttribute("href");
        if (personalLinks.includes(href)) {
            link.classList.toggle("hidden", !isLoggedIn);
        }
    });

    try {
        const savedSettings = JSON.parse(localStorage.getItem("artovisionSettings"));
        if (savedSettings && savedSettings.darkMode) {
            document.body.classList.add("settings-dark-preview");
        }
    } catch (error) {}
}

syncUserSession();
