import { makeBoard, moves, rearrange, removePair, routes } from './board.js'
import boards from './boards.json' with { type: 'json' }

export function start(level, variant = 0) {
  const group = boards[level.id - 1]
  const entry = group[variant % group.length]
  return {
    level, cells: makeBoard(level, entry), seed: entry.seed, phase: 'ready',
    score: 0, matched: 0, hints: level.hints, shuffles: level.shuffles,
    left: level.seconds * 1000, elapsed: 0, lastMatch: -Infinity,
    streak: 0, bonus: false, selection: null, hint: null, pending: null,
    message: '', wrong: [], rescues: 0, soundId: 0,
  }
}

export function starGoal(level) {
  return level.boss ? 30 : level.difficulty >= 7 ? 35 : 40
}

export function rate(game) {
  if (game.phase !== 'won') return 0
  if (game.assist) return 1
  if (game.left >= game.level.seconds * starGoal(game.level) * 10 && game.hints === game.level.hints) return 3
  return game.left >= game.level.seconds * 200 ? 2 : 1
}

function feedback(g, sound, message = '') {
  return { ...g, soundId: g.soundId + 1, sound, message, messageUntil: g.elapsed + 1700 }
}

function swap(g, forced) {
  const seed = g.seed + 1
  const cells = rearrange(g.cells, g.level, seed)
  if (!forced && !cells.some((cell, i) => cell && cell.face !== g.cells[i].face)) {
    return feedback(g, 'click', 'Chỉ còn một loại hình')
  }
  const freed = cells.some((cell, i) => g.cells[i]?.lock && !cell.lock)
  return feedback({
    ...g, seed, cells, selection: null, hint: null, wrong: [],
    shuffles: g.shuffles - Number(!forced), rescues: g.rescues + Number(forced),
    lastMatch: forced ? g.lastMatch : -Infinity, streak: forced ? g.streak : 0,
  }, 'shuffle', !forced ? 'Đã đảo ô' : freed ? 'Hết nước · Đã mở khóa và đảo miễn phí' : 'Hết nước · Tự đảo miễn phí')
}

function finishPair(g) {
  const { a, b } = g.pending
  const cells = removePair(g.cells, g.level, g.matched, a, b)
  const next = { ...g, cells, matched: g.matched + 1, pending: null }
  if (next.matched === g.level.pairs) {
    return feedback({ ...next, phase: 'won', score: next.score + 5 * Math.floor(g.left / 1000) }, 'win')
  }
  return moves(cells, g.level, true).length ? next : swap(next, true)
}

// Use one monotonic clock for input and ticks. Freeze only the brief interval
// where input is blocked to display a successful connection.
function advance(g, now) {
  const delta = Math.max(0, now - g.at)
  let dt = delta
  if (g.pending) {
    if (delta < g.pending.delay) {
      return { ...g, at: now, pending: { ...g.pending, delay: g.pending.delay - delta } }
    }
    dt -= g.pending.delay
    g = finishPair(g)
    if (g.phase === 'won') return g
  }
  const left = Math.max(0, g.left - dt)
  const elapsed = g.elapsed + dt
  const next = { ...g, left, elapsed, at: now }
  if (!left) return feedback({ ...next, phase: 'lost' }, 'lose')
  if (elapsed >= g.messageUntil) next.message = ''
  if (g.wrong.length && elapsed >= g.wrongUntil) next.wrong = []
  if (elapsed - g.lastMatch > 4000) next.streak = 0
  return next
}

function choose(g, i) {
  const cell = g.cells[i]
  if (!cell) return g
  if (cell.cover) {
    const cells = g.cells.slice()
    cells[i] = {...cell, cover: cell.cover-1}
    return feedback({...g,cells}, 'bubble')
  }
  if (cell.lock) {
    return feedback(g, 'click', cell.special === 'lantern'
      ? 'Ghép thêm ' + (3 - g.matched % 3) + ' cặp để mở đèn'
      : 'Ghép ô sát cạnh để gỡ ' + (cell.special === 'vine' ? 'dây leo' : 'băng'))
  }
  if (cell.special === 'bubble') {
    const cells = g.cells.slice()
    cells[i] = { ...cell, special: '' }
    return feedback({ ...g, cells }, 'bubble')
  }
  const a = g.selection
  if (a === null || a === i) return feedback({ ...g, selection: a === i ? null : i, wrong: [] }, a === i ? 'back' : 'pick')
  const line = routes(g.cells, g.level)(a, i)
  const clear = { ...g, selection: null, hint: null, wrong: [] }
  if (!line.length) {
    return feedback({
      ...clear, score: Math.max(0, g.score - 25), lastMatch: -Infinity, streak: 0,
      wrong: [a, i], wrongUntil: g.elapsed + 330,
    }, 'wrong', g.cells[a].face === cell.face ? 'Đường nối bị chặn' : 'Hai hình khác nhau')
  }
  const extra = [g.cells[a], cell].filter(t => t.special === 'clock').length * 5000
  const left = Math.min(g.level.seconds * (g.assist?1500:1000), g.left + extra)
  const streak = g.streak + 1
  const bonus = !g.bonus && streak === g.level.combo
  return feedback({
    ...clear, pending: { a, b: i, line, delay: 210 }, left, streak,
    lastMatch: g.elapsed, peak: Math.max(g.peak||0,streak), score: g.score + 100 + (bonus ? 200 : 0), bonus: g.bonus || bonus,
  }, 'match', bonus ? 'Đạt chuỗi! +200 điểm' : extra && left > g.left ? '+' + Math.ceil((left - g.left) / 1000) + ' giây' : '')
}

export function reduceGame(g, { type, index, now }) {
  if (type === 'play' && ['paused', 'ready'].includes(g.phase)) return { ...g, phase: 'playing', at: now }
  if (g.phase !== 'playing') return g
  let next = advance(g, now)
  if (next.phase !== 'playing') return next
  if (type === 'pause') return { ...next, phase: 'paused' }
  // A click on a tile still displaying the old position must not select its replacement.
  if (g.pending) return next
  if (g.trace && ['cell','hint','shuffle'].includes(type)) {
    const time=Math.round(next.elapsed+next.matched*210)
    next={...next,trace:[...g.trace,[time,type==='hint'?-2:type==='shuffle'?-1:index,0]]}
  }
  if (type === 'cell') return choose(next, index)
  if (type === 'shuffle' && next.shuffles) return swap(next, false)
  if (type === 'hint' && next.hints && !next.hint) {
    const options = moves(next.cells, next.level)
    // Compare a bounded shortlist so phones need at most eight extra lookaheads.
    const merit = m => {
      const after = removePair(next.cells,next.level,next.matched,m.a,m.b)
      const openings = moves(after,next.level).length
      return (openings ? 100 : 0) + Math.min(openings,12)*2 - m.line.length
    }
    const hint = options.find(m => m.a === next.selection || m.b === next.selection) ??
      options.slice(0,8).map(m => ({m, value:merit(m)})).sort((a,b) => b.value-a.value)[0]?.m
    if (!hint) return swap(next, true)
    const cells = next.cells.map((cell, i) => cell && (hint.a === i || hint.b === i)
      ? { ...cell, cover:0, special:cell.special === 'bubble' ? '' : cell.special } : cell)
    return feedback({
      ...next, cells, hints: next.hints - 1, selection: [hint.a, hint.b].includes(next.selection) ? next.selection : null,
      hint, wrong: [], lastMatch: -Infinity, streak: 0,
    }, 'hint')
  }
  return next
}
