import { ownCard, safeLook } from '../player/showcase.js'

// Helper to get all entries
export function getLeaderboardEntries() {
  try {
    return JSON.parse(localStorage.getItem('pikachu_leaderboard'))??{}
  } catch { return {} }
}

export function addLeaderboardEntry(category, name, score, time, look, runId) {
  const all = getLeaderboardEntries();
  if (!all[category]) all[category] = [];
  if (runId && all[category].some(row => row.runId === runId)) return
  all[category].push({ name: name.toUpperCase(), score, time, look, runId });
  all[category].sort((a, b) => b.score !== a.score ? b.score - a.score : a.time - b.time);
  all[category] = all[category].slice(0, 10);
  localStorage.setItem('pikachu_leaderboard', JSON.stringify(all));
}

export function leaderboardNameExists(category, name) {
  const all = getLeaderboardEntries();
  if (!all[category]) return false;
  return all[category].some(e => e.name.trim().toUpperCase() === name.trim().toUpperCase());
}

export function localRanking(saved, tab, info) {
  const named = (saved[tab] || []).map(row => ({ ...row, look: row.look ? safeLook(row.look) : null }))
  // Old rows have no run ID. Equal times and scores can be distinct plays.
  const namedIds = new Set(named.map(row => row.runId).filter(Boolean))
  const survival = ['overload', 'evolve', 'blitz'].includes(tab)
  const past = info.history.filter(r => r.mode === tab && !r.assist && !r.resumed &&
    !namedIds.has(r.id) && (r.win || survival) &&
    (tab !== 'daily' || (r.boardDay ?? r.day) === info.day))
    .map(r => ({ ...ownCard(info), name: tab === 'adventure' ? r.label : 'Bạn', score: r.score, time: r.time }))
  return [...named, ...past].sort((a,b) => b.score-a.score || a.time-b.time).slice(0,50)
}
