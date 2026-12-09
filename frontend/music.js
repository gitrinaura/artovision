
// ======================================
// ARTOVISION - MUSIC DISCOVERY
// Functional MP3 Player + Live Session Integration
// ======================================


// ======================================
// TRACK DATA
// ======================================

const recommendedTrack = {
    name: "Deep Focus",
    subtitle: "Ambient · Recommended",
    durationSeconds: 45 * 60,
    audio: "audio/deep-focus.mp3",
    image: "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=600"
};

const tracks = [
    {
        name: "Soft Focus",
        category: "Focus",
        subtitle: "Instrumental · 45 min",
        durationSeconds: 45 * 60,
        audio: "audio/soft-focus.mp3",
        image: "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=500"
    },
    {
        name: "Lo-fi Study",
        category: "Focus",
        subtitle: "Lo-fi · 60 min",
        durationSeconds: 60 * 60,
        audio: "audio/lofi-study.mp3",
        image: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500"
    },
    {
        name: "Calm Waves",
        category: "Relax",
        subtitle: "Nature Sounds · 30 min",
        durationSeconds: 30 * 60,
        audio: "audio/calm-waves.mp3",
        image: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=500"
    },
    {
        name: "Energy Boost",
        category: "Energize",
        subtitle: "Electronic · 40 min",
        durationSeconds: 40 * 60,
        audio: "audio/energy-boost.mp3",
        image: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500"
    },
    {
        name: "Dreamy Space",
        category: "Ambient",
        subtitle: "Ambient · 50 min",
        durationSeconds: 50 * 60,
        audio: "audio/dreamy-space.mp3",
        image: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=500"
    },
    {
        name: "Morning Breeze",
        category: "Relax",
        subtitle: "Nature Sounds · 35 min",
        durationSeconds: 35 * 60,
        audio: "audio/morning-breeze.mp3",
        image: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=500"
    }
];


// ======================================
// ELEMENTS
// ======================================

const musicCards = Array.from(
    document.querySelectorAll(".music-card")
);

const categoryButtons = document.querySelectorAll(".category-button");

const searchInput = document.getElementById("musicSearch");
const emptyMessage = document.getElementById("emptyMessage");
const favoritesList = document.getElementById("favoritesList");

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


// ======================================
// STATE
// ======================================

let activeCategory = "All";
let currentTrackIndex = -1;
let currentTrack = null;
let isPlaying = false;

const favorites = new Set();

// Create the actual audio player
const audioPlayer = new Audio();

audioPlayer.preload = "metadata";

audioPlayer.volume = volumeControl
    ? Math.min(
        1,
        Math.max(0, Number(volumeControl.value) / 100)
    )
    : 0.7;


// ======================================
// TOAST NOTIFICATION
// ======================================

let toastTimer = null;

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

    const safeSeconds = Number.isFinite(totalSeconds)
        ? Math.max(0, totalSeconds)
        : 0;

    const mins = Math.floor(safeSeconds / 60);
    const secs = Math.floor(safeSeconds % 60);

    return `${mins}:${String(secs).padStart(2, "0")}`;

}


function updateProgressUI() {

    if (!currentTimeEl || !totalTimeEl || !progressFill) {
        return;
    }

    if (!currentTrack) {

        currentTimeEl.textContent = "0:00";
        totalTimeEl.textContent = "0:00";

        progressFill.style.width = "0%";

        return;
    }

    const duration =
        Number.isFinite(audioPlayer.duration) &&
        audioPlayer.duration > 0
            ? audioPlayer.duration
            : currentTrack.durationSeconds;

    const current = Number.isFinite(audioPlayer.currentTime)
        ? audioPlayer.currentTime
        : 0;

    currentTimeEl.textContent = formatTime(current);

    totalTimeEl.textContent = formatTime(duration);

    const percent = duration > 0
        ? Math.min(100, (current / duration) * 100)
        : 0;

    progressFill.style.width = `${percent}%`;

}


function updateCardStates() {

    musicCards.forEach((card, index) => {

        const playBtn = card.querySelector(".card-play");

        const isCurrent = index === currentTrackIndex;

        card.classList.toggle(
            "playing",
            isCurrent && isPlaying
        );

        if (playBtn) {

            playBtn.textContent =
                isCurrent && isPlaying ? "Ⅱ" : "▶";

        }

    });

}


// ======================================
// SAVE SELECTED MUSIC
// ======================================

function saveSelectedTrack(track) {

    try {

        localStorage.setItem(
            "artovisionSelectedTrack",
            JSON.stringify({
                name: track.name,
                subtitle: track.subtitle,
                image: track.image,
                audio: track.audio
            })
        );

    } catch (error) {

        console.error(
            "Unable to save selected music:",
            error
        );

        showToast(
            "Your browser could not save the selected soundtrack."
        );

    }

}


// ======================================
// REAL AUDIO PLAYER
// ======================================

function playCurrentAudio() {

    if (!currentTrack || !currentTrack.audio) {

        showToast(
            "No audio file is assigned to this soundtrack."
        );

        return;
    }

    audioPlayer.play().catch(error => {

        console.error(
            "Audio playback error:",
            error
        );

        showToast(
            "Audio could not play. Check that the MP3 file exists in the audio folder."
        );

    });

}


function loadTrack(
    track,
    index = -1,
    autoPlay = true
) {

    if (!track) return;

    // Stop previous audio
    audioPlayer.pause();

    currentTrack = track;

    currentTrackIndex = index;

    // Update player information
    if (playerImage) {
        playerImage.src = track.image;
    }

    if (playerTitle) {
        playerTitle.textContent = track.name;
    }

    if (playerSubtitle) {
        playerSubtitle.textContent = track.subtitle;
    }

    // Save soundtrack for Live Session
    saveSelectedTrack(track);

    // Load actual MP3 file
    audioPlayer.src = track.audio;

    audioPlayer.load();

    isPlaying = false;

    if (playButton) {
        playButton.textContent = "▶";
    }

    updateProgressUI();

    updateCardStates();

    if (autoPlay) {

        playCurrentAudio();

    }

}


function togglePlayPause() {

    if (!currentTrack) {

        loadTrack(tracks[0], 0, true);

        return;
    }

    if (audioPlayer.paused) {

        playCurrentAudio();

    } else {

        audioPlayer.pause();

    }

}


function playPreviousTrack() {

    const previousIndex = currentTrackIndex <= 0
        ? tracks.length - 1
        : currentTrackIndex - 1;

    loadTrack(
        tracks[previousIndex],
        previousIndex,
        true
    );

}


function playNextTrack() {

    const nextIndex =
        currentTrackIndex < 0 ||
        currentTrackIndex >= tracks.length - 1
            ? 0
            : currentTrackIndex + 1;

    loadTrack(
        tracks[nextIndex],
        nextIndex,
        true
    );

}


// ======================================
// AUDIO EVENTS
// ======================================

audioPlayer.addEventListener("play", () => {

    isPlaying = true;

    if (playButton) {
        playButton.textContent = "Ⅱ";
    }

    updateCardStates();

});


audioPlayer.addEventListener("pause", () => {

    isPlaying = false;

    if (playButton) {
        playButton.textContent = "▶";
    }

    updateCardStates();

});


audioPlayer.addEventListener(
    "timeupdate",
    updateProgressUI
);

audioPlayer.addEventListener(
    "loadedmetadata",
    updateProgressUI
);

audioPlayer.addEventListener(
    "durationchange",
    updateProgressUI
);


audioPlayer.addEventListener("ended", () => {

    playNextTrack();

});


audioPlayer.addEventListener("error", () => {

    if (currentTrack) {

        isPlaying = false;

        if (playButton) {
            playButton.textContent = "▶";
        }

        updateCardStates();

        showToast(
            "Unable to load the selected MP3 file. Check its filename and location."
        );

    }

});


// ======================================
// PLAYER BUTTONS
// ======================================

if (playRecommendationBtn) {

    playRecommendationBtn.addEventListener("click", () => {

        loadTrack(
            recommendedTrack,
            -1,
            true
        );

    });

}


if (playButton) {

    playButton.addEventListener(
        "click",
        togglePlayPause
    );

}


if (previousButton) {

    previousButton.addEventListener(
        "click",
        playPreviousTrack
    );

}


if (nextButton) {

    nextButton.addEventListener(
        "click",
        playNextTrack
    );

}


// ======================================
// PROGRESS BAR
// ======================================

if (progressTrack) {

    progressTrack.addEventListener("click", event => {

        if (
            !Number.isFinite(audioPlayer.duration) ||
            audioPlayer.duration <= 0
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

        audioPlayer.currentTime =
            ratio * audioPlayer.duration;

        updateProgressUI();

    });

}


// ======================================
// VOLUME
// ======================================

if (volumeControl) {

    volumeControl.addEventListener("input", () => {

        const volume = Math.min(
            1,
            Math.max(
                0,
                Number(volumeControl.value) / 100
            )
        );

        audioPlayer.volume = volume;

        volumeControl.title =
            `Volume: ${volumeControl.value}%`;

    });

}


// ======================================
// FILTER & SEARCH
// ======================================

function filterMusic() {

    const query = searchInput
        ? searchInput.value.trim().toLowerCase()
        : "";

    let visibleCount = 0;

    musicCards.forEach(card => {

        const name = (
            card.dataset.name || ""
        ).toLowerCase();

        const category =
            card.dataset.category || "";

        const genre = (
            card.dataset.genre || ""
        ).toLowerCase();

        const matchesCategory =
            activeCategory === "All" ||
            category === activeCategory;

        const matchesQuery =
            !query ||
            name.includes(query) ||
            category.toLowerCase().includes(query) ||
            genre.includes(query);

        const show =
            matchesCategory && matchesQuery;

        card.style.display = show ? "" : "none";

        if (show) {
            visibleCount++;
        }

    });

    if (emptyMessage) {
        emptyMessage.hidden = visibleCount > 0;
    }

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


if (searchInput) {

    searchInput.addEventListener(
        "input",
        filterMusic
    );

}


// ======================================
// FAVORITES & CARD INTERACTIONS
// ======================================

function renderFavorites() {

    if (!favoritesList) return;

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

        removeBtn.setAttribute(
            "aria-label",
            `Remove ${track.name} from favorites`
        );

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

    const favoriteButton = card
        ? card.querySelector(".favorite-button")
        : null;

    const track = tracks[index];

    if (favorites.has(index)) {

        favorites.delete(index);

        if (favoriteButton) {

            favoriteButton.classList.remove("favorited");

            favoriteButton.textContent = "♡";

        }

        if (track) {

            showToast(
                `Removed ${track.name} from favorites.`
            );

        }

    } else {

        favorites.add(index);

        if (favoriteButton) {

            favoriteButton.classList.add("favorited");

            favoriteButton.textContent = "♥";

        }

        if (track) {

            showToast(
                `Saved ${track.name} to favorites!`
            );

        }

    }

    renderFavorites();

}


musicCards.forEach((card, index) => {

    const playBtn = card.querySelector(".card-play");

    const favoriteButton =
        card.querySelector(".favorite-button");

    const track = tracks[index];

    if (!track) return;

    card.addEventListener("click", () => {

        if (currentTrackIndex === index) {

            togglePlayPause();

        } else {

            loadTrack(track, index, true);

        }

    });

    if (playBtn) {

        playBtn.addEventListener("click", event => {

            event.stopPropagation();

            if (currentTrackIndex === index) {

                togglePlayPause();

            } else {

                loadTrack(track, index, true);

            }

        });

    }

    if (favoriteButton) {

        favoriteButton.addEventListener("click", event => {

            event.stopPropagation();

            toggleFavorite(index);

        });

    }

});


// ======================================
// MOBILE SIDEBAR & NAVIGATION
// ======================================

const sidebar = document.getElementById("sidebar");

const menuToggle =
    document.getElementById("menuToggle");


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

        showToast(
            `${link.dataset.page} page is coming next.`
        );

    });

});


// ======================================
// USER SESSION & THEME SYNC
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

        // Ignore invalid saved settings.

    }

}


syncUserSession();
