import { auth } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

const loginBox = document.getElementById("loginBox");
const signupBox = document.getElementById("signupBox");
const message = document.getElementById("message");

// Show Signup
document.getElementById("showSignup").onclick = (e) => {
  e.preventDefault();
  loginBox.classList.add("hidden");
  signupBox.classList.remove("hidden");
  message.textContent = "";
};

// Show Login
document.getElementById("showLogin").onclick = (e) => {
  e.preventDefault();
  signupBox.classList.add("hidden");
  loginBox.classList.remove("hidden");
  message.textContent = "";
};

// Firebase Signup
document.getElementById("signupForm").onsubmit = async (e) => {
  e.preventDefault();

  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("signupEmail").value.trim();
  const password = document.getElementById("signupPassword").value;

  try {
    const result = await createUserWithEmailAndPassword(
      auth, email, password
    );

    await updateProfile(result.user, {
      displayName: name
    });

    message.textContent = "Signup successful!";
    message.style.color = "green";

    e.target.reset();

  } catch (error) {
    message.textContent = error.message;
    message.style.color = "red";
  }
};

// Firebase Login
document.getElementById("loginForm").onsubmit = async (e) => {
  e.preventDefault();

  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;

  try {
    const result = await signInWithEmailAndPassword(
      auth, email, password
    );
    message.textContent = "Login successful!";

window.location.href = "dashboard.html";

    message.style.color = "green";

    e.target.reset();

  } catch (error) {
    message.textContent = error.message;
    message.style.color = "red";
  }
};
