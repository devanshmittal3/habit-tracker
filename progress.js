// ===== progress.js =====
// Progress page: charts and weekly performance summary

import { requireAuth, logoutUser } from './auth.js';
import { db } from './firebase.js';
import {
  collection, query, where, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { showToast, getTodayStr, getLastNDays } from './utils.js';
import { toggleTheme } from './theme.js';

requireAuth(async (user) => {
  // Show user email in navbar
  const emailEls = document.querySelectorAll('.user-email');
  emailEls.forEach(el => el.textContent = user.email);

  document.getElementById('logout-btn')?.addEventListener('click', logoutUser);
  document.getElementById('theme-toggle')?.addEventListener('click', toggleTheme);

  await loadProgressData(user.uid);
});

// ─────────────────────────────────────────────
// LOAD DATA & RENDER CHARTS
// ─────────────────────────────────────────────
let unsubscribe = null;

let currentHabits = [];

async function loadProgressData(uid) {
  const habitsRef = collection(db, 'habits');
  const q = query(habitsRef, where('userId', '==', uid));
  
  if (unsubscribe) unsubscribe();

  unsubscribe = onSnapshot(q, (snapshot) => {
    const habits = [];
    snapshot.forEach(d => habits.push({ id: d.id, ...d.data() }));

    // Robust sorting for consistent display
    habits.sort((a, b) => {
      const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : Date.now());
      const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : Date.now());
      return tB - tA;
    });

    currentHabits = habits;
    console.log(`[Progress] Loaded ${habits.length} habits.`);
    
    updateAllCharts();
  }, (err) => {
    console.error('Progress load error:', err);
    showToast('Could not load progress data.', 'error');
  });
}

function updateAllCharts() {
  const habits = currentHabits;
  if (!habits || habits.length === 0) {
    document.getElementById('no-data-msg')?.style.setProperty('display', 'block');
    document.getElementById('charts-section')?.style.setProperty('display', 'none');
    return;
  } 

  document.getElementById('no-data-msg')?.style.setProperty('display', 'none');
  document.getElementById('charts-section')?.style.setProperty('display', 'block');

  // ── STATS ──
  const today = getTodayStr();
  const completedToday = habits.filter(h => h.lastCompleted === today).length;
  const totalStreak = habits.reduce((sum, h) => sum + (h.streak || 0), 0);
  const maxStreak = Math.max(...habits.map(h => h.streak || 0));

  setEl('prog-total-habits', habits.length);
  setEl('prog-completed-today', completedToday);
  setEl('prog-total-streak', totalStreak);
  setEl('prog-max-streak', `${maxStreak} 🔥`);

  // ── WEEKLY COMPLETION CHART ──
  const last7 = getLastNDays(7);
  const dailyCounts = last7.map(dateStr => {
    let doneOnDay = 0;
    const targetTime = new Date(dateStr + 'T00:00:00').getTime();

    habits.forEach(habit => {
      if (!habit.lastCompleted || !habit.streak) return;
      const lastTime = new Date(habit.lastCompleted + 'T00:00:00').getTime();
      if (targetTime > lastTime) return;

      const startTime = new Date(habit.lastCompleted + 'T00:00:00');
      startTime.setDate(startTime.getDate() - (habit.streak - 1));

      if (targetTime >= startTime.getTime()) {
        doneOnDay++;
      }
    });
    return doneOnDay;
  });

  renderDailyChart(last7, dailyCounts, habits.length);

  // ── STREAK CHART (top 5 habits) ──
  const top5 = habits.sort((a, b) => (b.streak || 0) - (a.streak || 0)).slice(0, 5);
  renderStreakChart(top5);
}

// Listen for theme changes to re-render
window.addEventListener('themeChanged', () => {
  if (currentHabits.length > 0) updateAllCharts();
});

// ─────────────────────────────────────────────
// DAILY COMPLETION BAR CHART
// ─────────────────────────────────────────────
let dailyChartInstance = null;

function renderDailyChart(dates, counts, totalHabits) {
  const ctx = document.getElementById('daily-chart')?.getContext('2d');
  if (!ctx) return;

  if (dailyChartInstance) {
    dailyChartInstance.destroy();
  }

  const isDark = document.body.classList.contains('dark');
  const textColor = isDark ? '#9C9890' : '#6B6860';
  const gridColor = isDark ? '#2E2C27' : '#E0DDD8';

  const labels = dates.map(d => {
    const date = new Date(d + 'T00:00:00');
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  });

  dailyChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Habits Completed',
        data: counts,
        backgroundColor: counts.map((_, i) =>
          i === counts.length - 1 ? 'rgba(99, 102, 241, 0.9)' : 'rgba(99, 102, 241, 0.35)'
        ),
        borderColor: 'rgba(99, 102, 241, 1)',
        borderWidth: 1.5,
        borderRadius: 8,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.parsed.y} of ${totalHabits} habits completed`
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          max: Math.max(totalHabits, 1),
          ticks: { stepSize: 1, color: textColor },
          grid: { color: gridColor },
          border: { color: gridColor }
        },
        x: {
          ticks: { color: textColor, font: { size: 11 } },
          grid: { display: false },
          border: { color: gridColor }
        }
      }
    }
  });
}

// ─────────────────────────────────────────────
// STREAK HORIZONTAL BAR CHART
// ─────────────────────────────────────────────
let streakChartInstance = null;

function renderStreakChart(habits) {
  const ctx = document.getElementById('streak-chart')?.getContext('2d');
  if (!ctx || habits.length === 0) return;

  if (streakChartInstance) {
    streakChartInstance.destroy();
  }

  const isDark = document.body.classList.contains('dark');
  const textColor = isDark ? '#FFF' : '#333';

  streakChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: habits.map(h => h.name.length > 20 ? h.name.substring(0, 20) + '…' : h.name),
      datasets: [{
        label: 'Current Streak (days)',
        data: habits.map(h => h.streak || 0),
        backgroundColor: [
          'rgba(99, 102, 241, 0.8)',
          'rgba(139, 92, 246, 0.8)',
          'rgba(16, 185, 129, 0.8)',
          'rgba(59, 130, 246, 0.8)',
          'rgba(244, 114, 182, 0.8)',
        ],
        borderColor: isDark ? '#1a1814' : '#fff',
        borderWidth: 2,
        hoverOffset: 15
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%', // Makes it a doughnut
      plugins: {
        legend: { 
          display: true, 
          position: 'right',
          labels: {
            color: textColor,
            padding: 20,
            font: { size: 12, family: 'var(--font-display)' }
          }
        },
        tooltip: {
          padding: 12,
          callbacks: {
            label: (ctx) => ` Streak: ${ctx.parsed} days 🔥`
          }
        }
      }
    }
  });
}

// ─────────────────────────────────────────────
// HELPER
// ─────────────────────────────────────────────
function setEl(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}
