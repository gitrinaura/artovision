// ======================================
// ARTOVISION - SHARED MUSIC HUB
// Single audio source synced across:
// - Music Discovery (music.html)
// - Live Session panel (livesesh.html)
// - Browse Music drawer (music.html?embed=1)
// ======================================

(() => {
    const API_BASE_URL = "http://127.0.0.1:8000";
    const SELECTED_TRACK_KEY = "artovisionSelectedTrack";
    const FAVORITES_KEY = "artovisionMusicFavorites";
    const VOLUME_KEY = "artovisionMusicVolume";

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

    const allTracks = [];

    playlists.forEach((playlist, playlistIndex) => {
        playlist.tracks = Array.from({ length: 5 }, (_, index) => {
            const number = String(index + 1).padStart(2, "0");
            const track = {
                id: `${playlist.folder}-${number}`,
                name: `${playlist.name} ${number}`,
                playlistName: playlist.name,
                playlistIndex: playlistIndex,
                songIndex: index,
                category: playlist.category,
                subtitle: `${playlist.genre} · Track ${number}`,
                audio: `${API_BASE_URL}/audio/${playlist.folder}/${number}.mp3`,
                image: playlist.image
            };
            allTracks.push(track);
            return track;
        });
    });

    const recommendedTrack = {
        ...playlists[0].tracks[0],
        name: "Deep Focus",
        subtitle: "Recommended · Soft Focus 01"
    };

    function findMatchingTrack(trackLike) {
        if (!trackLike) return null;

        const audioTarget = trackLike.audio || trackLike.audio_url || "";
        if (audioTarget) {
            const matched = allTracks.find(item =>
                item.audio === audioTarget ||
                item.audio.endsWith(audioTarget) ||
                audioTarget.endsWith(`/audio/${item.id.replace(/-(\d+)$/, "/$1.mp3")}`)
            );
            if (matched) {
                return {
                    ...matched,
                    name: trackLike.name || matched.name,
                    subtitle: trackLike.subtitle || matched.subtitle
                };
            }
        }

        if (trackLike.id) {
            const matchedById = allTracks.find(item => item.id === trackLike.id);
            if (matchedById) return { ...matchedById };
        }

        if (
            Number.isInteger(trackLike.playlistIndex) &&
            Number.isInteger(trackLike.songIndex) &&
            playlists[trackLike.playlistIndex] &&
            playlists[trackLike.playlistIndex].tracks[trackLike.songIndex]
        ) {
            return {
                ...playlists[trackLike.playlistIndex].tracks[trackLike.songIndex],
                name: trackLike.name || playlists[trackLike.playlistIndex].tracks[trackLike.songIndex].name,
                subtitle: trackLike.subtitle || playlists[trackLike.playlistIndex].tracks[trackLike.songIndex].subtitle
            };
        }

        return null;
    }

    // Reuse existing parent/top hub if accessible (same-origin iframe inside app.html or livesesh.html)
    function findExistingHub() {
        let win = window;
        while (win.parent && win.parent !== win) {
            win = win.parent;
            try {
                if (win.artovisionMusicHub) {
                    return win.artovisionMusicHub;
                }
            } catch (error) {
                break;
            }
        }
        return null;
    }

    const existingHub = findExistingHub();
    if (existingHub) {
        window.artovisionMusicHub = existingHub;
        return;
    }

    // Create authoritative shared hub in this top-most window
    const audio = new Audio();
    audio.preload = "metadata";

    let savedVolume = 0.7;
    try {
        const storedVol = Number(localStorage.getItem(VOLUME_KEY));
        if (Number.isFinite(storedVol) && storedVol >= 0 && storedVol <= 1) {
            savedVolume = storedVol;
        }
    } catch (error) {}
    audio.volume = savedVolume;

    let savedFavorites = [];
    try {
        const rawFavs = JSON.parse(localStorage.getItem(FAVORITES_KEY));
        if (Array.isArray(rawFavs)) {
            savedFavorites = rawFavs.filter(i => Number.isInteger(i) && playlists[i]);
        }
    } catch (error) {}

    let initialTrack = null;
    try {
        const rawTrack = JSON.parse(localStorage.getItem(SELECTED_TRACK_KEY));
        initialTrack = findMatchingTrack(rawTrack);
    } catch (error) {}

    const state = {
        track: initialTrack,
        playlistIndex: initialTrack ? initialTrack.playlistIndex : -1,
        songIndex: initialTrack ? initialTrack.songIndex : -1,
        isPlaying: false,
        currentTime: 0,
        duration: 0,
        volume: savedVolume,
        favorites: savedFavorites,
        queue: [],
        adaptiveTrack: null,
        adaptiveEnabled: true,
        adaptivePlaying: false,
        waitingForAdaptive: false,
        status: initialTrack ? "Track selected" : "Ready",
        errorMessage: null
    };

    if (initialTrack && initialTrack.audio) {
        audio.src = initialTrack.audio;
    }

    const listeners = new Set();

    function getSnapshot() {
        return {
            ...state,
            track: state.track ? { ...state.track } : null,
            favorites: [...state.favorites],

            queue: state.queue.map(item => ({
                ...item,
                track: { ...item.track }
            })),

            adaptiveTrack: state.adaptiveTrack
                ? {
                    ...state.adaptiveTrack,
                    track: { ...state.adaptiveTrack.track }
                }
                : null
        };
    }

    function notify(eventType = "state") {
        const snapshot = getSnapshot();
        listeners.forEach(listener => {
            try {
                listener(snapshot, eventType);
            } catch (error) {
                console.error("Music hub listener error:", error);
            }
        });
    }

    function persistTrack(track) {
        if (!track) return;
        try {
            localStorage.setItem(SELECTED_TRACK_KEY, JSON.stringify({
                id: track.id,
                name: track.name,
                playlistName: track.playlistName,
                category: track.category,
                subtitle: track.subtitle,
                image: track.image,
                audio: track.audio,
                playlistIndex: track.playlistIndex,
                songIndex: track.songIndex
            }));
        } catch (error) {}
    }

    function persistFavorites() {
        try {
            localStorage.setItem(FAVORITES_KEY, JSON.stringify(state.favorites));
        } catch (error) {}
    }

    function persistVolume() {
        try {
            localStorage.setItem(VOLUME_KEY, String(state.volume));
        } catch (error) {}
    }

    function playCurrentAudio() {
        if (!state.track || !state.track.audio) {
            state.errorMessage = "Please select a soundtrack first.";
            notify("error");
            return Promise.resolve(false);
        }

        state.errorMessage = null;

        return audio.play()
            .then(() => true)
            .catch(error => {
                console.error("Audio playback error:", error);
                state.isPlaying = false;
                state.status = "Unable to play";
                state.errorMessage = `Unable to play ${state.track.name}. Check the MP3 file.`;
                notify("error");
                return false;
            });
    }

    function loadTrack(
        track,
        playlistIndex,
        songIndex,
        autoPlay = true,
        source = "manual"
    ) {
        if (!track) return;

        const resolvedPlaylistIndex =
            Number.isInteger(playlistIndex) && playlistIndex >= 0
                ? playlistIndex
                : (Number.isInteger(track.playlistIndex) ? track.playlistIndex : 0);

        const resolvedSongIndex =
            Number.isInteger(songIndex) && songIndex >= 0
                ? songIndex
                : (Number.isInteger(track.songIndex) ? track.songIndex : 0);

        audio.pause();

        state.adaptivePlaying = source === "adaptive";
        state.waitingForAdaptive = false;

        state.track = {
            ...track,
            playlistIndex: resolvedPlaylistIndex,
            songIndex: resolvedSongIndex
        };
        state.playlistIndex = resolvedPlaylistIndex;
        state.songIndex = resolvedSongIndex;
        state.isPlaying = false;
        state.currentTime = 0;
        state.duration = 0;
        state.status = "Track selected";
        state.errorMessage = null;

        persistTrack(state.track);

        audio.src = state.track.audio;
        audio.load();

        notify("track-loaded");

        if (autoPlay) {
            playCurrentAudio();
        }
    }


    // ======================================
    // QUEUE MANAGEMENT
    // ======================================

    let queueItemCounter = 0;

    // Add a manually selected track to the queue
    function addToQueue(trackLike) {
        const track = findMatchingTrack(trackLike);

        if (!track) return false;

        const queueItem = {
            queueId: `manual-${Date.now()}-${++queueItemCounter}`,
            track: { ...track },
            source: "manual"
        };

        state.queue.push(queueItem);

        if (state.waitingForAdaptive) {
            state.waitingForAdaptive = false;
            nextTrack(true);
            return true;
        }

        notify("queue");
        return true;
    }


    // Remove one item from the queue
    function removeFromQueue(queueId) {
        const manualIndex = state.queue.findIndex(
            item => item.queueId === queueId
        );

        if (manualIndex >= 0) {
            state.queue.splice(manualIndex, 1);
            notify("queue");
            return true;
        }

        if (
            state.adaptiveTrack &&
            state.adaptiveTrack.queueId === queueId
        ) {
            state.adaptiveTrack = null;
            notify("queue");
            return true;
        }

        return false;
    }


    // Clear all upcoming tracks
    function clearQueue() {
        state.queue = [];
        state.adaptiveTrack = null;

        notify("queue");
    }


    // Add or replace the automatic recommendation
    function setAdaptiveRecommendation(trackLike) {
        if (!state.adaptiveEnabled) return false;

        const track = findMatchingTrack(trackLike);

        if (!track) return false;

        state.adaptiveTrack = {
            queueId: `adaptive-${Date.now()}`,
            track: { ...track },
            source: "adaptive"
        };

        notify("queue");

        // Automatically play if the previous adaptive track has ended.
        if (state.waitingForAdaptive && state.queue.length === 0) {
            state.waitingForAdaptive = false;
            nextTrack(true);
        }

        return true;
    }


    // Enable or disable Adaptive Queue
    function setAdaptiveEnabled(enabled) {
        state.adaptiveEnabled = Boolean(enabled);

        if (!state.adaptiveEnabled) {
            state.adaptiveTrack = null;
            state.waitingForAdaptive = false;
            state.adaptivePlaying = false;
        }

        notify("adaptive-toggle");
        return state.adaptiveEnabled;
    }


    function togglePlayPause() {
        if (!state.track) {
            loadTrack(playlists[0].tracks[0], 0, 0, true);
            return;
        }

        if (audio.paused) {
            playCurrentAudio();
        } else {
            audio.pause();
        }
    }

    
    function nextTrack(autoPlay = true, allowAdaptiveWait = false) {

        // Priority 1: Manual Queue
        if (state.queue.length > 0) {
            const nextItem = state.queue.shift();

            state.adaptivePlaying = false;
            state.waitingForAdaptive = false;

            notify("queue");

            loadTrack(
                nextItem.track,
                nextItem.track.playlistIndex,
                nextItem.track.songIndex,
                autoPlay
            );

            return;
        }

        // Priority 2: Adaptive Queue
        if (state.adaptiveTrack && state.adaptiveEnabled) {
            const nextItem = state.adaptiveTrack;

            state.adaptiveTrack = null;
            state.adaptivePlaying = true;
            state.waitingForAdaptive = false;

            notify("queue");

            loadTrack(
                nextItem.track,
                nextItem.track.playlistIndex,
                nextItem.track.songIndex,
                autoPlay,
                "adaptive"
            );

            return;
        }

        // No pending recommendation: wait for a new adaptive pick.
        if (allowAdaptiveWait && state.adaptiveEnabled && state.adaptivePlaying) {
            state.waitingForAdaptive = true;
            state.adaptivePlaying = false;

            notify("adaptive-waiting");
            return;
        }

        // Priority 3: Continue current playlist
        state.adaptivePlaying = false;
        state.waitingForAdaptive = false;

        let pIndex = state.playlistIndex;
        let sIndex = state.songIndex;

        if (pIndex < 0 || !playlists[pIndex]) {
            pIndex = 0;
            sIndex = -1;
        }

        const playlist = playlists[pIndex];
        const nextIndex = (sIndex + 1) % playlist.tracks.length;

        loadTrack(
            playlist.tracks[nextIndex],
            pIndex,
            nextIndex,
            autoPlay
        );
    }


    function previousTrack(autoPlay = true) {
        if (state.track && audio.currentTime > 3) {
            audio.currentTime = 0;
            state.currentTime = 0;
            notify("timeupdate");
            return;
        }

        let pIndex = state.playlistIndex;
        let sIndex = state.songIndex;

        if (pIndex < 0 || !playlists[pIndex]) {
            pIndex = 0;
            sIndex = 0;
        }

        const playlist = playlists[pIndex];
        const prevIndex =
            (sIndex - 1 + playlist.tracks.length) % playlist.tracks.length;

        loadTrack(playlist.tracks[prevIndex], pIndex, prevIndex, autoPlay);
    }

    function seekRatio(ratio) {
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
        const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
        audio.currentTime = clamped * audio.duration;
        state.currentTime = audio.currentTime;
        notify("timeupdate");
    }

    function setVolume(volume) {
        const clamped = Math.max(0, Math.min(1, Number(volume)));
        if (!Number.isFinite(clamped)) return;
        audio.volume = clamped;
        state.volume = clamped;
        persistVolume();
        notify("volume");
    }

    function toggleFavorite(playlistIndex) {
        if (!playlists[playlistIndex]) return false;

        const existingIdx = state.favorites.indexOf(playlistIndex);
        let added = false;

        if (existingIdx >= 0) {
            state.favorites.splice(existingIdx, 1);
        } else {
            state.favorites.push(playlistIndex);
            added = true;
        }

        persistFavorites();
        notify("favorites");
        return added;
    }

    function subscribe(listener) {
        listeners.add(listener);
        listener(getSnapshot(), "init");
        return () => {
            listeners.delete(listener);
        };
    }

    audio.addEventListener("play", () => {
        state.isPlaying = true;
        state.status = "Now playing";
        state.errorMessage = null;
        notify("play");
    });

    audio.addEventListener("pause", () => {
        state.isPlaying = false;
        if (state.track) {
            state.status = "Music paused";
        }
        notify("pause");
    });

    audio.addEventListener("timeupdate", () => {
        state.currentTime = audio.currentTime || 0;
        if (Number.isFinite(audio.duration)) {
            state.duration = audio.duration;
        }
        notify("timeupdate");
    });

    audio.addEventListener("loadedmetadata", () => {
        state.duration = Number.isFinite(audio.duration) ? audio.duration : 0;
        notify("metadata");
    });

    audio.addEventListener("durationchange", () => {
        state.duration = Number.isFinite(audio.duration) ? audio.duration : 0;
        notify("metadata");
    });

    audio.addEventListener("ended", () => {
        nextTrack(true, true);
    });

    audio.addEventListener("error", () => {
        if (!state.track) return;
        state.isPlaying = false;
        state.status = "Unable to load track";
        state.errorMessage = `Unable to load ${state.track.name}. Check the MP3 filename and location.`;
        notify("error");
    });

    window.addEventListener("beforeunload", () => {
        audio.pause();
    });

    window.artovisionMusicHub = {
        playlists,
        allTracks,
        recommendedTrack,
        findMatchingTrack,
        getState: getSnapshot,
        subscribe,
        loadTrack,
        togglePlayPause,
        nextTrack,
        previousTrack,
        seekRatio,
        setVolume,
        toggleFavorite,

        addToQueue,
        removeFromQueue,
        clearQueue,
        setAdaptiveRecommendation,
        setAdaptiveEnabled,
    };
})();
