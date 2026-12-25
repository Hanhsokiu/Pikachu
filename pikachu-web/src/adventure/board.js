import { getConnectionPath } from '../utils/pikachuEngine.js'
import { gravity } from './levels.js'

export function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function shuffle(items, random) {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function makeBoard(level, { seed, layout }) {
  const cells = Array.from({ length: level.pairs * 2 }, (_, id) => ({
    id, face: layout ? parseInt(layout[id], 36) : 0, special: '', lock: 0,
  }))
  const random = randomSource(seed)
  let positions = shuffle(cells.map(cell => cell.id), random)
  const { rows, cols } = level
  // Shape the vine clusters around open lanes.
  const at = (r, c) => r * cols + c
  const anchors = {
    15: [at(2, 3), at(2, 4), at(3, 3), at(3, 4)],
    18: [11, 12, 21, 38, 37, 28],
    19: [11, 14, 18, 41, 45, 48],
    20: [11, 12, 17, 18, 41, 42, 47, 48],
  }
  for (const kind of ['vine', 'frost', 'ice', 'lantern', 'bubble', 'clock']) {
    if (!level[kind]) continue
    const inner = i => i >= cols && i < (rows - 1) * cols && i % cols && i % cols !== cols - 1
    const pool = ['bubble', 'clock'].includes(kind) ? positions : positions.filter(inner)
    const indexes = kind === 'vine' && anchors[level.id] || pool.slice(0, level[kind])
    for (const i of indexes) {
      cells[i].special = kind === 'frost' ? 'ice' : kind
      cells[i].lock = kind === 'frost' ? 2 : Number(kind !== 'bubble' && kind !== 'clock')
    }
    positions = positions.filter(i => !indexes.includes(i))
  }
  if (['sand','candy'].includes(level.mechanic)) {
    for (const i of positions.slice(0, 4 + level.id % 10)) {
      cells[i].cover = level.mechanic === 'candy' ? 2 : 1
    }
  }
  return cells
}

// Adapter for the shared two-bend path finder. Zero is reserved for the empty rim.
export function routes(cells, { rows, cols }, geometryOnly = false) {
  const matrix = Array.from({ length: rows + 2 }, () => Array(cols + 2).fill(0))
  const point = i => ({ r: 1 + Math.floor(i / cols), c: 1 + i % cols })
  cells.forEach((cell, i) => {
    if (!cell) return
    const { r, c } = point(i)
    matrix[r][c] = geometryOnly ? 1 : cell.face + 1
  })
  return (a, b) => {
    if (!cells[a] || !cells[b] || cells[a].lock || cells[b].lock) return []
    return getConnectionPath(matrix, rows + 2, cols + 2, point(a), point(b))
  }
}

export function moves(cells, level, firstOnly = false) {
  const path = routes(cells, level)
  const result = []
  for (let a = 0; a < cells.length; a++) {
    if (!cells[a] || cells[a].lock) continue
    for (let b = a + 1; b < cells.length; b++) {
      if (cells[a].face !== cells[b]?.face) continue
      const line = path(a, b)
      if (line.length) {
        result.push({ a, b, line })
        if (firstOnly) return result
      }
    }
  }
  return result
}

// Read a lane from its destination back. Locked pieces split it into independent runs.
export function compact(cells, { rows, cols }, direction) {
  if (direction === 'S') return cells
  const next = cells.slice()
  function lane(indices, reverse) {
    if (reverse) indices.reverse()
    let write = 0
    indices.forEach((i, read) => {
      if (cells[i]?.lock) write = read + 1
      else if (cells[i]) {
        next[i] = null
        next[indices[write++]] = cells[i]
      }
    })
  }
  if (direction === 'D' || direction === 'U') {
    for (let c = 0; c < cols; c++) {
      lane(Array.from({ length: rows }, (_, r) => r * cols + c), direction === 'D')
    }
  } else {
    for (let r = 0; r < rows; r++) {
      const row = Array.from({ length: cols }, (_, c) => r * cols + c)
      if (direction === 'C' || direction === 'O') {
        lane(row.slice(0, cols / 2), direction === 'C')
        lane(row.slice(cols / 2), direction === 'O')
      } else lane(row, direction === 'R')
    }
  }
  return next
}

const unlock = cell => ({ ...cell, lock: 0, special: '' })

export function removePair(cells, level, matched, a, b) {
  let lanterns = (matched + 1) % 3 === 0 ? 2 : 0
  const adjacent = (i, j) => Math.abs(i - j) === level.cols ||
    (Math.abs(i - j) === 1 && Math.floor(i / level.cols) === Math.floor(j / level.cols))
  const next = cells.map((cell, i) => {
    if (i === a || i === b) return null
    if (!cell?.lock) return cell
    if (cell.special === 'lantern') return lanterns-- > 0 ? unlock(cell) : cell
    if (!adjacent(i, a) && !adjacent(i, b)) return cell
    return cell.lock > 1 ? { ...cell, lock: cell.lock - 1 } : unlock(cell)
  })
  let field = compact(next, level, gravity(level, matched).direction)
  const turn = matched + 1
  // Only permute geometry here. The offline solver uses exactly these transitions.
  if (level.mechanic === 'belt' && turn % 3 === 0) {
    for (let r = 0; r < level.rows; r++) {
      const row = field.splice(r * level.cols, level.cols)
      if (r % 2) row.push(row.shift())
      else row.unshift(row.pop())
      field.splice(r * level.cols, 0, ...row)
    }
  }
  if (['portal','sand'].includes(level.mechanic) && turn % 5 === 0) {
    const left = (turn/5 % level.rows) * level.cols
    const right = field.length - left - 1
    ;[field[left], field[right]] = [field[right], field[left]]
  }
  if (level.mechanic === 'lava' && turn % 4 === 0) {
    const tile = field.find(c => c && !c.lock && !c.cover)
    if (tile) field = field.map(c => c === tile ? {...c,cover:1} : c)
  }
  if (level.boss && turn % 6 === 0) {
    if (level.boss[2] === 'Đảo gió') return field.reverse()
    // Temporary shields can always be peeled by touch, even on the final pair.
    const targets = field.filter(c => c && !c.lock && !c.cover)
    const count = turn / level.pairs < .3 ? 1 : turn / level.pairs < .7 ? 2 : 3
    const hit = new Set(shuffle(targets,randomSource(level.id*100+turn)).slice(0,count))
    const layers = [4,7].includes(level.world) && count>1 ? 2 : 1
    field = field.map(c => hit.has(c) ? {...c,cover:layers} : c)
  }
  return field
}

// Preserve holes and modifiers. If locks isolate all paths, free only the
// endpoints of one route. With no locks two neighbours in row order in a
// non-empty row (or the exterior route between singleton rows) always work.
export function rearrange(cells, level, seed) {
  const random = randomSource(seed)
  const values = cells.filter(Boolean).map(cell => cell.face)
  const next = cells.map(cell => cell && { ...cell })
  for (let attempt = 0; attempt < 10; attempt++) {
    const bag = shuffle(values, random)
    next.forEach(cell => { if (cell) cell.face = bag.pop() })
    if (moves(next, level, true).length && next.some((cell, i) => cell && cell.face !== cells[i].face)) return next
  }
  const path = routes(next.map(cell => cell && unlock(cell)), level, true)
  for (let locks = 0; locks <= 2; locks++) {
    for (let a = 0; a < next.length; a++) {
      if (!next[a]) continue
      for (let b = a + 1; b < next.length; b++) {
        if (!next[b] || Number(!!next[a].lock) + Number(!!next[b].lock) !== locks || !path(a, b).length) continue
        for (const i of [a, b]) if (next[i].lock) next[i] = unlock(next[i])
        const other = next.findIndex((cell, i) => i !== a && cell?.face === next[a].face)
        ;[next[other].face, next[b].face] = [next[b].face, next[other].face]
        return next
      }
    }
  }
  throw new Error('Invalid board without a pair')
}
