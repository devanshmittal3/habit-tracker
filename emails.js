import emailjs from 'https://cdn.jsdelivr.net/npm/@emailjs/browser@4/+esm';
import { showToast } from './utils.js';

/**
 * CONFIGURATION: Replace these with your keys from the EmailJS Dashboard
 * URL: https://dashboard.emailjs.com/
 */
const EMAILJS_SERVICE_ID = "service_n4ly6hs"; 
const EMAILJS_TEMPLATE_ID = "template_qdr3m99";
const EMAILJS_PUBLIC_KEY = "ewL4GIAk2Y8ux79nU";

// Initialize the EmailJS SDK
emailjs.init(EMAILJS_PUBLIC_KEY);

/**
 * Sends a milestone email via EmailJS. 
 * This replaces the previous Firestore logic to keep the app 100% free (Spark plan).
 */
export async function queueStreakEmail(habit, streak, type, user) {
  if (!user || !user.email) return;

  const isMonthly = type === 'monthly';
  const unit = isMonthly ? 'month' : 'week';
  const count = isMonthly ? (streak / 30) : (streak / 7);
  
  // These variables must match the keys in your EmailJS Template (e.g., {{habit_name}})
  const templateParams = {
    email: user.email,     // Match for user dashboard {{email}}
    to_email: user.email,  // Match for standard {{to_email}}
    user_name: user.displayName || user.email.split('@')[0],
    habit_name: habit.name,
    streak_count: streak,
    streak_type: isMonthly ? 'Monthly' : 'Weekly',
    milestone_text: `${count} ${unit}${count > 1 ? 's' : ''}`,
    subject: `🔥 ${streak}-Day Streak Reached! [${habit.name}]`,
    logo_url: "https://habit-tracker-7ce53.web.app/logo.png",
    app_url: "https://habit-tracker-7ce53.web.app/dashboard.html"
  };

  try {
    console.log(`[EmailJS] Attempting to send ${type} email to ${user.email}...`);
    console.log(`[EmailJS] Using Service ID: ${EMAILJS_SERVICE_ID}`);
    console.log(`[EmailJS] Using Template ID: ${EMAILJS_TEMPLATE_ID}`);
    
    const response = await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, templateParams);
    
    console.log('[EmailJS] Success!', response.status, response.text);
    
    // Special milestone toast for immediate feedback
    showToast(`🏆 ${isMonthly ? 'Monthly' : 'Weekly'} Milestone reached! Email sent! ✨`, 'success', 5000);
    
  } catch (err) {
    console.error('[EmailJS] Delivery failed!', err);
    showToast('Failed to send email. Check browser console for errors.', 'error');
  }
}

/**
 * Sends an AI-powered personalized motivation email.
 * This simulates a "Coach" giving personalized feedback.
 */
export async function sendMotivationEmail(user, habits, type) {
  if (!user || !user.email) return;

  const name = user.displayName || user.email.split('@')[0];
  const lastHabit = habits[0] ? habits[0].name : "your habits";
  
  // Dynamic Content Engine (Simulated AI)
  const templates = {
    'GUILT': {
      subject: `⚠️ ${name}, your progress is at risk!`,
      text: `Hey ${name}, we noticed you haven't checked off your habits today. Your consistency with "${lastHabit}" is what makes you better every day. Don't let laziness win — take 2 minutes to mark it done before your streak resets! 😤`
    },
    'GLORY': {
      subject: `🏆 Absolute Legend! [HabitFlow]`,
      text: `Unstoppable, ${name}! You are crushing your goals. With "${lastHabit}" being tracked so consistently, you're ahead of 90% of other users. Keep that fire burning! 🔥`
    },
    'NUDGE': {
      subject: `🌱 A quick nudge for ${name}`,
      text: `Small wins every day lead to massive transformations. You've already done the hard part by starting. Just one more check-in to keep the momentum alive! 🚀`
    }
  };

  const content = templates[type] || templates['NUDGE'];

  const templateParams = {
    to_email: user.email,
    user_name: name,
    subject: content.subject,
    milestone_text: content.text, // Reusing the same template field
    habit_name: lastHabit,
    streak_count: "daily update",
    logo_url: "https://habit-tracker-7ce53.web.app/logo.png",
    app_url: "https://habit-tracker-7ce53.web.app/dashboard.html"
  };

  try {
    console.log(`[AI-Coach] Sending ${type} motivation to ${user.email}...`);
    await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, templateParams);
    console.log('[AI-Coach] Message delivered! ✨');
  } catch (err) {
    console.error('[AI-Coach] Delivery failed!', err);
  }
}
