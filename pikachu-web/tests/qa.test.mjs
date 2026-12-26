import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, choices, dayNumber, newRound, selectTile, upgrade } from '../src/utils/rounds.js'
import { getConnectionPath, hasAvailableMoves, shuffleMatrix } from '../src/utils/pikachuEngine.js'
import { verify } from '../src/utils/verify.js'
import { change, empty, merge, sameSave, summary } from '../src/player/model.js'
import { localRanking } from '../src/utils/leaderboardUtils.js'

const origin = 1000000
function firstPair({ matrix, side }) {
  for (let r = 1; r < side - 1; r++) for (let c = 1; c < side - 1; c++) {
    if (!matrix[r][c]) continue
    for (let y = r; y < side - 1; y++) for (let x = 1; x < side - 1; x++) {
      if ((r === y && c === x) || matrix[y][x] !== matrix[r][c]) continue
      if (getConnectionPath(matrix, side, side, {r,c}, {r:y,c:x}).length) return [[r,c],[y,x]]
    }
  }
}

test('Blitz combo expiration is independent of timer phase, including the exact boundary', () => {
  for (const gap of [2999,3000,3001,3060]) for (const offset of [0,75,180]) {
    const ticket = { mode:'blitz', seed:42 }
    const events = []
    let g = newRound(ticket.mode, ticket.seed, origin), tick = 200 + offset
    for (const ms of [990,990+gap,4600,5100,5650]) {
      const pair = firstPair(g)
      for (const [i,[r,c]] of pair.entries()) {
        const t = ms - (i ? 0 : 130)
        while (tick < t) {
          g = advance(g, origin + tick)
          tick += 200
        }
        events.push([t,r,c])
        g = selectTile(g,r,c,origin+t).game
      }
    }
    assert.equal(g.score, gap > 3000 ? 110 : 200)
    assert.equal(g.spec.seconds, gap > 3000 ? 60 : 62)
    assert.equal(verify(ticket,events,g.spec.seconds*1000).score,g.score)
    if (gap > 3000) assert.equal(advance(g,origin+60500).status,'lost')
  }
})

test('Bomb leftovers always have a move and no bonus for automatic recovery', () => {
  for (const mode of ['overload','evolve']) {
    const g = newRound(mode, 38, origin)
    for (const grid of [g.matrix,g.spawnTime]) for (const row of grid) row.fill(0)
    g.matrix[1][1] = g.matrix[1][2] = 1
    g.specialType[1][1] = 2
    g.matrix[2][1] = g.matrix[5][5] = 7
    g.remaining = 4
    g.pressure = 40
    const matched = selectTile(selectTile(g,1,1,origin).game,1,2,origin+150).game
    assert.deepEqual([matched.score,matched.combo,matched.matched,matched.pressure],[15,1,1,43])
    assert.equal(matched.remaining,2)
    assert.equal(matched.matrix.flat().filter(Boolean).length,2)
    const pair = firstPair(matched)
    assert.ok(pair)
    const [y,x] = pair.find(([r,c]) => r !== 5 || c !== 5)
    assert.equal(matched.spawnTime[y][x],origin+150)
    assert.equal(matched.specialType[y][x],0)
    let cleared = advance(matched,origin+1000)
    for (const [r,c] of pair) cleared = selectTile(cleared,r,c,origin+1200).game
    assert.equal(cleared.remaining,0)
    const wave = advance(cleared,origin+2000)
    assert.equal(wave.pressure,cleared.pressure)
    assert.equal(wave.waves,1)
    assert.ok(firstPair(wave))
  }
})

test('Reactor replays survive bomb chains and upgrades with no stranded board', () => {
  for (const [mode,seed] of [['evolve',38],['overload',2]]) {
    let g = newRound(mode,seed,origin)
    const events = []
    for (let t = 1500; t <= 210000; t += 1500) {
      g = advance(g,origin+t)
      if (g.status === 'power') {
        const power = choices(g)[0]
        events.push([g.pausedAt-origin,-2,power])
        g = upgrade(g,power,g.pausedAt)
      }
      if (g.status !== 'play') break
      const pair = firstPair(g)
      if (g.remaining) assert.ok(pair, mode+' at '+t)
      for (const [r,c] of pair || []) {
        events.push([t,r,c])
        g = selectTile(g,r,c,origin+t).game
      }
    }
    while (g.status === 'play' && g.time < 600) {
      g = advance(g,origin+(g.time+1)*1000)
      if (g.status === 'power') {
        const power = choices(g)[0]
        events.push([g.pausedAt-origin,-2,power])
        g = upgrade(g,power,g.pausedAt)
      }
    }
    assert.equal(g.status,'lost')
    assert.equal(verify({mode,seed},events,g.time*1000).score,g.score)
  }
})

test('Fallback shuffle preserves tile counts even with unchanging random values', () => {
  const m = [[0,0,0,0,0],[0,1,2,3,0],[0,4,5,6,0],[0,7,8,1,0],[0,0,0,0,0]]
  assert.equal(hasAvailableMoves(m,5,5),false)
  const before = m.flat().sort()
  assert.equal(shuffleMatrix(m,5,5,()=>.999),true)
  assert.deepEqual(m.flat().sort(),before)
  assert.ok(hasAvailableMoves(m,5,5))
})

const monday = Date.parse('2026-12-27T17:00:00Z')
const day = dayNumber(monday)
const run = {id:'one',mode:'classic_easy',win:true,pairs:32,time:25,combo:0,score:320}
const finish = (p, fields) => change(p,{type:'result',run:{...run,...fields}},monday)

test('Named entries supersede only their own run, and restored Adventure keeps progress only', () => {
  const p = finish(finish(empty(),{}),{id:'two'})
  const saved = {classic_easy:[{runId:'one',name:'QA',score:320,time:25}]}
  const rows = localRanking(saved,run.mode,summary(p,day))
  assert.deepEqual(rows.map(row=>row.name),['QA','Bạn'])
  const adv = {mode:'adventure',level:1,label:'Màn 1',stars:3}
  const restored = finish(empty(),{...adv,resumed:true})
  assert.equal(restored.progress[1].stars,3)
  assert.deepEqual(localRanking({},adv.mode,summary(restored,day)),[])
  const assisted = finish(restored,{...adv,id:'assist',assist:true})
  assert.deepEqual(localRanking({},adv.mode,summary(assisted,day)),[])
  const normal = finish(assisted,{...adv,id:'full'})
  assert.equal(localRanking({},adv.mode,summary(normal,day)).length,1)
})

test('Completion credits the new day and week once while daily boards retain their own date', () => {
  const p = finish(empty(),{mode:'zen',day:day-1})
  const info = summary(p,day)
  assert.equal(info.today.pairs,32)
  assert.equal(info.week.won,1)
  assert.equal(summary(p,day-1).today.won,0)
  assert.equal(finish(p,{mode:'zen'}),p)
  const daily = summary(finish(empty(),{mode:'daily',boardDay:day-1}),day)
  assert.equal(daily.today.won,1)
  assert.equal(daily.today.daily,0)
  assert.deepEqual(localRanking({},'daily',daily),[])
})

test('Cloud comparison ignores JSONB key order and keeps real changes and array order', () => {
  const p = finish(empty(),{})
  p.zen = {at:monday,game:{shuffles:Infinity,matrix:[[1,2],[2,1]]}}
  const cloud = JSON.parse(JSON.stringify(p,(_,v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).reverse()) : v))
  assert.ok(sameSave(merge(p,cloud),cloud))
  assert.ok(sameSave(p,cloud))
  cloud.zen.game.matrix[0].reverse()
  assert.equal(sameSave(p,cloud),false)
  assert.equal(sameSave(p,finish(p,{id:'two'})),false)
})
