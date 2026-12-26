// Tách các helper functions ra file riêng để tránh warning react-refresh
import { pikachuAudio } from '../utils/pikachuAudio';

// Helper to get all entries
export function getLeaderboardEntries() {
  try {
    return JSON.parse(localStorage.getItem('pikachu_leaderboard'))??{}
  } catch { return {} }
}

export function addLeaderboardEntry(category, name, score, time, look) {
  const all = getLeaderboardEntries();
  if (!all[category]) all[category] = [];
  all[category].push({ name: name.toUpperCase(), score, time, look });
  all[category].sort((a, b) => b.score !== a.score ? b.score - a.score : a.time - b.time);
  all[category] = all[category].slice(0, 10);
  localStorage.setItem('pikachu_leaderboard', JSON.stringify(all));
}

export function leaderboardNameExists(category, name) {
  const all = getLeaderboardEntries();
  if (!all[category]) return false;
  return all[category].some(e => e.name.trim().toUpperCase() === name.trim().toUpperCase());
}

export { pikachuAudio };
