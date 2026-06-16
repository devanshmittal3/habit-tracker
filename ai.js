// ===== ai.js =====
import { OPENAI_API_KEY } from './api-keys.js';

const OPENAI_URL = "https://openrouter.ai/api/v1/chat/completions";

/**
 * General function to call AI (OpenAI or OpenRouter)
 */
async function callOpenAI(prompt) {
  if (!OPENAI_API_KEY || OPENAI_API_KEY.startsWith("PASTE")) {
    throw new Error("Missing AI API Key. Please add it to api-keys.js");
  }

  const response = await fetch(OPENAI_URL, {
    method: "POST",
    headers: { 
      "Content-Type": "application/json",
      "Authorization": `Bearer ${OPENAI_API_KEY}`,
      "HTTP-Referer": window.location.origin, // Required for OpenRouter
      "X-Title": "HabitFlow AI" // Required for OpenRouter
    },
    body: JSON.stringify({
      model: "openai/gpt-4o-mini", // OpenRouter model name format
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7
    })
  });

  const data = await response.json();
  if (data.error) throw new Error(data.error.message);
  
  return data.choices[0].message.content;
}

/**
 * AI Habit Generator
 */
export async function generateHabits(goal) {
  const prompt = `You are a habit coach. Suggest 4 habits for the goal: "${goal}". 
  Return ONLY a JSON array of strings: ["Habit 1", "Habit 2", "Habit 3", "Habit 4"]. 
  No extra text.`;

  const result = await callOpenAI(prompt);
  try {
    const cleanJson = result.replace(/```json|```/g, "").trim();
    return JSON.parse(cleanJson);
  } catch (e) {
    return [];
  }
}

/**
 * AI Habit Coach Chat
 */
export async function getCoachResponse(message, userStats) {
  const statsSummary = `Habits: ${userStats.totalHabits}, Done Today: ${userStats.completedToday}, Top Streak: ${userStats.highestStreak}.`;
  
  const prompt = `You are HabitFlow AI. Stats: ${statsSummary}. 
  User says: "${message}". 
  Give a short (max 2-3 sentences), motivating coaching response.`;

  return await callOpenAI(prompt);
}

