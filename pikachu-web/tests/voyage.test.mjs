import test from 'node:test'
import assert from 'node:assert/strict'
import { change, empty, merge, quests, summary } from '../src/player/model.js'
import { randomSource } from '../src/adventure/board.js'
import { levels } from '../src/adventure/levels.js'
import { reduceGame, start } from '../src/adventure/game.js'
import { createMatrix } from '../src/utils/pikachuEngine.js'
import {
  advance,
  choices,
  dailySeed,
  dayNumber,
  difficulties,
  newRound,
  selectTile,
  upgrade,
} from '../src/utils/rounds.js'
import { validStart, verify, verifyDuel } from '../src/utils/verify.js'
import { duelRun } from '../src/player/duels.js'

test('Duel verifies incomplete runs only at the time limit',()=>{
  const events=trace('duel',15)
  assert.deepEqual(verifyDuel(15,events,12800),{pairs:32,score:320})
  assert.throws(()=>verifyDuel(15,events.slice(0,6),2000))
  assert.equal(verifyDuel(15,events.slice(0,6),120000).pairs,3)
  assert.equal(verifyDuel(15,[],120000).pairs,0)
  assert.throws(()=>verifyDuel(15,[[1,99,99]],120000))
})

test('Duel rewards use room outcome once, with separate draws and streaks',()=>{
  const room={host:'a',guest:'b',a:32,b:26,starts:'2026-12-25T00:00:00Z',ended:'2026-12-25T00:01:00Z',winner:'a',reason:'finish'}
  let p=empty()
  for(let code=1;code<=3;code++){
    const run=duelRun({...room,code},'a',{matched:32,peak:0,score:320})
    const action={type:'result',run}
    p=change(p,action,code)
    assert.equal(change(p,action,code),p)
  }
  const s=summary(p)
  assert.equal(s.wallet,150)
  assert.equal(s.xp,60)
  assert.equal(s.stats.duelStreak,3)
  const draw=duelRun({...room,code:4,winner:'draw',reason:'photo'},'a',{matched:32,peak:0,score:320})
  const stats=summary(change(p,{type:'result',run:draw},4))
  assert.equal(stats.pvp.streak,0)
  assert.equal(stats.pvp.draws,1)
  assert.equal(stats.wallet,175)
})
import proofs from './solutions.json' with { type: 'json' }

const noon = Date.parse('2026-12-25T05:00:00Z')
const day = dayNumber(noon)
test('Vietnam midnight changes the shared daily board and resets claims once', () => {
  assert.equal(dayNumber(noon - 43200001), day - 1)
  assert.equal(dayNumber(noon - 43200000), day)
  const first = newRound('daily', undefined, noon)
  assert.deepEqual(first.matrix, newRound('daily', undefined, noon + 20000).matrix)
  assert.equal(validStart({ mode: 'daily', seed: dailySeed(day) }, noon), true)
  assert.equal(validStart({ mode: 'daily', seed: dailySeed(day - 1) }, noon), false)
  let p = empty()
  for (let n = 0; n < 8; n++) {
    const at = noon + n * 86400000
    const claim = { type: 'claim', id: 'visit' }
    p = change(p, claim, at)
    assert.equal(change(p, claim, at), p)
  }
  assert.equal(summary(p, day + 7).chain, 8)
  assert.equal(summary(p, day + 7).wallet, 2550)
  assert.equal(summary(p, day + 7).owned.has('frame-ruby'), true)
  assert.equal(summary(p, day + 9).chain, 0)
})
test('Offline merges keep per-level best, one payment per quest and the latest checkpoint tombstone', () => {
  const result = {
    id: 'a',
    mode: 'adventure',
    level: 1,
    score: 1200,
    stars: 3,
    win: true,
    time: 25,
    combo: 12,
    pairs: 12,
  }
  let a = change(empty(), { type: 'result', run: result }, noon)
  const b = change(empty(), { type: 'result', run: { ...result, id: 'b', score: 1500, stars: 2 } }, noon + 1)
  assert.equal(change(a, { type: 'result', run: result }, noon), a)
  a = change(a, { type: 'claim', id: 2 }, noon)
  const merged = merge(a, b)
  assert.deepEqual(merged.progress[1], { stars: 3, score: 1500 })
  assert.equal(summary(merged, day).stats.games, 2)
  assert.equal(summary(merged, day).wallet, 200 + 15 + Math.floor(128 / 5))
  assert.equal(merge(merged, change(empty(), { type: 'save', game: { x: 1 } }, noon - 2)).save.game, null)
  assert.equal(change(merged, { type: 'claim', id: 'chest' }, noon), merged)
  const bought = change(merged, { type: 'buy', id: 'beam-cyan' }, noon + 2)
  assert.equal(summary(bought, day).equipped.beam, 'cyan')
  assert.equal(change(bought, { type: 'buy', id: 'frame-ruby' }, noon + 3), bought)
})
function trace(mode, seed) {
  const spec = difficulties[mode] ?? newRound(mode).spec
  const proof = []
  createMatrix(spec.size + 2, spec.size + 2, 1, randomSource(seed), 1000, spec.types, proof)
  return proof.flat().map((p, i) => [200 * (i + 1), p.r, p.c])
}
test('Classic, duel and daily deals have replayable solutions, malformed runs fail closed', () => {
  for (const mode of [0, 1, 2, 3, 4, 'daily', 'duel']) {
    for (const seed of [0, 7, 1009]) {
      const events = trace(mode, seed)
      const ticket = { mode, seed }
      assert.equal(verify(ticket, events, events.at(-1)[0]).score, events.length * 5)
      assert.throws(() => verify(ticket, events.slice(2), events.at(-1)[0]))
      assert.throws(() => verify(ticket, [[1, 99, 99]], 4000))
      assert.throws(() => verify(ticket, events, 50))
    }
  }
})
test('Adventure proof replay covers bosses, shields, moving lanes and portals', () => {
  for (const level of levels.filter((l) => l.boss)) {
    const ticket = { mode: 'adventure', level: level.id, variant: 0 }
    let g = { ...start(level), trace: [] }
    let now = 0
    const send = (type, index) => {
      g = reduceGame(g, { type, index, now })
    }
    send('play')
    for (const pair of proofs[level.id - 1][0]) {
      now += 500
      for (const i of pair) {
        while (g.cells[i].cover || g.cells[i].special === 'bubble') send('cell', i)
        send('cell', i)
      }
      now += 210
      send('tick')
    }
    assert.equal(verify(ticket, g.trace, now).score, g.score)
    assert.equal(verify(ticket, g.trace, now).elapsed_ms, now)
  }
})
test('Zen has no deadline or mismatch penalty, Blitz fever refills board and has a hard cap', () => {
  const zen = newRound('zen', 7)
  assert.equal(advance(zen, zen.start + 900000).status, 'play')
  let g = newRound('blitz', 31)
  const moves = trace('blitz', 31)
  for (const [ms, r, c] of moves) g = selectTile(g, r, c, g.start + ms).game
  assert.equal(g.matched, 32)
  assert.equal(g.status, 'play')
  assert.equal(g.remaining, 64)
  assert.ok(g.fever > g.time)
  assert.equal(g.spec.seconds, 72)
  assert.equal(advance(g, g.start + 72000).status, 'lost')
  assert.equal(verify({ mode: 'blitz', seed: 31 }, moves, 72000).score, g.score)
})
test('Overload upgrades pause the active clock, reject unavailable cards and do not affect original mode', () => {
  let g = newRound('evolve', 50)
  g = advance({ ...g, freeze: 100 }, g.start + 60000)
  assert.equal(g.status, 'power')
  assert.deepEqual(choices(g), [0, 1, 2])
  assert.equal(upgrade(g, 4, g.start + 80000), g)
  const resumed = upgrade(g, 2, g.start + 80000)
  assert.equal(resumed.time, 60)
  assert.equal(resumed.start, g.start + 20000)
  assert.deepEqual(resumed.upgrades, [2])
  const classic = newRound('overload')
  assert.equal(advance({ ...classic, freeze: 100 }, classic.start + 60000).status, 'play')
})
