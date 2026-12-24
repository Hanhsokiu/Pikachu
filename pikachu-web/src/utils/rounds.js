import {
  createMatrix, getConnectionPath, getPathLength, hasAvailableMoves,
  shuffleMatrix, decayTiles, spawnOverloadWave, getEmptyCellsCount, cleanseUnstableTiles,
} from './pikachuEngine.js'

export const difficulties = [
  { name: 'Dễ', size: 6, types: 5, seconds: 400, shuffles: 5, category: 'classic_easy' },
  { name: 'Trung bình', size: 10, types: 15, seconds: 300, shuffles: 3, category: 'classic_normal' },
  { name: 'Khó', size: 14, types: 21, seconds: 210, shuffles: 1, category: 'classic_hard' },
]

export function newRound(difficulty) {
  const overload = difficulty === 'overload'
  const spec = difficulties[difficulty]
  const side = overload ? 16 : spec.size + 2
  return {
    ...createMatrix(side, side, overload ? 1 : difficulty),
    overload, side, spec, score: 0, time: 0, selected: null, shuffled: 0, status: 'play',
    start: Date.now(), pausedAt: 0, lastMatch: 0, pressure: 100, combo: 0, wave: 16, waves: 0,
    remaining: (side - 2) ** 2, shuffles: spec?.shuffles, freeze: 0,
    infection: { nextInfectionStartTime: 0, nextInfectionReplenishTime: 0 },
  }
}

const clone = grid => grid.map(row => [...row])
function copyBoard(g) {
  return { ...g, matrix: clone(g.matrix), specialType: clone(g.specialType), spawnTime: clone(g.spawnTime) }
}

export function resume(g, now) {
  if (g.status !== 'pause') return g
  const delta = now - g.pausedAt
  const shift = t => t ? t + delta : 0
  return {
    ...g, status: 'play', start: g.start + delta, pausedAt: 0,
    spawnTime: g.spawnTime.map(row => row.map(shift)),
    infection: {
      nextInfectionStartTime: shift(g.infection.nextInfectionStartTime),
      nextInfectionReplenishTime: shift(g.infection.nextInfectionReplenishTime),
    },
  }
}

// interval, spawned pairs, corruption age, idle threshold, idle penalty,
// drain per tick, infection spread interval, concurrent infection clusters
function waveRules(time) {
  if (time <= 90) return [16, 2, 90, 10, 1, time % 2 ? 0 : 1, 18, 1]
  if (time <= 180) return [12, 3, 70, 8, 2, 1, 14, 2]
  return [8, 4, 50, 6, 3, 2, 10, 2]
}

function tickReactor(g) {
  const { matrix, specialType, spawnTime, side, time } = g
  const [interval, count, age, idle, penalty, drain, spread, clusters] = waveRules(time)
  const now = g.start + time * 1000
  if (g.freeze) g.freeze--
  else {
    let loss = Math.floor(time - g.lastMatch / 1000) > idle ? penalty : drain
    for (let r = 1; r < side - 1; r++) {
      for (let c = 1; c < side - 1; c++) {
        if (matrix[r][c] && specialType[r][c] === 4) {
          const elapsed = now - spawnTime[r][c]
          loss += elapsed < 10000 ? 1 : elapsed < 20000 ? 3 : 6
        }
      }
    }
    g.pressure = Math.max(0, g.pressure - loss)
    if (!g.pressure) { g.status = 'lost'; return }
    g.infection = decayTiles(matrix, specialType, spawnTime, age, spread, clusters, g.infection, side, side, now)
  }
  if (getEmptyCellsCount(matrix, side, side) >= 24 && --g.wave <= 0) {
    if (spawnOverloadWave(matrix, specialType, spawnTime, count, side, side)) g.waves++
    g.wave = interval
    g.remaining = (side - 2) ** 2 - getEmptyCellsCount(matrix, side, side)
  }
}

// Absolute active time also governs clicks between timer callbacks.
export function advance(g, now) {
  if (g.status !== 'play') return g
  const elapsed = Math.floor((now - g.start) / 1000)
  const expired = g.combo && now - g.start - g.lastMatch > 3000
  if (elapsed <= g.time) return expired ? { ...g, combo: 0 } : g
  if (!g.overload) {
    const limit = g.spec.seconds
    return { ...g, time: Math.min(limit, elapsed), status: elapsed >= limit ? 'lost' : 'play' }
  }
  const next = copyBoard(g)
  if (expired) next.combo = 0
  while (next.time < elapsed && next.status === 'play') {
    next.time++
    tickReactor(next)
  }
  return next
}

function clear(g, {r,c}) {
  g.matrix[r][c] = g.specialType[r][c] = g.spawnTime[r][c] = 0
  g.remaining--
}

function detonate(g, point) {
  for (let r = point.r - 1; r <= point.r + 1; r++) {
    for (let c = point.c - 1; c <= point.c + 1; c++) {
      if (g.matrix[r][c]) { clear(g, {r,c}); g.score += 5 }
    }
  }
}

export function shuffleClassic(g) {
  if (g.overload || !g.shuffles || g.status !== 'play') return g
  const matrix = clone(g.matrix)
  shuffleMatrix(matrix, g.side, g.side)
  return { ...g, matrix, selected: null, shuffled: g.shuffled + 1, shuffles: g.shuffles - 1 }
}

export function selectTile(game, r, c, now) {
  const g = advance(game, now)
  if (g.status !== 'play' || !g.matrix[r][c]) return { game: g }
  const a = g.selected
  const b = { r, c }
  if (!a || (a.r === r && a.c === c)) return { game: { ...g, selected: a ? null : b } }
  const path = getConnectionPath(g.matrix, g.side, g.side, a, b)
  if (!path.length) {
    const pressure = g.overload ? Math.max(0, g.pressure - 3) : g.pressure
    return { game: { ...g, selected: null, pressure, status: pressure ? 'play' : 'lost',
      score: g.overload ? g.score : Math.max(0, g.score - 5) }, effect: { wrong: [a,b] } }
  }
  const next = copyBoard(g)
  next.selected = null
  const points = [a, b]
  const types = points.map(p => g.specialType[p.r][p.c])
  const bombs = points.filter((_, i) => types[i] === 2)
  for (const p of points) clear(next, p)
  if (g.overload) {
    next.lastMatch = now - g.start
    next.combo = g.combo + 1
    const long = getPathLength(path) > 4
    next.score += (long ? 20 : 10) * Math.min(5, next.combo)
    let recovery = next.combo > 1 ? 8 : long ? 5 : 3
    if (types.includes(1)) {
      next.score += 30
      recovery = 15
      cleanseUnstableTiles(next.matrix, next.specialType, next.spawnTime, g.side, g.side)
    }
    if (types.includes(3)) next.freeze = 5
    if (types.includes(4)) { next.score -= 15; recovery = -15 }
    for (const bomb of bombs) detonate(next, bomb)
    if (!next.freeze) next.pressure = Math.max(0, Math.min(100, g.pressure + recovery))
    if (!next.pressure) next.status = 'lost'
    if (!next.remaining) next.wave = 1
  } else {
    next.score += 10
    if (!next.remaining) next.status = 'won'
  }
  if (next.remaining && !hasAvailableMoves(next.matrix, g.side, g.side)) {
    shuffleMatrix(next.matrix, g.side, g.side)
    next.shuffled++
  }
  return { game: next, effect: { path, bombs, types, points, score: next.score - g.score } }
}
