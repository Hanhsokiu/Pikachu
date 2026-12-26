import {test} from 'node:test'
import assert from 'node:assert/strict'
import {change,empty,merge,summary} from '../src/player/model.js'
import {weekStart} from '../src/player/missions.js'
import {dayNumber} from '../src/utils/rounds.js'

const monday=Date.parse('2026-12-27T17:00:00Z')
const day=dayNumber(monday), ms=86400000
const play=(p,id,fields={},at=monday)=>change(p,{type:'result',run:{
  id,mode:'classic_easy',time:32,score:100,win:true,pairs:32,combo:0,...fields,
}},at)
const group=(p,name,at=monday)=>change(p,{type:'claimGroup',group:name,day:dayNumber(at)},at)
const task=(info,group,stat)=>info.missions[group].find(q=>q.stat===stat)

test('Vietnam calendar rolls the weekly book on Monday and rotates one daily challenge',()=>{
  assert.equal(weekStart(day),day)
  assert.equal(weekStart(dayNumber(monday-1)),day-7)
  assert.equal(weekStart(day+6),day)
  const ids=new Set()
  for(let i=0;i<7;i++){
    const book=summary(empty(),day+i).missions
    assert.equal(book.day.length,10)
    assert.equal(book.week.length,10)
    assert.equal(book.career.length,32)
    assert.equal(new Set(Object.values(book).flat().map(q=>q.key)).size,52)
    ids.add(book.day.at(-2).label)
  }
  assert.equal(ids.size,7)
  const p=play(empty(),'before',{},monday-1)
  const info=summary(p,day)
  assert.equal(info.week.pairs,0)
  assert.equal(info.today.pairs,0)
  assert.equal(info.stats.pairs,32)
  assert.equal(change(p,{type:'claimGroup',group:'day',day:day-1},monday),p)
  assert.equal(change(p,{type:'claim',key:(day-1)+'-visit'},monday),p)
})

test('Five objectives unlock a chest without PvP or claiming each task first',()=>{
  const p=play(empty(),'first',{combo:11,pairs:108})
  const info=summary(p,day)
  assert.equal(task(info,'day','chest').ready,true)
  const total=info.missions.day.filter(q=>q.ready).reduce((n,q)=>n+q.gold,0)
  const next=group(p,'day')
  assert.equal(next.claims[day+'-chest'],400)
  assert.equal(summary(next,day).wallet-info.wallet,total)
  assert.equal(group(next,'day'),next)
  assert.equal(group(next,'career'),next)
  assert.equal(change(next,{type:'claim',id:2},monday),next)
  assert.equal(group(next,'unknown'),next)
  const old={...p,claims:{[day+'-2']:200,[day+'-chest']:400}}
  assert.equal(summary(group(old,'day'),day).wallet,summary(next,day).wallet)
  assert.deepEqual(merge(next,group(old,'day')).claims,next.claims)
})

test('Only active survival runs, distinct perfect levels and completed PvP wins count',()=>{
  let p=play(empty(),'afk',{mode:'overload',pairs:0,time:300,win:false})
  assert.equal(task(summary(p,day),'day','survival').ready,false)
  p=play(p,'active',{mode:'evolve',time:185,win:false})
  for(const reason of ['disconnect','quit','finish','timeout'])p=play(p,reason,{mode:'duel',reason})
  for(let i=0;i<3;i++)p=play(p,'adv'+i,{mode:'adventure',stars:3,level:1})
  p=play(p,'extra',{mode:'classic_hard'})
  const info=summary(p,day)
  assert.equal(info.week.fairWins,2)
  assert.equal(info.week.perfect,1)
  assert.equal(info.week.days,1)
  assert.equal(info.week.variety,4)
  assert.equal(task(info,'week','survival').ready,true)
  assert.equal(task(info,'week','fairWins').ready,false)
})

test('Weekly chest works without PvP and cannot be paid twice',()=>{
  let p=empty()
  for(let i=0;i<6;i++){
    p=play(p,'c'+i,{},monday+i*ms)
    p=play(p,'a'+i,{mode:'adventure',level:i+1,clean:true,stars:3},monday+i*ms)
  }
  p=play(p,'b',{mode:'blitz',score:1300,win:false})
  const at=monday+6*ms
  const chest=task(summary(p,day+6),'week','chest')
  assert.equal(chest.ready,true)
  const once=change(p,{type:'claim',key:chest.key},at)
  assert.equal(once.claims[chest.key],360)
  assert.equal(change(once,{type:'claim',key:chest.key},at),once)
  assert.equal(change(p,{type:'claim',key:chest.key},at+ms),p)
})

test('Career tiers survive week boundaries and merging simultaneous offline claims',()=>{
  let p=empty()
  for(let i=0;i<5;i++){
    p=play(p,'a'+i,{mode:'daily',pairs:100},monday+i*ms)
    p=play(p,'b'+i,{mode:'daily',pairs:100},monday+i*ms)
  }
  const info=summary(p,day+4)
  assert.equal(info.week.days,5)
  assert.equal(info.stats.dailyDays,5)
  assert.equal(info.missions.career.filter(q=>q.stat==='pairs'&&q.ready).length,2)
  const claimed=group(group(p,'career',monday+4*ms),'week',monday+4*ms)
  const later=group(p,'career',monday+8*ms)
  const merged=merge(claimed,later)
  assert.equal(summary(merged,day+8).wallet,summary(claimed,day+4).wallet)
  assert.equal(group(merged,'career',monday+8*ms),merged)
  assert.equal(group(merged,'week',monday+8*ms),merged)
  assert.equal(task(summary(merged,day+8),'week','days').done,false)
})

test('Batch check-in retains day 3, 5 and 7 equipment and ignores forged gold',()=>{
  let p=empty()
  for(let i=0;i<7;i++)p=group(p,'day',monday+i*ms)
  assert.equal(summary(p,day+6).wallet,2450)
  for(const key of ['beam-cyan','hero-12','frame-ruby'])assert.equal(p.owned[key],-1)
  assert.equal(change(p,{type:'claim',key:'career-pairs-200',gold:999},monday),p)
  assert.equal(change(p,{type:'claim',id:'chest',gold:999},monday),p)
})
