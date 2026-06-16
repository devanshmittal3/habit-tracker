// ===== leaderboard.js =====
import { db } from './firebase.js';
import { 
  collection, query, orderBy, limit, onSnapshot 
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const leaderboardBody = document.getElementById('leaderboard-body');

function initLeaderboard() {
  const usersRef = collection(db, 'users');
  // Query top 20 users by maxStreak
  const q = query(usersRef, orderBy('maxStreak', 'desc'), limit(20));

  onSnapshot(q, (snapshot) => {
    leaderboardBody.innerHTML = '';
    
    if (snapshot.empty) {
      leaderboardBody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px;">No data yet. Be the first!</td></tr>';
      return;
    }

    let rank = 1;
    snapshot.forEach(doc => {
      const data = doc.data();
      const streak = data.maxStreak || 0;
      const email = data.email || 'Anonymous';
      const name = email.split('@')[0];
      const avatar = data.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${doc.id}`;

      const row = document.createElement('tr');
      row.className = 'lb-row';
      
      let rankClass = '';
      let rankIcon = rank;
      if (rank === 1) { rankClass = 'lb-rank-1'; rankIcon = '🥇'; }
      else if (rank === 2) { rankClass = 'lb-rank-2'; rankIcon = '🥈'; }
      else if (rank === 3) { rankClass = 'lb-rank-3'; rankIcon = '🥉'; }

      row.innerHTML = `
        <td class="lb-cell lb-rank ${rankClass}">${rankIcon}</td>
        <td class="lb-cell">
          <div class="lb-user">
            <img src="${avatar}" class="lb-avatar" alt="Avatar" onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23666\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'><path d=\'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2\'></path><circle cx=\'12\' cy=\'7\' r=\'4\'></circle></svg>'">
            <span class="lb-name">${name}</span>
          </div>
        </td>
        <td class="lb-cell lb-streak">🔥 ${streak} Days</td>
      `;
      leaderboardBody.appendChild(row);
      rank++;
    });
  }, (err) => {
    console.error("Leaderboard load error:", err);
    leaderboardBody.innerHTML = '<tr><td colspan="3" style="text-align:center; color:red; padding:20px;">Failed to load leaderboard.</td></tr>';
  });
}

// Start
initLeaderboard();
