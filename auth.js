// ===== auth.js =====
// Handles Firebase Authentication: register, login, logout, session

import { auth, db } from './firebase.js';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  doc, setDoc, getDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { showToast, showLoader, hideLoader } from './utils.js';

// ─────────────────────────────────────────────
// REGISTER
// ─────────────────────────────────────────────
export async function registerUser(email, password) {
  showLoader();
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    showToast('Account created! Welcome 🎉', 'success');
    setTimeout(() => { window.location.href = 'dashboard.html'; }, 800);
    return cred.user;
  } catch (err) {
    hideLoader();
    handleAuthError(err);
    throw err;
  }
}

// ─────────────────────────────────────────────
// LOGIN
// ─────────────────────────────────────────────
export async function loginUser(email, password) {
  showLoader();
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    showToast('Logged in successfully!', 'success');
    setTimeout(() => { window.location.href = 'dashboard.html'; }, 800);
    return cred.user;
  } catch (err) {
    hideLoader();
    handleAuthError(err);
    throw err;
  }
}

// ─────────────────────────────────────────────
// LOGOUT
// ─────────────────────────────────────────────
export async function logoutUser() {
  showLoader();
  try {
    await signOut(auth);
    window.location.href = 'login.html';
  } catch (err) {
    hideLoader();
    showToast('Logout failed. Try again.', 'error');
  }
}

// ─────────────────────────────────────────────
// PROTECT PAGES: redirect unauthenticated users
// ─────────────────────────────────────────────
export function requireAuth(callback) {
  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      window.location.href = 'login.html';
      return;
    }
    
    // ── SYNC USER PROFILE TO FIRESTORE ──
    try {
      const userRef = doc(db, 'users', user.uid);
      
      // 1. Fetch existing profile first
      const userSnap = await getDoc(userRef);
      const userData = userSnap.exists() ? userSnap.data() : {};

      // 2. Sync/Initialize basic info (don't overwrite existing maxStreak)
      await setDoc(userRef, {
        email: user.email,
        maxStreak: userData.maxStreak || 0,
        updatedAt: serverTimestamp()
      }, { merge: true });

      // 3. Apply Avatar (Prioritize cloud -> Auth photoURL -> LocalStorage fallback)
      const avatar = userData.photoURL || user.photoURL || localStorage.getItem(`avatar_${user.uid}`);
      
      if (avatar) {
        const navAvatar = document.getElementById('nav-user-avatar');
        if (navAvatar) navAvatar.src = avatar;

        const mainAvatar = document.getElementById('main-profile-img');
        if (mainAvatar) mainAvatar.src = avatar;
        
        // Migrate to cloud if it was only local
        if (!userData.photoURL && localStorage.getItem(`avatar_${user.uid}`)) {
          await setDoc(userRef, { photoURL: avatar }, { merge: true });
        }
      }

      // Sync theme from cloud if it differs from local
      if (userData.theme) {
        const localTheme = localStorage.getItem('habitTrackerTheme');
        if (userData.theme !== localTheme) {
          localStorage.setItem('habitTrackerTheme', userData.theme);
          if (userData.theme === 'dark') document.body.classList.add('dark');
          else document.body.classList.remove('dark');
        }
      }
    } catch (err) {
      console.warn("Profile sync error:", err);
    }

    if (typeof hideLoader === 'function') {
      hideLoader();
    }
    
    callback(user);
  });
}

// ─────────────────────────────────────────────
// REDIRECT LOGGED-IN USERS AWAY FROM AUTH PAGES
// ─────────────────────────────────────────────
export function redirectIfLoggedIn() {
  onAuthStateChanged(auth, (user) => {
    if (user) {
      window.location.href = 'dashboard.html';
    } else {
      hideLoader();
    }
  });
}

// ─────────────────────────────────────────────
// AUTH ERROR MESSAGES
// ─────────────────────────────────────────────
function handleAuthError(err) {
  console.error('[Auth Error]', err.code, err.message); // helpful for debugging
  const messages = {
    'auth/user-not-found': 'No account found with this email.',
    'auth/wrong-password': 'Incorrect password. Try again.',
    'auth/email-already-in-use': 'Email already registered. Please log in.',
    'auth/weak-password': 'Password must be at least 6 characters.',
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/too-many-requests': 'Too many attempts. Try again later.',
    'auth/invalid-credential': 'Invalid email or password.',
    'auth/operation-not-allowed': 'Email/Password sign-in is not enabled. Please contact support.',
    'auth/network-request-failed': 'Network error. Check your internet connection.',
    'auth/user-disabled': 'This account has been disabled.',
  };
  const msg = messages[err.code] || `Something went wrong (${err.code}). Please try again.`;
  showToast(msg, 'error');
}
