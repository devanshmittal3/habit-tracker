// ===== utils.js =====
// Shared utility functions: toast notifications, loader, date helpers

// ─────────────────────────────────────────────
// TOAST NOTIFICATIONS
// ─────────────────────────────────────────────

let toastContainer = null;

function getToastContainer() {
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.className = 'toast-container';
    document.body.appendChild(toastContainer);
  }
  return toastContainer;
}

/**
 * Show a toast notification
 * @param {string} message - The message to display
 * @param {'success'|'error'|'info'} type - Type of toast
 * @param {number} duration - Duration in ms (default 3500)
 */
export function showToast(message, type = 'info', duration = 3500) {
  const container = getToastContainer();

  const icons = { success: '✅', error: '❌', info: 'ℹ️' };

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || 'ℹ️'}</span>
    <span class="toast-message">${message}</span>
  `;

  container.appendChild(toast);

  // Auto-remove after duration
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(40px)';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ─────────────────────────────────────────────
// LOADER OVERLAY
// ─────────────────────────────────────────────

let loaderEl = null;

function getLoader() {
  if (!loaderEl) {
    loaderEl = document.createElement('div');
    loaderEl.className = 'loader-overlay';
    loaderEl.innerHTML = '<div class="spinner"></div>';
    document.body.appendChild(loaderEl);
  }
  return loaderEl;
}

export function showLoader() {
  const loader = getLoader();
  loader.classList.remove('hidden');
}

export function hideLoader() {
  const loader = getLoader();
  loader.classList.add('hidden');
}

// ─────────────────────────────────────────────
// DATE HELPERS
// ─────────────────────────────────────────────

/**
 * Get today's date as YYYY-MM-DD string
 */
export function getTodayStr() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Get yesterday's date as YYYY-MM-DD string
 */
export function getYesterdayStr() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Format date string to readable format
 */
export function formatDate(dateStr) {
  if (!dateStr) return 'Never';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * Get last N days as array of YYYY-MM-DD strings
 */
export function getLastNDays(n) {
  const days = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    days.push(`${yyyy}-${mm}-${dd}`);
  }
  return days;
}

// ─────────────────────────────────────────────
// UI DELIGHTERS: SOUND, HAPTIC, CONFETTI
// ─────────────────────────────────────────────

let audioCtx;

/**
 * Play a synthesized UI sound
 * @param {'pop'|'success'|'sparkle'} type 
 */
export function playSound(type) {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    const now = audioCtx.currentTime;

    if (type === 'pop') {
      // More distinct pop
      osc.type = 'sine';
      osc.frequency.setValueAtTime(500, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.15);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'success') {
      // Cheerful "bing-bing"
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now); 
      osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.4); 
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (type === 'sparkle') {
      // High pitched sparkle
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2000, now);
      osc.frequency.exponentialRampToValueAtTime(4000, now + 0.1);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.1);
    }
  } catch (err) {
    console.warn("Audio feedback failed:", err);
  }
}

/**
 * Trigger haptic feedback (vibration)
 */
export function triggerHaptic(duration = 50) {
  if (window.navigator && window.navigator.vibrate) {
    window.navigator.vibrate(duration);
  }
}

/**
 * Fire confetti celebration
 */
export function fireConfetti() {
  if (window.confetti) {
    window.confetti({
      particleCount: 150,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#6366F1', '#A78BFA', '#10B981', '#F59E0B'],
      disableForReducedMotion: true
    });
  }
}

/**
 * Initialize global UI delighters (e.g., button click sounds)
 */
export function initDelighters() {
  // Resume audio context on first user interaction
  const unlockAudio = async () => {
    if (audioCtx && audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    document.removeEventListener('click', unlockAudio);
    document.removeEventListener('touchstart', unlockAudio);
  };
  document.addEventListener('click', unlockAudio);
  document.addEventListener('touchstart', unlockAudio);

  document.addEventListener('click', (e) => {
    const target = e.target.closest('button, a.btn, .habit-check, .nav-link, .db-action-row, .theme-toggle, .navbar-hamburger');
    if (target) {
      playSound('pop');
      if (!target.classList.contains('nav-link')) {
        triggerHaptic(20);
      }
    }
  }, true);
}

// ---------------------------------------------
// FORM VALIDATION
// ---------------------------------------------

/**
 * Show a form field error
 */
export function showFieldError(fieldId, message) {
  const field = document.getElementById(fieldId);
  const error = document.getElementById(fieldId + '-error');
  if (field) field.style.borderColor = '#DC2626';
  if (error) { error.textContent = message; error.classList.add('show'); }
}

/**
 * Clear all form errors
 */
export function clearFormErrors(formEl) {
  if (!formEl) return;
  formEl.querySelectorAll('.form-input').forEach(f => f.style.borderColor = '');
  formEl.querySelectorAll('.form-error').forEach(e => { e.textContent = ''; e.classList.remove('show'); });
}
