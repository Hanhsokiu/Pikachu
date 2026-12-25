import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { shop, change, empty, summary, merge } from '../src/player/model.js'
import { outfits, quote, wardrobe, worn } from '../src/player/wardrobe.js'
import { makeBuddy } from '../src/player/buddy.js'
import { decks, scenery } from '../src/player/themes.js'
import { difficulties } from '../src/utils/rounds.js'

const asset=path=>assert.ok(existsSync(new URL('../public'+path,import.meta.url)),path)

test('Every scene has distinct artwork and a lightweight preview',()=>{
  const skins=shop.filter(item=>item.slot==='skin')
  assert.equal(new Set(skins.map(item=>scenery[item.value][0])).size,skins.length)
  for(const {value} of skins){
    asset(scenery[value][0])
    asset('/shop/preview/'+value+'.webp')
  }
})

test('No deck aliases two different tile values, even on expert boards',()=>{
  const count=Math.max(...difficulties.map(mode=>mode.types))
  const art=new Set()
  for(const item of shop.filter(it=>it.slot==='deck')){
    const deck=decks[item.value]
    assert.ok(deck.tiles.length>=count)
    assert.equal(new Set(deck.tiles).size,deck.tiles.length)
    assert.ok(deck.tiles.every(t=>Number.isInteger(t)&&t>=0&&t<(deck.art?25:36)))
    if(item.value){
      asset('/shop/'+deck.art+'.webp')
      assert.equal(new Set(deck.labels).size,deck.tiles.length)
      assert.ok(!art.has(deck.art))
      art.add(deck.art)
    }
  }
})

test('Original purchases retain their IDs, cost and equipped state after sync',()=>{
  assert.equal(shop.length,new Set(shop.map(i=>i.id)).size)
  const old={...empty(),claims:{start:2000},owned:{'skin-dusk':10,'deck-18':20,'frame-ruby':30},
    gear:{skin:'skin-dusk',deck:'deck-18',frame:'frame-ruby',at:30}}
  const p=merge(empty(),old)
  const before=summary(p)
  assert.equal(before.wallet,730)
  assert.equal(before.equipped.deck,18)
  assert.equal(before.equipped.skin,'dusk')
  assert.equal(before.equipped.frame,'ruby')
  assert.equal(change(p,{type:'buy',id:'skin-galaxy'}),p)
  assert.equal(change(p,{type:'buy',id:'frame-season'}),p)
  const after=change(p,{type:'buy',id:'deck-41'},40)
  const again=summary(change(after,{type:'buy',id:'deck-18'},50))
  assert.equal(again.wallet,180)
  assert.equal(again.equipped.deck,18)
})

test('Collections fit every pet, bill only missing pieces and build finite 3D models',()=>{
  const {owned,equipped}=summary(empty())
  for(const pet of wardrobe.filter(i=>i.slot==='pet')){
    for(const {clothes} of outfits){
      const look={...worn(equipped),pet:pet.value,...clothes}
      const {pieces,total}=quote(look,owned)
      const bought=new Set([...owned,...pieces.map(item=>item.id)])
      assert.equal(quote(look,bought).total,0)
      assert.ok(total>0)
      const model=makeBuddy(look)
      model.pose(2,.45)
      model.root.updateMatrixWorld()
      model.root.traverse(node=>assert.ok(node.matrixWorld.elements.every(Number.isFinite)))
      model.dispose()
    }
  }
})
