
// ==============================
// ARTOVISION - PAGE PROTECTION
// ==============================

function checkUserAccess() {
    let currentUser = null;

    try {
        currentUser = JSON.parse(
            localStorage.getItem("artovisionUser")
        );
    } catch (error) {
        currentUser = null;
    }

    const isLoggedIn = Boolean(
        currentUser && currentUser.nickname && currentUser.user_id
    );

    if (!isLoggedIn && window.parent === window) {
        window.location.replace("login.html");
    }
}

checkUserAccess();
