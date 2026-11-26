
// ==============================
// TOAST NOTIFICATION
// ==============================

const toast = document.getElementById("toast");

let toastTimer;

function showToast(message) {
    toast.textContent = message;

    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2800);
}


// ==============================
// AUTOMATIC DATE
// ==============================

const dateNode = document.getElementById("todayDate");

if (dateNode) {
    dateNode.textContent = new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric"
    }).format(new Date());
}


// ==============================
// START SESSION BUTTON
// ==============================

function beginSession() {
    showToast(
        "Dashboard prototype: live session flow is coming next."
    );
}

document
    .getElementById("startSession")
    .addEventListener("click", startSession);

document
    .getElementById("startSession")
    .addEventListener("click", beginSession);

document
    .getElementById("quickStart")
    .addEventListener("click", beginSession);


// ==============================
// MUSIC DISCOVERY BUTTON
// ==============================

document
    .getElementById("exploreMusic")
    .addEventListener("click", () => {
        showToast("Music Discovery page is coming next.");
    });


// ==============================
// SIDEBAR NAVIGATION
// ==============================

document.querySelectorAll(".nav-link").forEach(link => {

    link.addEventListener("click", event => {

        event.preventDefault();

        const label = link.textContent.trim();

        if (label.includes("Dashboard")) {
            return;
        }

        showToast(`${label} page is coming next.`);

    });

});


// ==============================
// MOBILE SIDEBAR
// ==============================

const sidebar = document.getElementById("sidebar");

document
    .getElementById("menuToggle")
    .addEventListener("click", () => {

        sidebar.classList.toggle("open");

    });


// Close sidebar when clicking outside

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
