export function duelReward(run) {
  if (['quit','disconnect'].includes(run.reason) || !run.pairs) return { gold:0, xp:0 }
  if (run.win) return { gold:50, xp:20 }
  return run.draw ? { gold:25, xp:10 } : { gold:10, xp:5 }
}

export function duelRun(room, user, game) {
  const host = user === room.host
  const mine = host ? room.a : room.b
  const pairs = room.reason === 'timeout' ? mine : Math.max(mine,game.matched)
  const win = room.winner === user, draw = room.winner === 'draw'
  const ms = Math.max(0,Math.min(120000,Date.parse(room.ended)-Date.parse(room.starts)))
  return {
    id:'duel-'+room.code+'-'+Date.parse(room.starts), mode:'duel', opponent:host ? room.guest : room.host,
    label:'PvP · '+(draw?'Hòa':win?'Thắng':'Thua'), win, draw, pairs, reason:room.reason,
    time:Math.floor(ms/1000), ms, score:game.score, combo:game.peak,
    rival:host ? room.b : room.a,
  }
}

export function duelStats(history, opponent) {
  const runs=history.filter(r=>r.mode==='duel' && r.opponent && (!opponent || opponent===r.opponent))
  let best=null, streak=0, longest=0
  for (const run of runs) {
    streak=run.win ? streak+1 : 0
    longest=Math.max(longest,streak)
    if (run.pairs===32 && run.win && run.reason==='finish') best=Math.min(best??Infinity,run.ms)
  }
  const wins=runs.filter(r=>r.win).length, draws=runs.filter(r=>r.draw).length
  const ended=runs.findIndex(r=>!r.win)
  return {games:runs.length,wins,draws,losses:runs.length-wins-draws,
    rate:Math.round(100*wins/(runs.length||1)),best,longest,streak:ended<0?runs.length:ended}
}
