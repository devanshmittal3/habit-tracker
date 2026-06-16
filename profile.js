import { requireAuth, logoutUser } from './auth.js';
import { showToast } from './utils.js';
import { updateProfile } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { db } from './firebase.js';
import { doc, setDoc, serverTimestamp, collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { sendMotivationEmail } from './emails.js';

let currentUser = null;

requireAuth((user) => {
  currentUser = user;

  document.getElementById('logout-btn')?.addEventListener('click', logoutUser);

  const nameEl = document.getElementById('profile-name');
  const nameInput = document.getElementById('name-input');
  const updateNameBtn = document.getElementById('update-name-btn');
  const emailEl = document.getElementById('profile-email');
  const uidEl = document.getElementById('profile-uid');
  const createdEl = document.getElementById('profile-created');
  const mainAvatar = document.getElementById('main-profile-img');

  if (nameEl) nameEl.textContent = user.displayName || user.email.split('@')[0];
  if (nameInput) nameInput.value = user.displayName || '';
  if (emailEl) emailEl.textContent = user.email;
  if (uidEl) uidEl.textContent = user.uid;
  if (createdEl && user.metadata && user.metadata.creationTime) {
    createdEl.textContent = new Date(user.metadata.creationTime).toLocaleString();
  }

  if (user.photoURL) {
    if (mainAvatar) mainAvatar.src = user.photoURL;
  }

  updateNameBtn?.addEventListener('click', async () => {
    const newName = nameInput.value.trim();
    if (!newName) {
      showToast('Name cannot be empty', 'error');
      return;
    }

    updateNameBtn.disabled = true;
    updateNameBtn.textContent = 'Updating...';

    try {
      await updateProfile(user, { displayName: newName });

      // Sync name to Firestore users collection
      await setDoc(doc(db, 'users', user.uid), {
        displayName: newName,
        updatedAt: serverTimestamp()
      }, { merge: true });

      if (nameEl) nameEl.textContent = newName;
      showToast('Profile name updated! ✨', 'success');
    } catch (err) {
      console.error('Update name error:', err);
      showToast('Failed to update name.', 'error');
    } finally {
      updateNameBtn.disabled = false;
      updateNameBtn.textContent = 'Update';
    }
  });

  document.getElementById('test-email-btn')?.addEventListener('click', async () => {
    const btn = document.getElementById('test-email-btn');
    btn.disabled = true;
    btn.textContent = 'Sending...';
    
    try {
      // Fetch user's habits for personalization
      const habitsRef = collection(db, 'habits');
      const q = query(habitsRef, where('userId', '==', user.uid));
      const snap = await getDocs(q);
      const habits = [];
      snap.forEach(doc => habits.push(doc.data()));

      await sendMotivationEmail(user, habits, 'NUDGE');
      showToast('Test email sent! Check your inbox 🚀', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to send test email.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '✉️ Send Test AI Motivation';
    }
  });

  document.getElementById('avatar-input')?.addEventListener('change', handleAvatarUpload);

  // ── NOTIFICATION LOGIC ──
  const notifBtn = document.getElementById('enable-notifications-btn');
  const testNotifBtn = document.getElementById('test-notification-btn');
  const notifStatus = document.getElementById('notif-status');

  if (notifBtn) {
    // Check current permission state
    if (Notification.permission === 'granted') {
      updateNotifUI('granted');
    }

    notifBtn.addEventListener('click', async () => {
      if (!('Notification' in window)) {
        showToast('This browser does not support notifications.', 'error');
        return;
      }

      notifBtn.disabled = true;
      notifBtn.textContent = 'Requesting...';

      try {
        const permission = await Notification.requestPermission();
        updateNotifUI(permission);
        
        if (permission === 'granted') {
          // Register Service Worker
          if ('serviceWorker' in navigator) {
            await navigator.serviceWorker.register('sw.js');
            showToast('Notifications enabled! 🔔', 'success');
          }
        } else {
          showToast('Permission denied.', 'error');
        }
      } catch (err) {
        console.error(err);
        showToast('Failed to enable notifications.', 'error');
      } finally {
        notifBtn.disabled = false;
      }
    });

    testNotifBtn?.addEventListener('click', async () => {
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.ready;
        registration.showNotification('HabitFlow', {
          body: 'Success! Your notifications are working perfectly. 🔥',
          icon: '/logo.png',
          badge: '/logo.png',
          vibrate: [100, 50, 100]
        });
        showToast('Test alert sent!', 'success');
      }
    });
  }

  function updateNotifUI(permission) {
    if (permission === 'granted') {
      if (notifBtn) {
        notifBtn.textContent = '✅ Notifications Enabled';
        notifBtn.classList.add('btn-success');
        notifBtn.disabled = true;
      }
      if (testNotifBtn) testNotifBtn.style.display = 'flex';
      if (notifStatus) notifStatus.textContent = 'Active on this device';
    } else if (permission === 'denied') {
      if (notifStatus) notifStatus.textContent = 'Blocked by browser settings';
    }
  }
});

async function handleAvatarUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!validTypes.includes(file.type)) {
    showToast('Please upload a JPG, PNG, or WEBP image', 'error');
    return;
  }

  const spinner = document.getElementById('upload-spinner');
  spinner.classList.add('active');

  try {
    const base64Data = await resizeImageToBase64(file, 800);

    // Save to Firestore 'users' collection
    await setDoc(doc(db, 'users', currentUser.uid), {
      photoURL: base64Data,
      updatedAt: serverTimestamp()
    }, { merge: true });

    // Also update LocalStorage so it's instant on current browser
    localStorage.setItem(`avatar_${currentUser.uid}`, base64Data);

    // Update the UI locally
    const mainAvatar = document.getElementById('main-profile-img');
    const navAvatar = document.getElementById('nav-user-avatar');

    if (mainAvatar) mainAvatar.src = base64Data;
    if (navAvatar) navAvatar.src = base64Data;

    showToast('Profile picture updated and saved to cloud! ☁️', 'success');
  } catch (err) {
    console.error('Avatar upload error:', err);
    showToast('Failed to save profile picture.', 'error');
  } finally {
    spinner.classList.remove('active');
    e.target.value = '';
  }
}

// Ensure the uploaded file fits the database natively via HTML Canvas compression
function resizeImageToBase64(file, maxSize) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxSize) {
            height = Math.round(height * (maxSize / width));
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = Math.round(width * (maxSize / height));
            height = maxSize;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        // Returns the Base64 representation of the image formatted to fit DB
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = reject;
      img.src = event.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
