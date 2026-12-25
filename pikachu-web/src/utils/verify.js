// Shared by tests and the Supabase Edge Function. Never trust submitted scores.
import {
  advance,
  dailySeed,
  dayNumber,
  difficulties,
  newRound,
  selectTile,
  shuffleClassic,
  upgrade,
} from './rounds.js'
import { levels } from '../adventure/levels.js'
import { reduceGame, start } from '../adventure/game.js'

function requireValid(ok) {
  if (!ok) throw Error('Invalid play record')
}
export function validStart({ mode, seed, level, variant }, now) {
  if (mode === 'adventure') {
    return Number.isInteger(level) && !!levels[level - 1] && Number.isSafeInteger(variant) && variant >= 0
  }
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) return false
  if (mode === 'daily') return seed === dailySeed(dayNumber(now))
  return ['blitz', 'overload', 'duel', 'evolve'].includes(mode) ||
    (Number.isInteger(mode) && !!difficulties[mode])
}
export function verifyDuel(seed, events, duration) {
  requireValid(Number.isInteger(seed) && duration <= 120000)
  if (duration === 120000 && Array.isArray(events) && !events.length) return { pairs: 0, score: 0 }
  return replay({ mode: 'duel', seed }, events, duration, true)
}

export function verify(ticket, events, duration) {
  return replay(ticket, events, duration, false)
}

function replay(ticket, events, duration, duel) {
  const { mode, seed, level, variant } = ticket
  requireValid(Array.isArray(events) && events.length > 0 && events.length <= 2500)
  requireValid(Number.isSafeInteger(duration) && duration > 0 && duration <= 3600000)
  const adventure = mode === 'adventure'
  const origin = 1000000
  let g = adventure
    ? reduceGame(start(levels[level - 1], variant), { type: 'play', now: 0 })
    : newRound(mode, seed, origin)
  let prev = 0
  for (const event of events) {
    requireValid(Array.isArray(event) && event.length === 3 && event.every(Number.isSafeInteger))
    const [ms, r, c] = event
    requireValid(ms >= prev && ms <= duration)
    prev = ms
    if (adventure) {
      g = reduceGame(g, { type: 'tick', now: ms })
      requireValid(g.phase === 'playing' && !g.pending && r >= -2 && r < g.cells.length)
      g = reduceGame(g, { type: r === -2 ? 'hint' : r === -1 ? 'shuffle' : 'cell', index: r, now: ms })
    } else {
      const now = ms + origin
      g = advance(g, now)
      if (r === -2) {
        requireValid(g.status === 'power' && now === g.pausedAt)
        g = upgrade(g, c, now)
        requireValid(g.status === 'play')
      } else {
        requireValid(g.status === 'play')
        if (r === -1) {
          requireValid(!g.overload && g.shuffles > 0)
          g = shuffleClassic(g)
        } else {
          requireValid(r > 0 && c > 0 && r < g.side - 1 && c < g.side - 1)
          g = selectTile(g, r, c, now).game
        }
      }
    }
  }
  if (adventure) {
    g = reduceGame(g, { type: 'tick', now: duration })
    requireValid(g.phase === 'won' && duration >= g.matched * 260)
    return { category: 'adventure', score: g.score, elapsed_ms: duration }
  }
  g = advance(g, origin + duration)
  if (duel) {
    requireValid(duration >= g.matched * 110 && (g.status === 'won' ||
      (duration === 120000 && g.status === 'lost')))
    return { pairs: g.matched, score: g.score }
  }
  requireValid(
    g.matched > 0 && duration >= g.matched * 110 &&
      (g.status === 'won' || ((g.overload || mode === 'blitz') && g.status === 'lost')),
  )
  return { category: g.spec?.category ?? mode, score: Math.max(0, g.score), elapsed_ms: duration }
}
