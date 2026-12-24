import { levels } from './levels.js'

export const storageKey = 'pikachu_adventure_progress_v1'

export function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    const progress = {}
    for (const { id } of levels) {
      const entry = saved?.[id]
      if (![1, 2, 3].includes(entry?.stars) || !Number.isSafeInteger(entry.score) || entry.score < 0) break
      progress[id] = { stars: entry.stars, score: entry.score }
    }
    return progress
  } catch {
    return {}
  }
}

export function record(progress, id, stars, score) {
  const best = progress[id]
  return { ...progress, [id]: {
    stars: Math.max(best?.stars ?? 0, stars), score: Math.max(best?.score ?? 0, score),
  } }
}

export function saveProgress(progress, id, stars, score) {
  let merged = loadProgress()
  for (const [key, entry] of Object.entries(progress)) {
    merged = record(merged, key, entry.stars, entry.score)
  }
  merged = record(merged, id, stars, score)
  try {
    localStorage.setItem(storageKey, JSON.stringify(merged))
    return { progress: merged, saved: true }
  } catch {
    return { progress: merged, saved: false }
  }
}
