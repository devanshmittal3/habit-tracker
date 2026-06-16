# 🔥 HabitFlow — Habit Tracker with Streak System

A clean, modern habit tracking web app built with HTML, CSS, JavaScript, and Firebase.

---

## 🚀 Setup Instructions

### 1. Create a Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click **"Add project"** → name it → create
3. In your project, go to **Project Settings → General**
4. Under "Your apps", click **"Add app" → Web (</>)**
5. Copy the `firebaseConfig` object

### 2. Enable Firebase Services

**Authentication:**
- Go to **Authentication → Sign-in method**
- Enable **Email/Password**

**Firestore Database:**
- Go to **Firestore Database → Create database**
- Start in **test mode** (for development)

**Firestore Security Rules (for production):**
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /habits/{habitId} {
      allow read, write: if request.auth != null && request.auth.uid == resource.data.userId;
      allow create: if request.auth != null && request.auth.uid == request.resource.data.userId;
    }
  }
}
```

### 3. Add Your Firebase Config

Open `js/firebase.js` and replace the placeholder config:

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

### 4. Run the App

**Option A: Live Server (VS Code)**
- Install the "Live Server" extension
- Right-click `index.html` → "Open with Live Server"

**Option B: Firebase Hosting**
```bash
npm install -g firebase-tools
firebase login
firebase init hosting
firebase deploy
```

> ⚠️ **Important**: The app uses ES6 modules (`type="module"`), so it **must** be served from a local server (not opened directly as a file://). Use Live Server or any HTTP server.

---

## 📁 Project Structure

```
habit-tracker/
├── index.html          # Home / Landing page
├── login.html          # Login page
├── register.html       # Registration page
├── dashboard.html      # User dashboard with stats
├── habits.html         # Habit management
├── progress.html       # Charts & progress
├── firebase.json       # Firebase hosting config
│
├── css/
│   └── style.css       # All styles (light + dark mode)
│
└── js/
    ├── firebase.js     # Firebase init & exports
    ├── auth.js         # Auth: login, register, logout
    ├── dashboard.js    # Dashboard stats
    ├── habits.js       # CRUD + streak logic
    ├── progress.js     # Chart.js charts
    ├── theme.js        # Dark/light mode toggle
    └── utils.js        # Toast, loader, date helpers
```

---

## 🔥 Streak Logic

| Scenario | Result |
|---|---|
| Complete today (first time) | Streak = 1 |
| Complete today (completed yesterday) | Streak = streak + 1 |
| Complete today (missed yesterday) | Streak resets to 1 |
| Already completed today | No change, shows info toast |

---

## 🎨 Features

- ✅ Email/password authentication
- ✅ Add, delete, complete habits
- ✅ Streak system with reset logic
- ✅ Real-time Firestore sync
- ✅ Daily completion bar chart (Chart.js)
- ✅ Top habits streak chart
- ✅ Dark/light mode with localStorage
- ✅ Toast notifications
- ✅ Loading spinner
- ✅ Form validation
- ✅ Empty state messages
- ✅ Mobile responsive design
- ✅ User data isolation (by uid)

---

## 🛠 Tech Stack

| Technology | Purpose |
|---|---|
| HTML/CSS/JS | Frontend |
| Firebase Auth | Authentication |
| Cloud Firestore | Database |
| Chart.js | Charts |
| Firebase Hosting | Deployment |
