import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, resume, newRound, selectTile, shuffleClassic, difficulties } from '../src/utils/rounds.js'
import { hasAvailableMoves, getConnectionPath } from '../src/utils/pikachuEngine.js'

const play = (g,r,c,ms=0) => selectTile(g,r,c,g.start+ms).game
function board(value=1) {
  const g = newRound('overload')
  for (let i=1; i<g.side-1; i++) g.matrix[i].fill(value,1,g.side-1)
  g.pressure = 50
  return g
}

test('Classic rounds always start with pairs, an open move and the advertised shuffle limit', () => {
  difficulties.forEach((d,id) => {
    let g = newRound(id)
    assert.equal(g.remaining, d.size ** 2)
    const icons = g.matrix.flat().filter(Boolean)
    assert.equal(icons.length,g.remaining)
    for (const icon of new Set(icons)) assert.equal(icons.filter(v => v === icon).length % 2,0)
    assert.ok(hasAvailableMoves(g.matrix,g.side,g.side))
    for (let j=0;j<d.shuffles;j++) g=shuffleClassic(g)
    assert.equal(g.shuffles,0)
    assert.equal(shuffleClassic(g),g)
    assert.deepEqual(g.matrix.flat().filter(Boolean).sort(),icons.sort())
  })
})

test('A click at the deadline loses even before the next tick, pause preserves fractions', () => {
  const g = newRound(0)
  g.matrix = g.matrix.map(row => row.map(()=>0))
  g.matrix[1][1] = g.matrix[1][2] = 3
  g.remaining = 2
  const first = play(g,1,1,399500)
  const after = resume({...first,status:'pause',pausedAt:g.start+399500},g.start+899500)
  assert.equal(after.time,399)
  const win = play(after,1,2,399999)
  assert.equal(win.status,'won')
  assert.equal(win.score,10)
  assert.equal(play(after,1,2,400000).status,'lost')
  assert.equal(first.remaining,2)
  assert.equal(advance(win,win.start+410000),win)
})

test('Outer gutter path can be used when the interior is blocked', () => {
  const g = board()
  const line = getConnectionPath(g.matrix,g.side,g.side,{r:1,c:1},{r:1,c:8})
  assert.deepEqual(line.map(p=>p.r),[1,0,0,1])
  const matched = play(play(g,1,1),1,8)
  assert.equal(matched.score,20)
  assert.equal(matched.pressure,55)
})

test('Overload combo expires after three active seconds and multiplier caps at five', () => {
  let g = board()
  for(let i=1;i<12;i+=2) g = play(play(g,1,i),1,i+1)
  assert.equal(g.score,200)
  assert.equal(g.combo,6)
  assert.equal(advance(g,g.start+3000).combo,6)
  assert.equal(advance(g,g.start+3001).combo,0)
  g.matrix[2][2] = 2
  const lost = play(play({...g,pressure:3},2,1),2,2)
  assert.equal(lost.status,'lost')
  assert.equal(lost.pressure,0)
})

test('Pausing shifts infection, spawn and combo clocks by exactly the pause duration', () => {
  let g = board()
  g = play(play(g,1,1,2000),1,2,2000)
  const paused = {...g,status:'pause',pausedAt:g.start+2250}
  const after = resume(paused,paused.pausedAt+90000)
  assert.equal(after.spawnTime[2][1]-g.spawnTime[2][1],90000)
  assert.equal(after.infection.nextInfectionStartTime-g.infection.nextInfectionStartTime,90000)
  assert.equal(advance(paused,paused.pausedAt+50000),paused)
  assert.equal(advance(after,after.start+4800).combo,1)
  assert.equal(advance(after,after.start+11000).specialType.flat().filter(x=>x===5).length,1)
})

test('Freeze, energy, contaminated tile and overlapping blast zones settle once per pair', () => {
  const use = type => {
    const g=board()
    g.specialType[1][1] = g.specialType[1][2] = type
    g.specialType[3][3] = 5
    return play(play(g,1,1),1,2)
  }
  const ice = use(3)
  assert.equal(advance(ice,ice.start+5000).pressure,50)
  assert.equal(advance(ice,ice.start+6000).pressure,49)
  const energy = use(1)
  assert.equal(energy.pressure,65)
  assert.equal(energy.specialType[3][3],0)
  assert.equal(use(4).pressure,35)
  const bomb = use(2)
  assert.equal(bomb.remaining,190)
  assert.equal(bomb.score,30)
})

test('Wave clock waits for 24 empty slots and resets on a fresh round', () => {
  let g = board()
  g=advance(g,g.start+2000)
  assert.equal(g.wave,16)
  for(let i=1;i<=12;i++) g=play(play(g,1,i,2000),2,i,2000)
  const next=advance(g,g.start+18000)
  assert.equal(next.waves,1)
  assert.equal(next.remaining,176)
  assert.equal(g.remaining,172)
  const fresh=newRound('overload')
  assert.equal(advance(fresh,fresh.start+2000).pressure,99)
  assert.equal(fresh.waves,0)
})
