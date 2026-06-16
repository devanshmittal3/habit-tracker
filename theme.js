// ===== theme.js =====
// Handles dark/light mode toggle and saves preference to localStorage + Firestore

import { auth, db } from './firebase.js';
import { doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { initDelighters, playSound } from './utils.js';
import { initGlobalAICoach } from './global-coach.js';

/**
 * Initialize theme and global components on page load
 */
export function initTheme() {
  initDelighters();
  
  // Initialize AI Coach globally when user is authenticated (except on public/auth pages)
  auth.onAuthStateChanged((user) => {
    const path = window.location.pathname.toLowerCase();
    const isPublicPage = path.endsWith('index.html') || 
                         path.endsWith('login.html') || 
                         path.endsWith('register.html') || 
                         path === '/' || 
                         path === '/habitflow/'; // In case of custom domain or trailing slash

    if (user && !isPublicPage) {
      initGlobalAICoach(user);
    }
  });

  const saved = localStorage.getItem('habitTrackerTheme');
  if (saved === 'dark') {
    document.body.classList.add('dark');
  }
  updateToggleIcon();
}

/**
 * Toggle between dark and light mode
 */
export function toggleTheme() {
  playSound('pop');
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  localStorage.setItem('habitTrackerTheme', isDark ? 'dark' : 'light');
  updateToggleIcon();

  // Sync to database if user is logged in
  if (auth.currentUser) {
    setDoc(doc(db, 'users', auth.currentUser.uid), {
      theme: isDark ? 'dark' : 'light',
      updatedAt: serverTimestamp()
    }, { merge: true }).catch(err => console.warn("Theme cloud sync failed", err));
  }

  // Dispatch global event so charts can re-render
  window.dispatchEvent(new CustomEvent('themeChanged', { detail: { isDark } }));
}

/**
 * Update the toggle button icon based on current theme
 */
function updateToggleIcon() {
  const btn = document.getElementById('theme-toggle');
  if (!btn) return;
  const isDark = document.body.classList.contains('dark');
  btn.textContent = isDark ? '☀️' : '🌙';
  btn.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
}

/**
 * Initialize Navbar: Hamburger toggle and Scroll effects
 */
export function initNavbar() {
  const navbar = document.querySelector('.navbar');
  const hamburger = document.getElementById('navbar-hamburger');
  const navLinks = document.querySelector('.nav-links');

  // Create overlay if it doesn't exist
  let overlay = document.querySelector('.nav-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'nav-overlay';
    document.body.appendChild(overlay);
  }

  const toggleMenu = (forceClose = false) => {
    const shouldOpen = forceClose ? false : !navLinks.classList.contains('active');
    
    if (shouldOpen) {
      hamburger?.classList.add('active');
      navLinks?.classList.add('active');
      overlay?.classList.add('active');
      document.body.style.overflow = 'hidden';
    } else {
      hamburger?.classList.remove('active');
      navLinks?.classList.remove('active');
      overlay?.classList.remove('active');
      document.body.style.overflow = '';
    }
  };

  if (hamburger && navLinks) {
    hamburger.addEventListener('click', () => toggleMenu());
    overlay.addEventListener('click', () => toggleMenu(true));

    // Close menu when clicking a link
    navLinks.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', () => toggleMenu(true));
    });
  }

  // 2. Scroll Effect
  const handleScroll = () => {
    if (window.scrollY > 20) {
      navbar?.classList.add('scrolled');
    } else {
      navbar?.classList.remove('scrolled');
    }
  };

  window.addEventListener('scroll', handleScroll);
  handleScroll(); // Check initial state
}

// Auto-init when module loads
initTheme();
