
// ======================================
// ARTOVISION - MUSIC DISCOVERY
// 6 PLAYLISTS × 5 TRACKS = 30 SONGS
// REAL MP3 PLAYER + LIVE SESSION INTEGRATION
// ======================================


// ======================================
// 1. PLAYLIST DATA
// ======================================

const playlists = [
    {
        name: "Soft Focus",
        folder: "soft-focus",
        category: "Focus",
        genre: "Instrumental",
        image: "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=500"
    },
    {
        name: "Lo-fi Study",
        folder: "lofi-study",
        category: "Focus",
        genre: "Lo-fi",
        image: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500"
    },
    {
        name: "Calm Waves",
        folder: "calm-waves",
        category: "Relax",
        genre: "Nature Sounds",
        image: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=500"
    },
    {
        name: "Energy Boost",
        folder: "energy-boost",
        category: "Energize",
        genre: "Electronic",
        image: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500"
    },
    {
        name: "Dreamy Space",
        folder: "dreamy-spaces",
        category: "Ambient",
        genre: "Ambient",
        image: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=500"
    },
    {
        name: "Morning Breeze",
        folder: "morning-breeze",
        category: "Relax",
        genre: "Nature Sounds",
        image: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=500"
    }
];


// Generate five different MP3 paths for every playlist.

playlists.forEach((playlist, playlistIndex) => {

    playlist.tracks = Array.from({ length: 5 }, (_, index) => {

        const number = String(index + 1).padStart(2, "0");

        return {
            id: `${playlist.folder}-${number}`,
            name: `${playlist.name} ${number}`,
            playlistName: playlist.name,
            playlistIndex: playlistIndex,
            songIndex: index,
            category: playlist.category,
            subtitle: `${playlist.genre} · Track ${number}`,
            audio: `audio/${playlist.folder}/${number}.mp3`,
            image: playlist.image
        };

    });

});


// Deep Focus uses the first track from Soft Focus.

const recommendedTrack = {
    ...playlists[0].tracks[0],
    name: "Deep Focus",
    subtitle: "Recommended · Soft Focus 01"
};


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

const favorites = new Set();

const audioPlayer = new Audio();

audioPlayer.preload = "metadata";

audioPlayer.volume = volumeControl
    ? Number(volumeControl.value) / 100
    : 0.7;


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

    const duration = Number.isFinite(audioPlayer.duration)
        ? audioPlayer.duration
        : 0;

    const current = audioPlayer.currentTime || 0;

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
// 8. SAVE SELECTED TRACK
// ======================================

function saveSelectedTrack(track) {

    try {

        const savedTrack = {
            id: track.id,
            name: track.name,
            playlistName: track.playlistName,
            subtitle: track.subtitle,
            image: track.image,
            audio: track.audio,
            playlistIndex: track.playlistIndex,
            songIndex: track.songIndex
        };

        localStorage.setItem(
            "artovisionSelectedTrack",
            JSON.stringify(savedTrack)
        );

    } catch (error) {

        console.error(
            "Unable to save selected music:",
            error
        );

        showToast("Unable to save your selected music.");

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

            loadTrack(
                track,
                playlistIndex,
                songIndex,
                true
            );

            closePlaylistSelector();

        });


        row.appendChild(number);

        row.appendChild(info);

        row.appendChild(button);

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
// 12. LOAD AND PLAY TRACK
// ======================================

function loadTrack(
    track,
    playlistIndex,
    songIndex,
    autoPlay = true
) {

    if (!track) return;

    // Stop previous audio.

    audioPlayer.pause();

    currentTrack = track;

    currentPlaylistIndex = playlistIndex;

    currentSongIndex = songIndex;


    // Update mini player.

    playerImage.src = track.image;

    playerImage.alt = `${track.playlistName} artwork`;

    playerTitle.textContent = track.name;

    playerSubtitle.textContent =
        `${track.playlistName} · ${track.subtitle}`;


    // Save the selected track for Live Session.

    saveSelectedTrack(track);


    // Load the actual MP3 file.

    audioPlayer.src = track.audio;

    audioPlayer.load();


    isPlaying = false;

    playButton.textContent = "▶";


    updateProgressUI();

    updateCardStates();


    if (autoPlay) {

        playCurrentAudio();

    } else {

        showToast(`Selected: ${track.name}`);

    }

}


// ======================================
// 13. ACTUAL AUDIO PLAYBACK
// ======================================

function playCurrentAudio() {

    if (!currentTrack || !currentTrack.audio) {

        showToast("Please select a soundtrack first.");

        return;
    }

    audioPlayer.play().catch(error => {

        console.error("Audio playback error:", error);

        showToast(
            `Unable to play ${currentTrack.name}. Check the MP3 file.`
        );

    });

}


// ======================================
// 14. PLAY / PAUSE
// ======================================

function togglePlayPause() {

    if (!currentTrack) {

        loadTrack(
            playlists[0].tracks[0],
            0,
            0,
            true
        );

        return;
    }

    if (audioPlayer.paused) {

        playCurrentAudio();

    } else {

        audioPlayer.pause();

    }

}


// ======================================
// 15. NEXT TRACK
// ======================================

function playNextTrack() {

    if (currentPlaylistIndex < 0) {

        currentPlaylistIndex = 0;

        currentSongIndex = 0;

    }

    const playlist = playlists[currentPlaylistIndex];

    if (!playlist) return;

    const nextIndex =
        (currentSongIndex + 1) % playlist.tracks.length;

    loadTrack(
        playlist.tracks[nextIndex],
        currentPlaylistIndex,
        nextIndex,
        true
    );

}


// ======================================
// 16. PREVIOUS TRACK
// ======================================

function playPreviousTrack() {

    if (currentPlaylistIndex < 0) {

        currentPlaylistIndex = 0;

        currentSongIndex = 0;

    }

    const playlist = playlists[currentPlaylistIndex];

    if (!playlist) return;


    // Restart current track if it has played for more than 3 seconds.

    if (audioPlayer.currentTime > 3) {

        audioPlayer.currentTime = 0;

        updateProgressUI();

        return;

    }


    const previousIndex =
        (
            currentSongIndex - 1 + playlist.tracks.length
        ) % playlist.tracks.length;

    loadTrack(
        playlist.tracks[previousIndex],
        currentPlaylistIndex,
        previousIndex,
        true
    );

}


// ======================================
// 17. AUDIO EVENT LISTENERS
// ======================================

audioPlayer.addEventListener("play", () => {

    isPlaying = true;

    playButton.textContent = "Ⅱ";

    updateCardStates();

});


audioPlayer.addEventListener("pause", () => {

    isPlaying = false;

    playButton.textContent = "▶";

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

    if (!currentTrack) return;

    isPlaying = false;

    playButton.textContent = "▶";

    updateCardStates();

    showToast(
        `Unable to load ${currentTrack.name}. Check the MP3 filename and location.`
    );

});


// ======================================
// 18. PLAYER BUTTONS
// ======================================

playRecommendationBtn.addEventListener("click", () => {

    // Deep Focus uses Soft Focus track 01.

    loadTrack(
        recommendedTrack,
        0,
        0,
        true
    );

});


playButton.addEventListener(
    "click",
    togglePlayPause
);


previousButton.addEventListener(
    "click",
    playPreviousTrack
);


nextButton.addEventListener(
    "click",
    playNextTrack
);


// ======================================
// 19. PROGRESS BAR
// ======================================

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


// ======================================
// 20. VOLUME
// ======================================

volumeControl.addEventListener("input", () => {

    audioPlayer.volume = Math.max(
        0,
        Math.min(
            1,
            Number(volumeControl.value) / 100
        )
    );

    volumeControl.title =
        `Volume: ${volumeControl.value}%`;

});


// ======================================
// 21. FILTER AND SEARCH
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
// 22. FAVORITES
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

    const card = musicCards[index];

    const favoriteButton = card
        ? card.querySelector(".favorite-button")
        : null;

    const playlist = playlists[index];

    if (!playlist) return;


    if (favorites.has(index)) {

        favorites.delete(index);

        if (favoriteButton) {

            favoriteButton.classList.remove("favorited");

            favoriteButton.textContent = "♡";

        }

        showToast(
            `Removed ${playlist.name} from favorites.`
        );

    } else {

        favorites.add(index);

        if (favoriteButton) {

            favoriteButton.classList.add("favorited");

            favoriteButton.textContent = "♥";

        }

        showToast(
            `Saved ${playlist.name} to favorites!`
        );

    }


    renderFavorites();

}


// ======================================
// 23. PLAYLIST CARD INTERACTIONS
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
// 24. USER SESSION & THEME SYNC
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
// 25. MOBILE SIDEBAR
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
// 26. OTHER NAVIGATION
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
// 27. INITIALIZATION
// ======================================

function initializeMusicPage() {

    syncUserSession();

    updateProgressUI();

    updateCardStates();

    renderFavorites();

    filterMusic();

}

initializeMusicPage();


// ======================================
// 28. CLEANUP
// ======================================

window.addEventListener("beforeunload", () => {

    audioPlayer.pause();

});
