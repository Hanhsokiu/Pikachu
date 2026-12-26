import test from 'node:test'
import assert from 'node:assert/strict'
import { makeBuddy, resultSeconds } from '../src/player/buddy.js'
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

// Compare what is drawn, including paws, eyes, eyebrows, mouth and accessories.
// Hidden cup meshes should not affect the resting silhouette.
function snapshot(model,t){
  model.pose(t)
  model.root.updateMatrixWorld()
  const visible=[]
  model.root.traverseVisible(obj=>{
    if(obj.isMesh)visible.push([obj.geometry.type,obj.material.color.getHex(),
      ...obj.matrixWorld.elements.map(x=>Math.round(x*1e6)||0)])
  })
  return visible
}

test('All gestures start and finish in the wardrobe rest pose, even after skipping the return frames',()=>{
  for(const {value:pet} of wardrobe.filter(i=>i.slot==='pet')){
    for(const [i,pose] of ['encourage','trophy','finale','jump','wave','spin'].entries()){
      const look={...outfits[i].clothes,pet}
      const model=makeBuddy(look,pose)
      const neutral=makeBuddy(look)
      const rest=snapshot(neutral,0)
      assert.deepEqual(snapshot(model,0),rest)
      for(const t of [0,.3,.6,1,1.3]){
        model.pose(t,2)
        model.root.updateMatrixWorld()
        model.root.traverse(obj=>assert(obj.matrixWorld.elements.every(Number.isFinite)))
        assert(model.root.position.y>=0)
      }
      assert.equal(model.root.position.y,0)
      assert.notDeepEqual(snapshot(model,.72),rest)
      assert.deepEqual(snapshot(model,resultSeconds),rest)
      assert.notDeepEqual(snapshot(model,resultSeconds+.4),rest)
      assert.deepEqual(snapshot(model,resultSeconds),rest)
      neutral.dispose()
      model.dispose()
    }
  }
})

test('Return is gradual, trophies disappear and no spin rewinds at the end',()=>{
  for(const gesture of ['trophy','wave','jump','spin','finale','encourage']){
    const model=makeBuddy(basicLook,gesture)
    const rest=snapshot(model,0)
    assert.notDeepEqual(snapshot(model,1.23),rest)
    const near=snapshot(model,resultSeconds-.01)
    assert.equal(near.length,rest.length)
    for(let i=0;i<near.length;i++){
      for(let j=2;j<near[i].length;j++)assert(Math.abs(near[i][j]-rest[i][j])<1000,gesture)
    }
    model.pose(1.32)
    assert(Math.abs(Math.sin(model.root.rotation.y))<.001)
    model.dispose()
  }
})

test('Tapping a wardrobe character still waves and releases the paw',()=>{
  const model=makeBuddy(basicLook)
  const rest=snapshot(model,0)
  model.pose(0,.55)
  const raised=model.root.children[0].children.some(part=>part.rotation.z>1.5)
  assert(raised)
  assert.deepEqual(snapshot(model,0),rest)
  model.dispose()
})

test('Result motion anticipates a jump, lands and rests, while a loss keeps both feet down',()=>{
  const victory=makeBuddy(basicLook,'jump')
  const loss=makeBuddy(basicLook,'encourage')
  const fabric=new Set()
  victory.root.traverse(node=>{
    if(node.material?.map)fabric.add(node.material.map)
  })
  assert.equal(fabric.size,2)
  let disposed=0
  for(const texture of fabric)texture.addEventListener('dispose',()=>disposed++)
  const body=victory.root.children[0]
  victory.pose(.15,2)
  assert(body.scale.y<1)
  victory.pose(.58,2)
  assert(victory.root.position.y>.3)
  victory.pose(.96,2)
  assert(body.scale.y<1)
  victory.pose(1.3,2)
  assert.equal(body.scale.y,1)
  for(const t of [.15,.58,.96,1.3]){
    loss.pose(t,2)
    assert.equal(loss.root.position.y,0)
  }
  victory.dispose()
  loss.dispose()
  assert.equal(disposed,2)
})
