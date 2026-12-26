import {
  createMatrix, getConnectionPath, getPathLength, hasAvailableMoves,
  shuffleMatrix, decayTiles, spawnOverloadWave, getEmptyCellsCount, cleanseUnstableTiles,
} from './pikachuEngine.js'

import { randomSource } from '../adventure/board.js'

export const dayNumber = (ms = Date.now()) => Math.floor((ms + 7*3600000) / 86400000)
export const dailySeed = day => (Math.imul(day,2654435761) ^ 752309) >>> 0
export const difficulties = [
  { name: 'Thư giãn', size: 6, types: 5, seconds: 400, shuffles: 5, category: 'classic_relax' },
  { name: 'Dễ', size: 8, types: 9, seconds: 330, shuffles: 4, category: 'classic_easy' },
  { name: 'Trung bình', size: 10, types: 15, seconds: 300, shuffles: 3, category: 'classic_normal' },
  { name: 'Khó', size: 12, types: 18, seconds: 260, shuffles: 2, category: 'classic_advanced' },
  { name: 'Chuyên gia', size: 14, types: 21, seconds: 210, shuffles: 1, category: 'classic_hard' },
]

export const modes = {
  zen: {name:'Zen',size:8,types:8,seconds:Infinity,shuffles:Infinity,category:'zen'},
  blitz: {name:'Blitz',size:8,types:9,seconds:60,shuffles:2,category:'blitz'},
  daily: {name:'Hôm nay',size:8,types:12,seconds:120,shuffles:0,category:'daily'},
  duel: {name:'Đấu đôi',size:8,types:10,seconds:120,shuffles:0,category:'duel'},
}
export const powers = [['Khiên','Chặn hao hụt mỗi 6 giây'],['Băng','Cộng 2 giây đóng băng'],['Điện','Thêm 20% điểm nối'],['Bom','Nhân đôi điểm nổ'],['Hồi sức','Hồi thêm 3% mỗi cặp sạch']]
export function choices(g) {
  return [0,1,2].map(i=>(g.upgrades.length*3+i)%powers.length)
}
export function upgrade(g,index,now) {
  if (g.status !== 'power' || !choices(g).includes(index)) return g
  return resume({...g,status:'pause',upgrades:[...g.upgrades,index]},now)
}
const stack = (g,id) => g.upgrades.filter(i=>i===id).length
export function newRound(difficulty, seed, now = Date.now()) {
  const overload = ['overload','evolve'].includes(difficulty)
  const spec = modes[difficulty] ?? difficulties[difficulty]
  const side = overload ? (difficulty==='evolve'?12:16) : spec.size + 2
  const day = dayNumber(now)
  seed ??= difficulty==='daily' ? dailySeed(day) : Math.floor(Math.random()*4294967296)
  return {
    ...createMatrix(side,side,1,randomSource(seed),now,spec?.types),
    day,seed,difficulty,upgrades:[],matched:0,peak:0,fever:0,
    overload, side, spec, score: 0, time: 0, selected: null, shuffled: 0, status: 'play',
    start: now, pausedAt: 0, lastMatch: 0, pressure: 100, combo: 0, wave: 16, waves: 0,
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
  if (time <= 180) {
    const step=Math.floor((time-90)/30)
    return [15-step,3,85-5*step,9-Math.floor(step/2),2,1,17-step,2]
  }
  if(time<=210)return [10,4,60,7,2,time%2?1:2,12,2]
  return [8, 4, 50, 6, 3, 2, 10, 2]
}

function tickReactor(g) {
  const { matrix, specialType, spawnTime, side, time } = g
  const [interval, count, age, idle, penalty, drain, spread, clusters] = waveRules(time)
  const now = g.start + time * 1000
  if (g.freeze) g.freeze--
  else if (g.remaining) {
    let loss = Math.floor(time - g.lastMatch / 1000) > idle ? penalty : drain
    for (let r = 1; r < side - 1; r++) {
      for (let c = 1; c < side - 1; c++) {
        if (matrix[r][c] && specialType[r][c] === 4) {
          const elapsed = now - spawnTime[r][c]
          loss += elapsed < 10000 ? 1 : elapsed < 20000 ? 3 : 6
        }
      }
    }
    g.pressure = Math.max(0, g.pressure - (stack(g,0) && time % Math.max(2,7-stack(g,0))===0 ? 0 : loss))
    if (!g.pressure) { g.status = 'lost'; return }
    g.infection = decayTiles(matrix, specialType, spawnTime, age, spread, clusters, g.infection, side, side, now,randomSource(g.seed+time))
  }
  if (getEmptyCellsCount(matrix, side, side) >= 24 && --g.wave <= 0) {
    if (spawnOverloadWave(matrix, specialType, spawnTime, count, side, side,now,randomSource(g.seed+time*13))) g.waves++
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
    return { ...g, combo: expired ? 0 : g.combo, time: Math.min(limit, elapsed), status: elapsed >= limit ? 'lost' : 'play' }
  }
  const next = copyBoard(g)
  if (expired) next.combo = 0
  while (next.time < elapsed && next.status === 'play') {
    next.time++
    tickReactor(next)
    if (next.status==='play' && g.difficulty==='evolve' && next.time%60===0) {
      next.status='power'
      next.pausedAt=next.start+next.time*1000
    }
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
      if (g.matrix[r][c]) { clear(g, {r,c}); g.score += 5*(1+stack(g,3)) }
    }
  }
}

// A blast can leave only singletons. Give one exposed tile a plain neighbour
// without changing the wave clock, scoring a match or rerolling special tiles.
function restoreMove(g, now) {
  const { matrix, side } = g
  if (hasAvailableMoves(matrix, side, side)) return
  if (shuffleMatrix(matrix, side, side, randomSource(g.seed + g.shuffled + 1))) {
    g.shuffled++
    return
  }
  if (!g.overload) return
  for (let r = 1; r < side - 1; r++) for (let c = 1; c < side - 1; c++) {
    if (!matrix[r][c]) continue
    for (const [y,x] of [[r,c+1],[r,c-1],[r+1,c],[r-1,c]]) {
      if (x < 1 || y < 1 || x >= side-1 || y >= side-1 || matrix[y][x]) continue
      matrix[y][x] = matrix[r][c]
      g.specialType[y][x] = 0
      g.spawnTime[y][x] = now
      g.remaining++
      return
    }
  }
}

export function shuffleClassic(g) {
  if (g.overload || !g.shuffles || g.status !== 'play') return g
  const matrix = clone(g.matrix)
  shuffleMatrix(matrix, g.side, g.side, randomSource(g.seed+g.shuffled+1))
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
      combo: g.difficulty==='blitz' ? 0 : g.combo, score: g.overload || g.difficulty==='zen' ? g.score : Math.max(0, g.score - 5) }, effect: { wrong: [a,b] } }
  }
  const next = copyBoard(g)
  next.selected = null
  next.matched++
  const points = [a, b]
  const types = points.map(p => g.specialType[p.r][p.c])
  const bombs = points.filter((_, i) => types[i] === 2)
  for (const p of points) clear(next, p)
  if (g.overload) {
    next.lastMatch = now - g.start
    next.combo = g.combo + 1
    const long = getPathLength(path) > 4
    next.score += (long ? 20 : 10) * Math.min(5, next.combo) * (5 + stack(g,2))/5
    let recovery = next.combo > 1 ? 8 : long ? 5 : 3
    if (types.includes(1)) {
      next.score += 30
      recovery = 15
      cleanseUnstableTiles(next.matrix, next.specialType, next.spawnTime, g.side, g.side,now)
    }
    if (recovery>0) recovery+=3*stack(g,4)
    if (types.includes(3)) next.freeze = 5+2*stack(g,1)
    if (types.includes(4)) { next.score -= 15; recovery = -15 }
    for (const bomb of bombs) detonate(next, bomb)
    if (!next.freeze) next.pressure = Math.max(0, Math.min(100, g.pressure + recovery))
    if (!next.pressure) next.status = 'lost'
    if (!next.remaining) next.wave = 1
  } else {
    if (g.difficulty==='blitz') {
      next.combo++
      next.lastMatch=now-g.start
      if (next.combo%5===0) {
        next.fever=g.time+7
        next.spec={...g.spec,seconds:Math.min(90,g.spec.seconds+2)}
      }
      next.score+=10*Math.min(next.combo,5)*(next.fever>g.time?2:1)
    } else next.score += 10
    if (!next.remaining) next.status = 'won'
  }
  next.peak=Math.max(g.peak,next.combo)
  if (next.status==='won' && g.difficulty==='blitz') {
    Object.assign(next, createMatrix(g.side,g.side,1,randomSource(g.seed+next.matched),now,g.spec.types),
      {status:'play',remaining:g.spec.size**2,shuffled:next.shuffled+1})
  }
  if (next.status === 'play' && next.remaining) restoreMove(next, now)
  return { game: next, effect: { path, bombs, types, points, score: next.score - g.score } }
}
