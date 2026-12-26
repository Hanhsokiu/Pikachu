import { piece, slots, wardrobe, worn } from './wardrobe.js'

export const basicLook = Object.fromEntries(wardrobe.filter(x=>!x.cost).map(x=>[x.slot,x.value]))

// Ignore unknown items from newer clients. An appearance never grants inventory.
export function safeLook(look) {
  return Object.fromEntries(Object.keys(slots).map(slot=>[
    slot, typeof look?.[slot]==='string' && piece(look,slot) ? look[slot] : basicLook[slot],
  ]))
}

export function cardsFor(rows) {
  return new Map((rows || []).map(({user_id,nickname,look,champion})=>
    [user_id,{name:nickname,look:safeLook(look),champion:champion===true}]))
}

export function ownCard(info,name='Bạn') {
  return {name,look:worn(info.equipped),champion:info.equipped.frame==='season'}
}

export function adventurePose(won,stars,level,last) {
  if(!won)return 'encourage'
  if(level===last)return 'finale'
  if(level%10===0)return 'trophy'
  return stars===3?'spin':stars===2?'jump':'wave'
}

export function personalBest(g,history) {
  if(!(g.overload || g.difficulty==='blitz') || g.score<=0)return false
  return !history.some(r=>r.mode===g.difficulty && r.score>=g.score)
}

export function roundPose(g,record) {
  if(record)return 'trophy'
  if(g.status==='won')return 'jump'
  return g.overload || g.difficulty==='blitz'?'wave':'encourage'
}

export function duelPoses({win,draw,reason}) {
  if(draw || reason==='disconnect' || reason==='quit')return ['wave','wave']
  return win?['trophy','encourage']:['encourage','trophy']
}
