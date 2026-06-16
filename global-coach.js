import { getCoachResponse } from './ai.js';
import { playSound } from './utils.js';
import { db } from './firebase.js';
import { collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export function initGlobalAICoach(user) {
  if (!user) return;

  // 1. Inject HTML if not present
  if (!document.getElementById('ai-chat-wrapper')) {
    const wrapper = document.createElement('div');
    wrapper.id = 'ai-chat-wrapper';
    wrapper.className = 'ai-chat-wrapper';
    wrapper.innerHTML = `
      <div class="ai-chat-window" id="ai-chat-window">
        <div class="ai-chat-header">
          <div style="display:flex; align-items:center; gap:12px;">
            <div class="ai-chat-avatar">🤖</div>
            <div>
              <div style="font-weight:700; font-size:0.9rem;">HabitFlow AI</div>
              <div style="font-size:0.7rem; color:rgba(255,255,255,0.7);">Your Personal Coach</div>
            </div>
          </div>
          <button class="ai-chat-close" id="ai-chat-close">×</button>
        </div>
        <div class="ai-chat-messages" id="ai-chat-messages">
          <div class="ai-msg ai-msg-bot">
            Hello! I'm your AI Coach. How can I help you reach your goals today?
          </div>
        </div>
        <div class="ai-chat-input-area">
          <input type="text" id="ai-chat-input" placeholder="Ask your coach..." autocomplete="off">
          <button id="ai-chat-send">🚀</button>
        </div>
      </div>
      <button class="ai-chat-toggle" id="ai-chat-toggle" title="Talk to AI Coach">
        <span class="ai-toggle-icon">🤖</span>
        <span class="ai-toggle-text">AI Coach</span>
      </button>
    `;
    document.body.appendChild(wrapper);
  }

  // 2. Logic
  const toggle = document.getElementById('ai-chat-toggle');
  const windowEl = document.getElementById('ai-chat-window');
  const close = document.getElementById('ai-chat-close');
  const input = document.getElementById('ai-chat-input');
  const send = document.getElementById('ai-chat-send');
  const messages = document.getElementById('ai-chat-messages');

  if (!toggle || !windowEl) {
    console.warn("AI Coach components not found in DOM");
    return;
  }

  const toggleChat = (e) => {
    if (e) e.stopPropagation();
    
    // Check computed style if inline style is empty
    const currentDisplay = windowEl.style.display || window.getComputedStyle(windowEl).display;
    const isVisible = currentDisplay === 'flex';
    
    console.log("Toggling AI Coach. Currently visible:", isVisible);
    
    windowEl.style.display = isVisible ? 'none' : 'flex';
    
    if (!isVisible) {
      setTimeout(() => input?.focus(), 100);
      playSound('pop');
    }
  };

  toggle.addEventListener('click', toggleChat);
  close?.addEventListener('click', toggleChat);

  const addMessage = (text, type) => {
    const msg = document.createElement('div');
    msg.className = `ai-msg ai-msg-${type}`;
    msg.textContent = text;
    messages?.appendChild(msg);
    messages.scrollTop = messages.scrollHeight;
  };

  const getStats = async () => {
    try {
      const q = query(collection(db, 'habits'), where('userId', '==', user.uid));
      const snap = await getDocs(q);
      const habits = [];
      snap.forEach(d => habits.push(d.data()));
      
      const today = new Date().toISOString().split('T')[0];
      return {
        totalHabits: habits.length,
        completedToday: habits.filter(h => h.lastCompleted === today).length,
        highestStreak: Math.max(0, ...habits.map(h => h.streak || 0))
      };
    } catch (e) {
      return { totalHabits: 0, completedToday: 0, highestStreak: 0 };
    }
  };

  const handleSend = async () => {
    const text = input.value.trim();
    if (!text) return;

    addMessage(text, 'user');
    input.value = '';
    playSound('pop');

    // Bot typing...
    const botMsg = document.createElement('div');
    botMsg.className = 'ai-msg ai-msg-bot';
    botMsg.textContent = '...';
    messages.appendChild(botMsg);
    messages.scrollTop = messages.scrollHeight;

    try {
      const stats = await getStats();
      const response = await getCoachResponse(text, stats);
      botMsg.textContent = response;
      playSound('sparkle');
    } catch (err) {
      botMsg.textContent = "Sorry, I'm having trouble connecting right now. Please try again later.";
    }
    messages.scrollTop = messages.scrollHeight;
  };

  send?.addEventListener('click', handleSend);
  input?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSend();
  });
}
