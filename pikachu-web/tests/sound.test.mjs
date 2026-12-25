import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { soundscapes } from '../src/utils/pikachuAudio.js'
import { clockCue, matchSounds, intensityFor, adventureSounds } from '../src/utils/gameSounds.js'
import { worlds } from '../src/adventure/levels.js'

test('Every screen has a soundtrack and an ambient loop, all cues are bundled', () => {
  const exists = path => assert.ok(statSync(new URL('../public/sounds/' + path,import.meta.url)).size > 500,path)
  for (const id of ['home','garden','reactor',...worlds.map(w=>w.art||w.id)]) {
    exists('v2/' + id + '.mp3')
    exists('v2/air/' + soundscapes[id][1] + '.mp3')
  }
  for (const world of worlds) assert.ok(statSync(new URL('../public/adventure/'+world.id+'.webp',import.meta.url)).size>500)
  for (const cue of ['click','back','pick','match1','match2','match3','match4','wrong','lose','win',
    'ice','bubble','vine','energy','alarm','tick','star','combo','hint','shuffle','wave','lantern']) {
    exists('v2/fx/' + cue + '.wav')
  }
  exists('bomb.mp3')
})

test('Alerts occur on countdown edges, never while frozen, paused or finished', () => {
  assert.equal(clockCue(31,30),'alarm')
  assert.equal(clockCue(4,3),'tick')
  for(const args of [[5,5],[1,0],[3,8],[31,22]]) assert.equal(clockCue(...args),undefined)
  const g = {status:'play',overload:true,pressure:26,time:19}
  const low = {...g,pressure:25}
  assert.deepEqual(matchSounds(g,low).map(([name])=>name),['alarm'])
  for (const state of [low,{...low,freeze:5},{...low,status:'pause'},{...low,status:'lost'}]) {
    assert.deepEqual(matchSounds(low,state),[])
  }
  assert.deepEqual([100,75,50,25,10].map(intensityFor),[0,1,2,3,4])
})

test('Overload combo, special and wave feedback avoid double counting', () => {
  const g={status:'play',overload:true,pressure:80,time:13,combo:4,wave:4,waves:0,remaining:120}
  const names=(data,effect)=>matchSounds(g,{...g,...data},effect).map(([name])=>name)
  assert.deepEqual(names({combo:5},{types:[0,0],bombs:[]}),['match','combo'])
  assert.deepEqual(names({combo:6},{types:[2,2],bombs:[{},{}]}),['bomb'])
  assert.deepEqual(names({wave:3}),['alarm'])
  assert.deepEqual(names({waves:1}),['wave'])
  assert.deepEqual(names({status:'lost'},{wrong:true}),[])
})

test('Adventure feedback is keyed by event ID and detects lock release after gravity', () => {
  const g={phase:'playing',left:50000,sound:'match',soundId:2,matched:1,level:{id:14},
    cells:[null,{id:5,special:'vine',lock:1}]}
  assert.deepEqual(adventureSounds(g,{...g,left:49900}),[])
  assert.deepEqual(adventureSounds(g,{...g,matched:2,cells:[{id:5,lock:0},null]}).map(([id])=>id),['vine'])
  assert.deepEqual(adventureSounds(g,{...g,soundId:3,bonus:true}).map(([id])=>id),['match','combo'])
  assert.deepEqual(adventureSounds(g,{...g,phase:'won',sound:'win',soundId:3}),[])
})
