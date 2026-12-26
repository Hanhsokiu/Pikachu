import { useEffect, useRef, useState } from 'react'
import { lobby, request, watchDuel, playerCards } from './online'
import { duelRun } from './duels'
import { pikachuAudio } from '../utils/pikachuAudio'
import { buzz } from '../utils/format'

export function useDuel(room, account, current, dispatch, rematch) {
  const [race,setRace]=useState(room)
  const [problem,setProblem]=useState('')
  const [result,setResult]=useState(null)
  const connection=useRef(null)
  const id=account?.id
  const rivalId=room?.host===id?room?.guest:room?.host
  const [opponent,setOpponent]=useState(null)
  useEffect(()=>{
    if(!rivalId)return
    const controller=new AbortController()
    playerCards([rivalId],controller.signal).then(cards=>{
      if(!controller.signal.aborted)setOpponent(cards.get(rivalId))
    })
    return ()=>controller.abort()
  },[rivalId])
  useEffect(()=>{
    if (!room) return
    let live=true, settled=false, loading=false, moving=false, sent=false
    let reaction='', alarm=0, lastRead=0, asked=false
    let checkTimer, progressTimer, retryTimer
    const host=room.host===id
    // Check membership and start the verifier during the countdown instead of on the last tile.
    const prepare=setTimeout(()=>{
      request({action:'duel_ready',room:room.code}).catch(()=>{
        if(live && !settled) setProblem('Đang kết nối lại máy chủ xác thực…')
      })
    },0)
    async function next(code) {
      if (moving) return
      moving=true
      try {
        const child=await lobby('read',code)
        if(live) rematch(child)
      } catch {
        moving=false
        if(live) setProblem('Đang vào lại phòng…')
      }
    }
    function receive(row) {
      if (!live || row.code!==room.code || (settled && !row.winner)) return
      if(row.winner && !settled) {
        settled=true
        const game=current.current
        const run=duelRun(row,id,game)
        current.current={...game,status:'ended'}
        setResult(run)
        dispatch({type:'result',at:Date.parse(row.ended),run})
        pikachuAudio.setPhase('end')
        if (run.draw) pikachuAudio.playSound('back')
        else pikachuAudio.result(run.win,run.win?2:0)
        buzz()
      }
      setRace(row)
      if (row.next_code && asked) next(row.next_code)
      if (settled) return
      const rival=host?row.b:row.a
      const level=rival>=29?2:rival>=27?1:0
      if(level>alarm){
        alarm=level
        pikachuAudio.playSound('alarm',{rate:level===2?1.2:1})
        if(level===2) pikachuAudio.intensity(3)
        buzz()
      }
      if (row.first_at && !checkTimer) {
        const delay=Date.parse(row.first_at)+320-Date.now()-room.offset
        checkTimer=setTimeout(()=>{checkTimer=null;read()},Math.max(25,Math.min(320,delay)))
      }
    }
    async function read() {
      if(!live || loading || (settled && !asked)) return
      loading=true
      lastRead=Date.now()
      try {
        const row=await lobby('read',room.code,current.current.matched,reaction)
        if(live) {setProblem('');receive(row)}
      } catch {
        if(live) setProblem('Mất kết nối · Đang thử lại…')
      } finally { loading=false }
    }
    function progress(emoji) {
      if(emoji) reaction=emoji
      if (!progressTimer) progressTimer=setTimeout(()=>{
        progressTimer=null
        read()
      },Math.max(0,450-(Date.now()-lastRead)))
    }
    async function finish(events,duration) {
      if (sent || settled || !live) return
      sent=true
      try {
        const row=await request({action:'duel',room:room.code,events,duration})
        if(live) {setProblem('');receive(row);read()}
      } catch {
        if(!live || settled) return
        sent=false
        setProblem('Chưa xác thực được · Đang thử lại…')
        if (Date.now()-current.current.start<124000)
          retryTimer=setTimeout(()=>finish(events,duration),1200)
        read()
      }
    }
    async function action(op) {
      if(op==='again') asked=true
      if(op==='cancel') asked=false
      try {
        const row=await lobby(op,room.code)
        if(live) {setProblem('');receive(row)}
      } catch {
        if(live) setProblem(op==='again'?'Không thể tái đấu. Hãy tìm trận mới.':'Mất kết nối · Đang thử lại…')
      }
    }
    connection.current={progress,finish,action}
    const stop=watchDuel(room.code,receive)
    const interval=setInterval(read,2400)
    window.addEventListener('online',read)
    document.addEventListener('visibilitychange',read)
    read()
    return ()=>{
      live=false
      stop()
      clearInterval(interval)
      clearTimeout(prepare)
      clearTimeout(checkTimer)
      clearTimeout(progressTimer)
      clearTimeout(retryTimer)
      window.removeEventListener('online',read)
      document.removeEventListener('visibilitychange',read)
      pikachuAudio.intensity(0)
    }
  },[room,id,dispatch,current,rematch])
  return {race,result,problem,connection,opponent}
}
