import test from 'node:test'
import assert from 'node:assert/strict'
import { makeBuddy } from '../src/player/buddy.js'
import { adventurePose,basicLook,cardsFor,duelPoses,personalBest,roundPose,safeLook } from '../src/player/showcase.js'
import { outfits, wardrobe } from '../src/player/wardrobe.js'

test('Player cards drop unknown gear and private fields',()=>{
  const [card]=cardsFor([{user_id:'a',nickname:'Bạn',look:{pet:'fox',shirt:'secret',hat:['cap'],private:true},payload:'private'}]).values()
  assert.deepEqual(card,{name:'Bạn',champion:false,look:{...basicLook,pet:'fox'}})
  assert.deepEqual(safeLook(null),basicLook)
  assert.deepEqual(cardsFor(null),new Map())
})

test('Awards distinguish stars, worlds, finale and non-wins',()=>{
  assert.deepEqual([1,2,3].map(stars=>adventurePose(true,stars,4,100)),['wave','jump','spin'])
  assert.equal(adventurePose(true,2,10,100),'trophy')
  assert.equal(adventurePose(true,3,100,100),'finale')
  assert.equal(adventurePose(false,0,100,100),'encourage')
  assert.deepEqual(duelPoses({win:true}),['trophy','encourage'])
  assert.deepEqual(duelPoses({win:false}),['encourage','trophy'])
  for(const result of [{draw:true},{win:true,reason:'disconnect'},{reason:'quit'}]){
    assert.deepEqual(duelPoses(result),['wave','wave'])
  }
})

test('Personal record compares previous scores within the same timed mode',()=>{
  for(const difficulty of ['blitz','overload','evolve']){
    const g={difficulty,overload:difficulty!=='blitz',status:'lost',score:21}
    const history=[{mode:'classic_easy',score:200},{mode:difficulty,score:20}]
    assert.equal(personalBest(g,history),true)
    assert.equal(personalBest({...g,score:20},history),false)
    assert.equal(personalBest({...g,score:0},[]),false)
    assert.equal(roundPose(g,true),'trophy')
    assert.equal(roundPose(g,false),'wave')
  }
  assert.equal(personalBest({difficulty:0,score:90},[]),false)
  assert.equal(roundPose({status:'lost'},false),'encourage')
})

test('Poses finish on the ground for all pets and sets, including boots and wings',()=>{
  for(const {value:pet} of wardrobe.filter(i=>i.slot==='pet')){
    for(const [i,pose] of ['encourage','trophy','finale','jump','wave','spin'].entries()){
      const model=makeBuddy({...outfits[i].clothes,pet},pose)
      for(const t of [0,.3,.6,1,1.3]){
        model.pose(t,2)
        model.root.updateMatrixWorld()
        model.root.traverse(obj=>assert(obj.matrixWorld.elements.every(Number.isFinite)))
        assert(model.root.position.y>=0)
      }
      assert.equal(model.root.position.y,0)
      model.dispose()
    }
  }
})
