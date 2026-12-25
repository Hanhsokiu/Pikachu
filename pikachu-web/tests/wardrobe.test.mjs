import test from 'node:test'
import assert from 'node:assert/strict'
import { change,summary,empty,merge } from '../src/player/model.js'
import { worn,quote,wardrobe } from '../src/player/wardrobe.js'

test('Outfit preview is free, checkout requires the full balance and current total',()=>{
  const p=empty()
  const s=summary(p)
  const look={...worn(s.equipped),hat:'cap',pants:'sand'}
  const total=quote(look,s.owned).total
  assert.equal(total,700)
  assert.deepEqual(p,empty())
  const action={type:'dress',look,total}
  assert.equal(change(p,action),p)
  const rich={...p,claims:{start:850}}
  assert.equal(change(rich,{...action,total:0}),rich)
  assert.equal(change(rich,{...action,look:{...look,hat:'invalid'}}),rich)
  const bought=change(rich,action,1000)
  assert.equal(summary(bought).wallet,150)
  assert.deepEqual(worn(summary(bought).equipped),look)
  assert.equal(change(bought,action,1001),bought)
  const reset=change(bought,{type:'dress',total:0,look:worn(s.equipped)},1100)
  assert.equal(summary(reset).equipped.hat,'bare')
  const again=change(reset,{...action,total:0},1200)
  assert.equal(summary(again).wallet,150)
  assert.equal(summary(again).equipped.hat,'cap')
})

test('The wardrobe merges older saves, independent favorites and paid outfits',()=>{
  const old={...empty(),claims:{start:20000}}
  delete old.looks
  const base=worn(summary(old).equipped)
  const a=change(old,{type:'favorite',index:0},10)
  const dressed=change(old,{type:'dress',look:{...base,pet:'bear'},total:1800},20)
  const b=change(dressed,{type:'favorite',index:1},30)
  const saved=merge(b,a)
  assert.equal(saved.looks[0].look.pet,'cat')
  assert.equal(saved.looks[1].look.pet,'bear')
  assert.equal(summary(saved).wallet,18200)
  assert.equal(summary(saved).equipped.pet,'bear')
  for(const item of wardrobe)assert(quote({...base,[item.slot]:item.value},new Set()))
})
