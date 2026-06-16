// ===== dashboard.js =====
// Dashboard: shows stats summary for current user

import { requireAuth, logoutUser } from './auth.js';
import { db } from './firebase.js';
import { 
  collection, query, where, onSnapshot, orderBy, limit 
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { 
  showToast, getTodayStr, getLastNDays, playSound, fireConfetti 
} from './utils.js';
import { toggleTheme } from './theme.js';
import { sendMotivationEmail } from './emails.js';
import { getCoachResponse } from './ai.js';

// ─────────────────────────────────────────────
// DAILY QUOTES
// ─────────────────────────────────────────────
const quotes = [
  "The secret of your future is hidden in your daily routine. Every streak starts with just one day.",
  "Success is the product of daily habits—not once-in-a-lifetime transformations.",
  "You do not rise to the level of your goals. You fall to the level of your systems.",
  "It's not what we do once in a while that shapes our lives. It's what we do consistently.",
  "Motivation is what gets you started. Habit is what keeps you going.",
  "We are what we repeatedly do. Excellence, then, is not an act, but a habit.",
  "Small disciplines repeated with consistency every day lead to great achievements gained slowly over time.",
  "Your habits will determine your future. Build them wisely.",
  "First forget inspiration. Habit is more dependable. Habit will sustain you whether you're inspired or not.",
  "The chains of habit are too weak to be felt until they are too strong to be broken."
];

function setDailyQuote() {
  const quoteEl = document.getElementById('daily-tip');
  if (!quoteEl) return;
  
  // Calculate day of the year (1-365) to consistently pick the same quote during the entire day
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const diff = now - start;
  const oneDay = 1000 * 60 * 60 * 24;
  const dayOfYear = Math.floor(diff / oneDay);
  
  const quoteIndex = dayOfYear % quotes.length;
  quoteEl.textContent = quotes[quoteIndex];
}

// ─────────────────────────────────────────────
// INIT
// ─────────────────────────────────────────────
requireAuth(async (user) => {
  // Show user email in navbar
  const emailEls = document.querySelectorAll('.user-email');
  emailEls.forEach(el => el.textContent = user.email);

  // Welcome message
  const welcomeEl = document.getElementById('welcome-msg');
  if (welcomeEl) {
    const name = user.displayName || user.email.split('@')[0];
    welcomeEl.textContent = `Welcome back, ${name} 👋`;
  }

  // Wire up logout button
  document.getElementById('logout-btn')?.addEventListener('click', logoutUser);

  // Wire up theme toggle
  document.getElementById('theme-toggle')?.addEventListener('click', toggleTheme);

  // Set daily quote
  setDailyQuote();

  // Load stats
  await loadDashboardStats(user.uid);

  // AI Motivation Check
  setTimeout(() => {
    checkDailyMotivation(user);
  }, 3000);
  
  fetchLeaderboardPreview();
});

function fetchLeaderboardPreview() {
  const lbList = document.getElementById('db-leaderboard-list');
  if (!lbList) return;

  const usersRef = collection(db, 'users');
  const q = query(usersRef, orderBy('maxStreak', 'desc'), limit(3));

  onSnapshot(q, (snapshot) => {
    lbList.innerHTML = '';
    
    if (snapshot.empty) {
      lbList.innerHTML = '<div style="text-align:center; padding:10px; color:var(--text-muted);">No champions yet!</div>';
      return;
    }

    snapshot.forEach(doc => {
      const data = doc.data();
      const email = data.email || 'Anonymous';
      const name = email.split('@')[0];
      const streak = data.maxStreak || 0;
      const avatar = data.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${doc.id}`;

      const row = document.createElement('div');
      row.className = 'db-action-row';
      row.style.cursor = 'default';
      row.innerHTML = `
        <div class="db-ar-icon" style="background:none; box-shadow:none;">
          <img src="${avatar}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">
        </div>
        <div style="flex:1; min-width:0;">
          <div class="db-ar-title">${name}</div>
          <div class="db-ar-sub">Highest Streak: ${streak} days</div>
        </div>
        <div class="db-ar-streak-badge">
          🔥 <span style="font-size:0.9rem; font-weight:800;">${streak}</span>
        </div>
      `;
      lbList.appendChild(row);
    });
  });
}

let hasCheckedMotivationThisSession = false;

async function checkDailyMotivation(user) {
  if (hasCheckedMotivationThisSession) return;
  
  const habits = currentHabits;
  if (!habits || habits.length === 0) return;

  const today = getTodayStr();
  const completedToday = habits.filter(h => h.lastCompleted === today).length;
  
  const hour = new Date().getHours();
  const todayDate = new Date().toDateString();
  const storageKey = `last_nudge_${user.uid}`;
  const lastCheck = localStorage.getItem(storageKey);

  // If we already sent an email today, stop.
  if (lastCheck === todayDate) {
    hasCheckedMotivationThisSession = true;
    return;
  }

  console.log(`[AI-Coach] Running daily motivation check... (${completedToday}/${habits.length} done)`);

  // LOGIC:
  // 1. GUILT: After 7 PM and 0 habits done.
  if (completedToday === 0 && hour >= 19) {
    console.log("[AI-Coach] Triggering GUILT email...");
    await sendMotivationEmail(user, habits, 'GUILT');
    localStorage.setItem(storageKey, todayDate);
    hasCheckedMotivationThisSession = true;
  } 
  // 2. GLORY: 100% complete.
  else if (completedToday === habits.length && habits.length >= 3) { // Only for 3+ habits to avoid spam
    console.log("[AI-Coach] Triggering GLORY email...");
    await sendMotivationEmail(user, habits, 'GLORY');
    localStorage.setItem(storageKey, todayDate);
    hasCheckedMotivationThisSession = true;
  }
}

// ─────────────────────────────────────────────
// LOAD STATS FROM FIRESTORE
// ─────────────────────────────────────────────
let currentHabits = [];

async function loadDashboardStats(uid) {
  const habitsRef = collection(db, 'habits');
  const q = query(habitsRef, where('userId', '==', uid));
  
  onSnapshot(q, (snapshot) => {
    const habits = [];
    snapshot.forEach(doc => habits.push({ id: doc.id, ...doc.data() }));

    // Sort habits for consistent stat calculation
    habits.sort((a, b) => {
      const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : Date.now());
      const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : Date.now());
      return tB - tA;
    });

    currentHabits = habits;
    console.log(`[Dashboard] Loaded ${habits.length} habits.`);
    
    updateDashboardUI();
  }, (err) => {
    console.error('Dashboard load error:', err);
    showToast('Could not load stats. Check your connection.', 'error');
  });
}

function updateDashboardUI() {
  const habits = currentHabits;
  const today = getTodayStr();
  let completedToday = 0;
  let highestStreak = 0;
  let totalCompletedAllTime = 0; 

  let totalHabits = habits.length;
  
  habits.forEach(data => {
    if (data.lastCompleted === today) completedToday++;
    if ((data.streak || 0) > highestStreak) highestStreak = data.streak || 0;
    if (data.streak > 0) totalCompletedAllTime++; 
  });

  // 1. STAT CARDS
  setStatValue('stat-total', totalHabits);
  setStatValue('stat-completed', completedToday);
  setStatValue('stat-streak', `${highestStreak} 🔥`);
  
  const rate = totalHabits ? Math.round((totalCompletedAllTime / totalHabits) * 100) : 0;
  setStatValue('stat-rate', `${rate}%`);

  // 2. RING & TODAY
  updateRing(completedToday, totalHabits);

  // 3. HEATMAP
  renderHeatmap(habits);
}

// Listen for theme changes to re-render
window.addEventListener('themeChanged', () => {
  if (currentHabits.length > 0) updateDashboardUI();
});

function setStatValue(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function updateRing(completed, total) {
  const ring = document.getElementById('progressRing');
  const val = document.getElementById('ringVal');
  const pctText = document.getElementById('todayPct');
  const note = document.getElementById('streakNote');

  if (val) val.textContent = `${completed}/${total}`;
  
  if (total === 0) {
    if (ring) ring.style.strokeDashoffset = 314;
    if (pctText) pctText.textContent = `0%`;
    if (note) note.textContent = "Start adding habits to build your streak!";
    return;
  }

  const pct = Math.round((completed / total) * 100);
  if (pctText) pctText.textContent = `${pct}%`;
  
  if (ring) {
    const r = 50;
    const circ = 2 * Math.PI * r; // ~314
    const offset = circ - (pct / 100) * circ;
    ring.style.strokeDasharray = circ;
    ring.style.strokeDashoffset = offset;
  }

  if (note) {
    if (pct === 100) {
      note.textContent = "Amazing! All habits completed today! 🎉";
      fireConfetti();
      playSound('success');
    }
    else if (pct > 50) note.textContent = "Great job! You're more than halfway there! 💪";
    else note.textContent = "Keep going! Check off a habit to see this fill up.";
  }
}

function renderHeatmap(habits) {
  const grid = document.getElementById('dash-heatmap');
  if (!grid) return;

  grid.innerHTML = '';
  // Generate last 7 days
  const last7 = getLastNDays(7);
  const total = habits.length;

  last7.forEach((dateStr, idx) => {
    const isToday = idx === 6;
    
    // Calculate accurate completions for this specific day based on streak and lastCompleted
    let done = 0;
    const targetTime = new Date(dateStr + 'T00:00:00').getTime();

    habits.forEach(habit => {
      if (!habit.lastCompleted || !habit.streak) return;
      const lastTime = new Date(habit.lastCompleted + 'T00:00:00').getTime();
      
      // If the target day is strictly after their last completion, it's not done
      if (targetTime > lastTime) return;

      // Find the mathematical start date of their current streak
      const startTime = new Date(habit.lastCompleted + 'T00:00:00');
      startTime.setDate(startTime.getDate() - (habit.streak - 1));

      // If target day falls within the active streak window, they completed it that day!
      if (targetTime >= startTime.getTime()) {
        done++;
      }
    });
    
    const pct = total ? (done / total) : 0;
    let className = 'hm-miss';
    if (pct >= 1) className = 'hm-full';
    else if (pct > 0) className = 'hm-partial';

    // special glow for today
    if (isToday && pct > 0) className = 'hm-today';

    const dayName = new Date(dateStr + 'T12:00:00').toLocaleDateString('en-US', {weekday: 'short'});
    
    const dEl = document.createElement('div');
    dEl.className = `db-hm-day ${isToday ? 'db-hm-today' : ''}`;
    
    // min height 8% max 100%
    const h = pct > 0 ? Math.max(10, pct * 100) : 8;

    dEl.innerHTML = `
      <div class="db-hm-bar ${className}" style="height:${h}%"></div>
      <div class="db-hm-label">${dayName}</div>
    `;
    grid.appendChild(dEl);
  });
}
