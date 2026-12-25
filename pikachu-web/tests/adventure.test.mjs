import test from 'node:test'
import assert from 'node:assert/strict'
import { levels, gravity, worlds, names } from '../src/adventure/levels.js'
import { moves, compact, randomSource, rearrange, removePair } from '../src/adventure/board.js'
import { rate, start, reduceGame } from '../src/adventure/game.js'
import { loadProgress, saveProgress, storageKey } from '../src/adventure/progress.js'
import solutions from './solutions.json' with { type: 'json' }

const send = (g, type, now, index) => reduceGame(g, { type, now, index })
const play = (level, variant = 0) => send(start(level, variant), 'play', 0)
const pair = (g, a, b, t) => {
  for (const i of [a, b]) {
    while (g.cells[i].cover) g = send(g, 'cell', t, i)
    if (g.cells[i].special === 'bubble') g = send(g, 'cell', t, i)
    g = send(g, 'cell', t, i)
  }
  assert.ok(g.pending?.line.length >= 2 && g.pending.line.length <= 4, 'Level ' + g.level.id)
  return send(g, 'tick', t + 210)
}

test('All authored and generated boards can be completed without assistance', () => {
  assert.equal(levels.length, 100)
  assert.equal(solutions.flat().length, 488)
  for (const level of levels) {
    const faces = worlds[level.world].faces.slice(0, level.types)
    assert.equal(new Set(faces).size, level.types)
    assert.ok(faces.every(f => names[f]))
    solutions[level.id - 1].forEach((proof, variant) => {
      let g = play(level, variant)
      assert.equal(g.cells.length, level.pairs * 2)
      assert.equal(new Set(g.cells.map(t => t.face)).size, level.types)
      for (const kind of ['vine', 'ice', 'bubble', 'clock', 'lantern']) {
        assert.equal(g.cells.filter(cell => cell.special === kind).length,
          (level[kind] ?? 0) + (kind === 'ice' ? level.frost ?? 0 : 0))
      }
      assert.equal(g.cells.filter(c => c.lock === 2).length, level.frost ?? 0)
      if (level.id === 10) assert.ok(moves(g.cells, level).every(m => m.line.length === 4))
      proof.forEach(([a,b], i) => {
        g = pair(g, a, b, 1000 * (i + 1))
        assert.equal(g.rescues, 0)
      })
      assert.equal(g.phase, 'won')
      assert.equal(rate(g), 3)
      assert.ok(g.cells.every(cell => !cell))
      assert.equal(g.bonus, !!level.combo)
      assert.equal(g.score, level.pairs * 100 + (level.combo ? 200 : 0) + Math.floor(g.left / 1000) * 5)
    })
  }
})

test('Off-script play and manual shuffles retain a legal move after every step', () => {
  const random = randomSource(842)
  let rescues = 0
  for (const level of levels) {
    for (let run = 0; run < 3; run++) {
      let g = play(level, run)
      g = send(g, 'shuffle', 0)
      assert.equal(g.shuffles, level.shuffles - 1)
      for (let i = 0; i < level.pairs; i++) {
        const options = moves(g.cells, level)
        assert.ok(options.length)
        const { a, b } = options[Math.floor(random() * options.length)]
        g = pair(g, a, b, 1000 * (i + 1))
      }
      assert.equal(g.phase, 'won')
      assert.equal(rate(g), 3)
      assert.equal(g.shuffles, level.shuffles - 1)
      rescues += g.rescues
    }
  }
  assert.ok(rescues > 0)
})

test('Isolation fallback preserves tile counts, holes, and opens only necessary locks', () => {
  const cells = [0, null, 0, 1, null, 1].map((face, id) => face === null ? null : { id, face, special: 'ice', lock: 2 })
  const level = { rows: 2, cols: 3 }
  const next = rearrange(cells, level, 1)
  assert.deepEqual(next.map(c => c?.id), cells.map(c => c?.id))
  assert.deepEqual(next.filter(Boolean).map(c => c.face).sort(), [0,0,1,1])
  assert.equal(next.filter(c => c?.lock).length, 2)
  assert.ok(moves(next, level).length)
})

test('Anchors split stable lanes, double ice takes one hit per match and lanterns open in pairs', () => {
  const cells = [null, { id: 1 }, { lock: 1 }, null, { id: 4 }, null]
  const level = { rows: 1, cols: 6, cycle: 'S' }
  assert.deepEqual(compact(cells, level, 'L'), [cells[1], null, cells[2], cells[4], null, null])
  assert.deepEqual(compact(cells, level, 'C'), [null, cells[1], cells[2], cells[4], null, null])
  assert.deepEqual(compact(cells, level, 'O'), [cells[1], null, cells[2], null, null, cells[4]])
  assert.equal(removePair([{}, { lock: 2, special: 'ice' }, {}], level, 0, 0, 2)[1].lock, 1)
  const lamps = Array.from({length: 4}, () => ({ lock: 1, special: 'lantern' }))
  assert.equal(removePair([{}, {}, ...lamps], level, 2, 0, 1).filter(c => c?.lock).length, 2)
  assert.deepEqual([0,23,24,30,47,48,52,56,60,64].map(i => gravity(levels[49], i).direction),
    ['D','D','C','O','O','U','R','D','L','U'])
})

test('Pause, timeout, retry, mismatch, hints and exact star thresholds', () => {
  const level = levels[0]
  let g = send(play(level), 'pause', 1200)
  assert.equal(send(g, 'tick', 600000).left, 98800)
  g = send(g, 'play', 600000)
  assert.equal(send(g, 'cell', 698800, 1).phase, 'lost')
  g = pair(play(level), 0, 1, 2000)
  assert.equal(g.score, 100)
  g = send(send(g, 'cell', 2300, 2), 'cell', 2400, 4)
  assert.equal(g.score, 75)
  assert.equal(g.streak, 0)
  g = send(g, 'hint', 2450)
  assert.equal(send(g, 'hint', 2500).hints, level.hints - 1)
  assert.equal(rate({ ...g, phase: 'won' }), 2)
  assert.deepEqual([19999, 20000, 39999, 40000].map(left => rate({ ...play(level), left, phase: 'won' })), [1,2,2,3])
})

test('Bubbles preserve selection, clocks are capped and pausing freezes a pending path', () => {
  const reef = play(levels[21])
  const bubble = reef.cells.findIndex(c => c.special === 'bubble')
  const open = reef.cells.findIndex(c => !c.special)
  let g = send(send(reef, 'cell', 0, open), 'cell', 0, bubble)
  assert.equal(g.selection, open)
  assert.equal(g.cells[bubble].special, '')
  g = play(levels[0])
  g.cells[0].special = 'clock'
  g = send(send(g, 'cell', 100, 0), 'cell', 1000, 1)
  assert.equal(g.left, 100000)
  g = send(g, 'pause', 1100)
  assert.equal(g.pending.delay, 110)
  g = send(g, 'play', 50000)
  assert.equal(send(g, 'tick', 50109).matched, 0)
  g = send(g, 'tick', 50110)
  assert.equal(g.matched, 1)
  assert.equal(g.left, 100000)
})

test('Local progress merges best results independently and tolerates storage errors', () => {
  const store = new Map([[storageKey, '{']])
  globalThis.localStorage = { getItem: k => store.get(k), setItem: (k,v) => store.set(k,v) }
  try {
    assert.deepEqual(loadProgress(), {})
    saveProgress({}, 1, 3, 200)
    saveProgress({}, 1, 1, 400)
    assert.deepEqual(loadProgress(), { 1: { stars: 3, score: 400 } })
    globalThis.localStorage.setItem = () => { throw Error() }
    assert.equal(saveProgress({}, 2, 2, 500).saved, false)
  } finally { delete globalThis.localStorage }
})
