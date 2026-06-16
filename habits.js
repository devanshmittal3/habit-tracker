// ===== habits.js =====
// Habit management: add, delete, mark done, streak logic

import { requireAuth, logoutUser } from './auth.js';
import { db } from './firebase.js';
import {
  collection, addDoc, deleteDoc, updateDoc,
  doc, query, where, onSnapshot, serverTimestamp, getDoc, setDoc
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { 
  showToast, getTodayStr, getYesterdayStr, formatDate, playSound, triggerHaptic 
} from './utils.js';
import { toggleTheme } from './theme.js';
import { queueStreakEmail } from './emails.js';
import { generateHabits } from './ai.js';

let currentUser = null;

// ─────────────────────────────────────────────
// INIT
// ─────────────────────────────────────────────
requireAuth((user) => {
  currentUser = user;

  // Show email
  const emailEls = document.querySelectorAll('.user-email');
  emailEls.forEach(el => el.textContent = user.email);

  document.getElementById('logout-btn')?.addEventListener('click', logoutUser);
  document.getElementById('theme-toggle')?.addEventListener('click', toggleTheme);

  // Real-time habit list
  loadHabits(user.uid);
});

// Guard against early form submission before auth finishes
document.getElementById('add-habit-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  if (currentUser) {
    handleAddHabit(e);
  }
});

// AI Suggest Modal Logic
const aiModal = document.getElementById('ai-modal-overlay');
const aiInput = document.getElementById('ai-goal-input');

document.getElementById('ai-suggest-btn')?.addEventListener('click', () => {
  aiModal?.classList.add('active');
  aiInput?.focus();
});

const closeAiModal = () => {
  aiModal?.classList.remove('active');
  if (aiInput) aiInput.value = '';
};

document.getElementById('ai-modal-close')?.addEventListener('click', closeAiModal);
document.getElementById('ai-modal-cancel')?.addEventListener('click', closeAiModal);
aiModal?.addEventListener('click', (e) => {
  if (e.target === aiModal) closeAiModal();
});

document.getElementById('ai-modal-confirm')?.addEventListener('click', async () => {
  const goal = aiInput.value.trim();
  if (!goal) {
    showToast("Please enter a goal first!", "error");
    return;
  }

  closeAiModal();

  const btn = document.getElementById('ai-suggest-btn');
  const originalText = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = "✨ Architecting...";

  try {
    const suggestions = await generateHabits(goal);
    if (suggestions.length === 0) throw new Error("No suggestions found.");

    showToast(`AI designed ${suggestions.length} habits for you! ✨`, 'success');
    
    for (const name of suggestions) {
      await addDoc(collection(db, 'habits'), {
        userId: currentUser.uid,
        userEmail: currentUser.email,
        name: name,
        streak: 0,
        lastCompleted: null,
        createdAt: serverTimestamp()
      });
    }
    playSound('success');
  } catch (err) {
    console.error(err);
    showToast(err.message || "AI Suggestion failed.", 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalText;
  }
});

// ─────────────────────────────────────────────
// LOAD HABITS (real-time listener)
// ─────────────────────────────────────────────
function loadHabits(uid) {
  const habitsRef = collection(db, 'habits');
  const q = query(habitsRef, where('userId', '==', uid));

  // Listen for real-time updates
  onSnapshot(q, (snapshot) => {
    const habits = [];
    snapshot.forEach(doc => habits.push({ id: doc.id, ...doc.data() }));

    // Sort by createdAt descending, handle null/undefined for new items
    habits.sort((a, b) => {
      const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : Date.now());
      const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : Date.now());
      return tB - tA;
    });

    console.log(`Loaded ${habits.length} habits for user.`);
    renderHabits(habits);
  }, (err) => {
    console.error('Habits load error:', err);
    showToast('Could not load habits.', 'error');
  });
}

// ─────────────────────────────────────────────
// RENDER HABITS
// ─────────────────────────────────────────────
function renderHabits(habits) {
  const container = document.getElementById('habits-list');
  const emptyState = document.getElementById('empty-state');
  if (!container) return;

  container.innerHTML = '';

  const countEl = document.getElementById('habits-count');
  if (countEl) {
    countEl.textContent = `${habits.length} habit${habits.length !== 1 ? 's' : ''}`;
  }

  if (habits.length === 0) {
    if (emptyState) emptyState.style.display = 'block';
    return;
  }

  if (emptyState) emptyState.style.display = 'none';

  const today = getTodayStr();

  habits.forEach(habit => {
    const isCompletedToday = habit.lastCompleted === today;
    const item = document.createElement('div');
    item.className = `habit-item${isCompletedToday ? ' completed' : ''}`;
    item.dataset.id = habit.id;

    item.innerHTML = `
      <div class="habit-check" title="${isCompletedToday ? 'Completed today!' : 'Mark as done'}">
        ${isCompletedToday ? '✓' : ''}
      </div>
      <div class="habit-info">
        <div class="habit-name">${escapeHtml(habit.name)}</div>
        <span class="habit-streak">🔥 ${habit.streak || 0} day streak</span>
        <span style="font-size:0.75rem;color:var(--text-muted);margin-left:8px;">
          Last: ${formatDate(habit.lastCompleted)}
        </span>
      </div>
      <div class="habit-actions">
        ${!isCompletedToday ? `
          <button class="btn btn-success btn-sm done-btn" data-id="${habit.id}" title="Mark done">
            ✓ Done
          </button>
        ` : `
          <span class="badge badge-green">✓ Done</span>
        `}
        <button class="btn btn-danger btn-sm delete-btn" data-id="${habit.id}" title="Delete habit">
          🗑
        </button>
      </div>
    `;

    container.appendChild(item);
  });

  // Wire up buttons
  container.querySelectorAll('.done-btn').forEach(btn => {
    const habit = habits.find(h => h.id === btn.dataset.id);
    btn.addEventListener('click', () => markHabitDone(habit));
  });

  container.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', () => deleteHabit(btn.dataset.id));
  });
}

// ─────────────────────────────────────────────
// ADD HABIT
// ─────────────────────────────────────────────
async function handleAddHabit(e) {
  e.preventDefault();
  const input = document.getElementById('habit-name-input');
  const name = input?.value.trim();

  if (!name) {
    showToast('Please enter a habit name.', 'error');
    return;
  }

  if (name.length > 100) {
    showToast('Habit name is too long (max 100 chars).', 'error');
    return;
  }

  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;

  try {
    await addDoc(collection(db, 'habits'), {
      userId: currentUser.uid,
      userEmail: currentUser.email,
      name: name,
      streak: 0,
      lastCompleted: null,
      createdAt: serverTimestamp()
    });

    if (input) input.value = '';
    showToast(`"${name}" habit added! 🎯`, 'success');
  } catch (err) {
    console.error('Add habit error:', err);
    showToast('Failed to add habit. Try again.', 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ─────────────────────────────────────────────
// MARK HABIT AS DONE (Streak Logic)
// ─────────────────────────────────────────────
async function markHabitDone(habit) {
  const today = getTodayStr();
  const yesterday = getYesterdayStr();

  try {
    // Prevent double-completing today
    if (habit.lastCompleted === today) {
      showToast('Already completed today! Come back tomorrow 😊', 'info');
      return;
    }

    // ── STREAK LOGIC ──
    // If completed yesterday → continue streak (+1)
    // Otherwise → reset streak to 1
    let newStreak;
    if (habit.lastCompleted === yesterday) {
      newStreak = (habit.streak || 0) + 1;
    } else {
      newStreak = 1; // streak broken or first time
    }

    // Update Firestore
    await updateDoc(doc(db, 'habits', habit.id), {
      streak: newStreak,
      lastCompleted: today
    });

    // ── SYNC GLOBAL MAX STREAK ──
    try {
      const userRef = doc(db, 'users', currentUser.uid);
      const userSnap = await getDoc(userRef);
      const currentMax = userSnap.exists() ? (userSnap.data().maxStreak || 0) : 0;

      if (newStreak > currentMax) {
        await updateDoc(userRef, { maxStreak: newStreak });
        console.log(`[Leaderboard] New personal best: ${newStreak}!`);
      }
    } catch (syncErr) {
      console.warn("Failed to sync maxStreak:", syncErr);
    }

    if (newStreak > 1) {
      showToast(`🔥 ${newStreak} day streak! Keep it up!`, 'success');
    } else {
      showToast('Habit completed! Streak started 🎯', 'success');
    }
    
    // Delighter
    playSound('sparkle');
    triggerHaptic(50);

    // ── MILESTONE DETECTION ──
    if (newStreak > 0) {
      if (newStreak % 30 === 0) {
        queueStreakEmail(habit, newStreak, 'monthly', currentUser);
      } else if (newStreak % 7 === 0) {
        queueStreakEmail(habit, newStreak, 'weekly', currentUser);
      }
    }

  } catch (err) {
    console.error('Mark done error:', err);
    showToast('Could not update habit. Try again.', 'error');
  }
}

// ─────────────────────────────────────────────
// DELETE HABIT
// ─────────────────────────────────────────────
async function deleteHabit(habitId) {
  if (!confirm('Delete this habit? This cannot be undone.')) return;

  try {
    await deleteDoc(doc(db, 'habits', habitId));
    showToast('Habit deleted.', 'info');
  } catch (err) {
    console.error('Delete error:', err);
    showToast('Could not delete habit.', 'error');
  }
}

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
function escapeHtml(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}
