import { auth } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

// Check logged-in user
onAuthStateChanged(auth, (user) => {

    if (user) {
        document.getElementById("welcome").textContent =
            "Welcome " + (user.displayName || user.email);

    } else {
        window.location.href = "index.html";
    }

});

// Logout
document.getElementById("logoutBtn").addEventListener("click", async () => {

    try {
        await signOut(auth);

        window.location.href = "index.html";

    } catch (error) {
        alert(error.message);
    }

});
