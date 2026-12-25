// Build offline. Only the compact catalogue ships to the browser.
import { writeFileSync } from 'node:fs'
import { levels } from '../src/adventure/levels.js'
import { makeBoard, moves, randomSource, removePair, routes, shuffle } from '../src/adventure/board.js'

const templates = {
  1: 'AABBCC/DDAABB/CCDDAA/BBCCDD',
  3: 'AABCDD/CBEEFF/CCDDAA/BBEEFF',
  10: 'ABCDBDAC/EGFHGEHF/BDACDBCA/FHEGEFGH/CADBACBD/GEHFHGFE',
}

function authored(level) {
  const layout = [...templates[level.id].replaceAll('/', '')].map(c => c.charCodeAt(0) - 65).join('')
  const proof = []
  let cells = makeBoard(level, { layout, seed: 0 })
  while (cells.some(Boolean)) {
    const pick = moves(cells, level).find(({ a, b }) => {
      if (level.id === 3 && proof.length === 1) return a === 2 && b === 7
      if (level.id === 3 && proof.length === 2) return a === 3 && b === 6
      return Math.floor(a / level.cols) === Math.floor(b / level.cols) &&
        (level.id === 10 || b === a + 1)
    })
    if (!pick) throw new Error('Check template ' + level.id)
    cells = removePair(cells, level, proof.length, pick.a, pick.b)
    proof.push([pick.a, pick.b])
  }
  return { seed: 0, layout, proof }
}

// Solve the geometry before assigning art. Track original tile IDs through
// gravity, so each pair can be painted back onto the initial board.
function candidate(level, seed) {
  const random = randomSource(seed)
  const faces = shuffle(Array.from({ length: level.pairs }, (_, i) => i % level.types), random)
  const layout = [], proof = []
  let cells = makeBoard(level, { seed })
  for (const face of faces) {
    const path = routes(cells, level, true)
    const free = shuffle(cells.flatMap((cell, i) => cell && !cell.lock ? [i] : []), random)
    let pair
    for (const a of free) {
      const choices = []
      for (const b of free) {
        if (a === b) continue
        const line = path(a, b)
        if (line.length) choices.push({ a, b, bends: line.length - 2 })
      }
      if (!choices.length) continue
      pair = choices[0]
      if (random() < 0.38 + level.difficulty * 0.045) {
        pair = choices.find(p => p.bends > 0) ?? pair
      }
      // Prefer pairs which will only become accessible after earlier drops.
      const delta = Math.abs(cells[a].id - cells[pair.b].id)
      const edge = i => i < level.cols || i >= cells.length - level.cols ||
        i % level.cols === 0 || i % level.cols === level.cols - 1
      if (level.world === 0 || proof.length < 2 ||
        (delta !== 1 && delta !== level.cols && !(edge(cells[a].id) && edge(cells[pair.b].id))) ||
        random() < 0.04) break
    }
    if (!pair) return null
    const { a, b } = pair
    layout[cells[a].id] = layout[cells[b].id] = face.toString(36)
    cells = removePair(cells, level, proof.length, a, b)
    proof.push([a, b])
  }
  const sky = level.world === 0
  const result = { layout: (sky ? shuffle(layout, random) : layout).join(''), seed, proof }
  const opening = moves(makeBoard(level, result), level)
  const limits = { 2: [6, 12], 4: [5, 10], 5: [3, 5], 6: [8, 13], 8: [6, 9], 9: [4, 6] }
  const [min, max] = limits[level.id] ?? [3, level.difficulty >= 7 ? 11 : 14]
  if (opening.length < min || opening.length > max) return null
  if (level.id === 2 && opening.filter(m => m.line.length === 2).length < 6) return null
  if (level.id === 4 && !opening.some(m => m.b - m.a > 1 && m.b - m.a < level.cols)) return null
  if ([5, 7, 9].includes(level.id) && opening.filter(m => m.line.length === 4).length < 2) return null
  if (sky) {
    let budget = 150
    const solve = (board, route) => {
      if (route.length === level.pairs) return route
      if (--budget < 0) return null
      for (const { a, b } of moves(board, level)) {
        const solved = solve(removePair(board, level, route.length, a, b), [...route, [a, b]])
        if (solved) return solved
      }
    }
    result.proof = solve(makeBoard(level, result), [])
    if (!result.proof) return null
  }
  return result
}

function variants(level) {
  if (templates[level.id]) return [authored(level)]
  const boards = []
  for (let i = 0; i < 2000 && boards.length < 5; i++) {
    const board = candidate(level, level.id * 10000 + i)
    if (board) boards.push(board)
  }
  if (boards.length !== 5) throw new Error('No playable set for ' + level.id)
  return boards
}

const boards = levels.map(variants)
const catalogue = boards.map(group => group.map(({ seed, layout }) => ({ seed, layout })))
const proofs = boards.map(group => group.map(({ proof }) => proof))
for (const [file, data] of [['../src/adventure/boards.json', catalogue], ['../tests/solutions.json', proofs]]) {
  writeFileSync(new URL(file, import.meta.url), '[\n' + data.map(group => JSON.stringify(group)).join(',\n') + '\n]\n')
}
console.log(boards.flat().length + ' boards generated')
