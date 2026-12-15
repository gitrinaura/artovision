
// ARTOVISION - AUTHENTICATION
// BACKEND DATABASE + SESSION STORAGE
const SESSION_KEY = "artovisionUser";
const API_BASE_URL =
    window.location.port === "5500" || window.location.port === "5501"
        ? "http://127.0.0.1:8000"
        : window.location.origin;

function getReturnPage() {
    const returnTo = sessionStorage.getItem("artovisionReturnTo");
    sessionStorage.removeItem("artovisionReturnTo");
    return returnTo === "app.html" ? "app.html" : "index.html";
}

// SHOW MESSAGE
function showAuthMessage(element, message, type) {
    if (!element) return;

    element.textContent = message;
    element.className = `auth-message show ${type}`;
}

// ==============================
// SIGN UP
// ==============================

const signupForm = document.getElementById("signupForm");

if (signupForm) {
    signupForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const nickname = document
            .getElementById("signupNickname")
            .value.trim();

        const password = document
            .getElementById("signupPassword")
            .value;

        const confirmPassword = document
            .getElementById("confirmPassword")
            .value;

        const message = document.getElementById("signupMessage");

        // NICKNAME VALIDATION
        const nicknamePattern = /^[a-zA-Z0-9_]{3,20}$/;

        if (!nicknamePattern.test(nickname)) {
            showAuthMessage(
                message,
                "Nickname must be 3–20 characters and contain only letters, numbers, or underscores.",
                "error"
            );
            return;
        }

        // PASSWORD VALIDATION
        if (password.length < 8) {
            showAuthMessage(
                message,
                "Password must contain at least 8 characters.",
                "error"
            );
            return;
        }

        // CONFIRM PASSWORD
        if (password !== confirmPassword) {
            showAuthMessage(
                message,
                "Passwords do not match.",
                "error"
            );
            return;
        }

        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/signup`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ nickname, password })
            });

            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(
                    result.detail || "Unable to create account. Please try again."
                );
            }

            // CREATE LOGIN SESSION
            localStorage.setItem(
                SESSION_KEY,
                JSON.stringify({
                    user_id: result.user_id,
                    nickname: result.nickname
                })
            );

            showAuthMessage(
                message,
                "Account created successfully! Redirecting...",
                "success"
            );

            setTimeout(() => {
                window.location.href = getReturnPage();
            }, 1000);

        } catch (error) {
            showAuthMessage(
                message,
                error.message || "Something went wrong. Please try again.",
                "error"
            );
        }
    });
}

// ==============================
// LOG IN
// ==============================

const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const nickname = document
            .getElementById("loginNickname")
            .value.trim();

        const password = document
            .getElementById("loginPassword")
            .value;

        const message = document.getElementById("loginMessage");

        if (!nickname || !password) {
            showAuthMessage(
                message,
                "Please enter your nickname and password.",
                "error"
            );
            return;
        }

        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ nickname, password })
            });

            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(
                    result.detail || "Unable to log in. Please try again."
                );
            }

            // CREATE LOGIN SESSION
            localStorage.setItem(
                SESSION_KEY,
                JSON.stringify({
                    user_id: result.user_id,
                    nickname: result.nickname
                })
            );

            showAuthMessage(
                message,
                "Login successful! Redirecting...",
                "success"
            );

            setTimeout(() => {
                window.location.href = getReturnPage();
            }, 1000);

        } catch (error) {
            showAuthMessage(
                message,
                error.message || "Something went wrong. Please try again.",
                "error"
            );
        }
    });
}

// ==============================
// CONTINUE AS GUEST & BACK LINK
// ==============================

document.querySelectorAll(".auth-guest").forEach(link => {
    link.addEventListener("click", event => {
        localStorage.removeItem(SESSION_KEY);
        const returnPage = getReturnPage();
        if (returnPage !== "index.html") {
            event.preventDefault();
            window.location.href = returnPage;
        }
    });
});

document.querySelectorAll(".auth-back a").forEach(link => {
    link.addEventListener("click", event => {
        const returnPage = getReturnPage();
        if (returnPage !== "index.html") {
            event.preventDefault();
            window.location.href = returnPage;
        }
    });
});
