
const musicDrawerOverlay = document.getElementById("musicDrawerOverlay");
const openMusicDrawerButton = document.getElementById("openMusicDrawer");
const closeMusicDrawerButton = document.getElementById("closeMusicDrawer");

function openMusicDrawer() {
    musicDrawerOverlay.classList.add("open");
}

function closeMusicDrawer() {
    musicDrawerOverlay.classList.remove("open");
}

openMusicDrawerButton.addEventListener("click", openMusicDrawer);

closeMusicDrawerButton.addEventListener("click", closeMusicDrawer);

musicDrawerOverlay.addEventListener("click", event => {
    if (event.target === musicDrawerOverlay) {
        closeMusicDrawer();
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeMusicDrawer();
    }
});
