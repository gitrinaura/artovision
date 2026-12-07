
// ==============================
// ARTOVISION - AUTHENTICATION
// FRONTEND PROTOTYPE ONLY
// ==============================

const USERS_KEY = "artovisionUsers";
const SESSION_KEY = "artovisionUser";

function getReturnPage() {
    const returnTo = sessionStorage.getItem("artovisionReturnTo");
    sessionStorage.removeItem("artovisionReturnTo");
    return returnTo === "app.html" ? "app.html" : "index.html";
}

// GET REGISTERED USERS
function getUsers() {
    try {
        return JSON.parse(localStorage.getItem(USERS_KEY)) || [];
    } catch (error) {
        return [];
    }
}

// SAVE REGISTERED USERS
function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

// HASH PASSWORD FOR DEMO
async function hashPassword(password) {
    if (!crypto.subtle) {
        throw new Error(
            "Secure password hashing is unavailable. Please use Live Server or HTTPS."
        );
    }

    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);

    return Array.from(new Uint8Array(hashBuffer))
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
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

        const users = getUsers();

        // CHECK DUPLICATE NICKNAME
        const nicknameExists = users.some(user =>
            user.nickname.toLowerCase() === nickname.toLowerCase()
        );

        if (nicknameExists) {
            showAuthMessage(
                message,
                "This nickname is already taken. Please choose another one.",
                "error"
            );
            return;
        }

        try {
            const passwordHash = await hashPassword(password);

            const newUser = {
                user_id: crypto.randomUUID
                    ? crypto.randomUUID()
                    : `user_${Date.now()}`,
                nickname: nickname,
                password_hash: passwordHash,
                created_at: new Date().toISOString()
            };

            users.push(newUser);
            saveUsers(users);

            // CREATE LOGIN SESSION
            localStorage.setItem(
                SESSION_KEY,
                JSON.stringify({
                    user_id: newUser.user_id,
                    nickname: newUser.nickname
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

        const users = getUsers();

        // FIND USER
        const user = users.find(item =>
            item.nickname.toLowerCase() === nickname.toLowerCase()
        );

        if (!user) {
            showAuthMessage(
                message,
                "Account not found. Please check your nickname or create an account.",
                "error"
            );
            return;
        }

        try {
            const passwordHash = await hashPassword(password);

            if (passwordHash !== user.password_hash) {
                showAuthMessage(
                    message,
                    "Incorrect password. Please try again.",
                    "error"
                );
                return;
            }

            // CREATE LOGIN SESSION
            localStorage.setItem(
                SESSION_KEY,
                JSON.stringify({
                    user_id: user.user_id,
                    nickname: user.nickname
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
