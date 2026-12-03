import { initializeApp } from
"https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";

import { getAuth } from
"https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDwoEK9DtlE4JhPd_bN21JPOaXeC0lFTLE",
  authDomain: "curecare-19692.firebaseapp.com",
  projectId: "curecare-19692",
  storageBucket: "curecare-19692.firebasestorage.app",
  messagingSenderId: "671738628167",
  appId: "1:671738628167:web:ed1504cd9eaf7e52188962",
  measurementId: "G-X9FSCZWYZG"
};
  // Paste your Firebase config here
  

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
