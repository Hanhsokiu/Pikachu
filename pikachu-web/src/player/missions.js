// Daily IDs 0–4 and 'chest' are already in cloud saves. Never reorder them.
export const quests = [
  ['Vượt 3 màn', 'adventure', 3, 150],
  ['Nối 100 cặp', 'pairs', 100, 100],
  ['Đạt chuỗi 10', 'combo', 10, 200],
  ['Sinh tồn 90 giây', 'survival', 90, 150],
  ['Thắng thử thách ngày', 'daily', 1, 500],
]
export const gifts = [100, 200, 250, 300, 350, 500, 750]
export const weekStart = day => day - ((day + 3) % 7 + 7) % 7
const daily = [
  ['warmup','Nối 6 cặp','pairs',6,20,0],
  ['first','Thắng 1 ván','won',1,35,0],
  ...quests.map(([name,stat,goal,gold],i)=>[i,name,stat,goal,gold,[1,1,2,1,2][i]]),
]
const rotation = [
  ['classic','Thắng 1 ván Cổ điển','classic',1,50,0],
  ['rapid','Ghi 400 điểm trong 1 ván Blitz','blitz',400,65,1],
  ['focused','Vượt 1 ải không gợi ý','clean',1,55,0],
  ['zen','Hoàn thành 1 ván Zen','zen',1,55,0],
  ['varied','Chơi 3 chế độ khác nhau','variety',3,75,1],
  ['perfect','Giành 3 sao trong 1 ải','perfect',1,90,1],
  ['points','Ghi 600 điểm trong 1 ván','points',600,55,0],
]
const weekly = [
  ['variety','Chơi 3 chế độ khác nhau','variety',3,80,0],
  ['pairs','Nối 350 cặp','pairs',350,110,1],
  ['days','Chơi vào 4 ngày khác nhau','days',4,140,1],
  ['classic','Thắng 5 ván Cổ điển','classic',5,120,1],
  ['clean','Vượt 6 ải không gợi ý','clean',6,160,1],
  ['blitz','Ghi 1.200 điểm trong 1 ván Blitz','blitz',1200,180,2],
  ['duel','Thắng 3 trận PvP trọn vẹn','fairWins',3,180,2],
  ['survival','Sinh tồn 180 giây','survival',180,220,2],
  ['perfect','Giành 3 sao ở 8 ải khác nhau','perfect',8,230,2],
]
const journeys = [
  ['pairs','Nối cặp','cặp',[200,1000,5000,20000]],
  ['levels','Chinh phục bản đồ','ải',[5,20,50,100]],
  ['stars','Sưu tập sao','sao',[20,75,160,300]],
  ['classic','Thắng Cổ điển','ván',[3,15,50,150]],
  ['days','Ngày có chơi','ngày',[3,10,30,90]],
  ['survival','Kỷ lục sinh tồn','giây',[100,150,240,360]],
  ['dailyDays','Thắng thử thách ngày','ngày',[2,7,20,60]],
  ['fairWins','Thắng PvP trọn vẹn','trận',[2,10,30,100]],
]
export const missionHints = {
  survival:'Trong một ván Overload hoặc Tiến hóa có ít nhất 10 cặp đã nối.',
  combo:'Nối liên tiếp trong Vượt ải, Blitz hoặc Overload.',
  fairWins:'Không tính bỏ cuộc hoặc mất kết nối.',
  clean:'Vượt ải không dùng gợi ý.',
  variety:'Các độ khó Cổ điển tính chung một chế độ.',
  days:'Mỗi ngày cần nối ít nhất một cặp.',
  dailyDays:'Mỗi ngày chỉ tính một lần.',
  levels:'Mỗi màn chỉ tính một lần.',
  stars:'Cộng số sao cao nhất của từng màn.',
}

// Stats measured in distinct days, levels and modes must survive multi-device merges.
export function distinctProgress() {
  const days=new Set(), dailyDays=new Set(), perfect=new Set(), modes=new Set()
  let fairWins=0, activeSurvival=0
  return {
    count(r) {
      if(r.pairs>0){
        days.add(r.day)
        modes.add(r.mode.startsWith('classic_')?'classic':r.mode)
      }
      if(r.pairs>=10 && (r.mode==='overload'||r.mode==='evolve')){
        activeSurvival=Math.max(activeSurvival,r.time)
      }
      if(!r.win)return
      if(r.mode==='daily')dailyDays.add(r.boardDay ?? r.day)
      if(r.mode==='adventure' && r.stars===3)perfect.add(r.level)
      if(r.mode==='duel' && r.pairs>0 && ['finish','timeout'].includes(r.reason))fairWins++
    },
    values:()=>({days:days.size,dailyDays:dailyDays.size,perfect:perfect.size,variety:modes.size,fairWins,activeSurvival}),
  }
}

function row(claims,key,label,count,goal,gold,difficulty,extra={}) {
  const done=Object.hasOwn(claims,key)
  const value=done?goal:Math.min(goal,count||0)
  return {key,label,value,goal,gold,difficulty,done,ready:!done&&value>=goal,...extra}
}
const progress=(stats,stat)=>stat==='survival'?stats.activeSurvival:stats[stat]
function period(claims,stats,entries,prefix,chest,label,bonus) {
  const rows=entries.map(([id,name,stat,goal,gold,diff])=>
    row(claims,prefix+id,name,progress(stats,stat),goal,gold,diff,{stat}))
  const complete=rows.filter(q=>q.ready||q.done).length
  rows.push(row(claims,prefix+chest,label,complete,5,bonus,2,{stat:'chest'}))
  return rows
}
export function missionBook({day,chain,today,week,stats},claims) {
  const start=weekStart(day)
  const visit=day+'-visit'
  const book={
    day:[row(claims,visit,'Điểm danh',1,1,claims[visit]||gifts[chain%7],0,{stat:'visit'}),
      ...period(claims,today,[...daily,rotation[day-start]],day+'-','chest','Rương ngày',400)],
    week:period(claims,week,weekly,'week-'+start+'-','chest','Rương tuần',360),
    career:journeys.flatMap(([stat,name,unit,goals])=>goals.map((goal,i)=>
      row(claims,'career-'+stat+'-'+goal,name+' · '+goal.toLocaleString('vi-VN')+' '+unit,progress(stats,stat),goal,
        [60,140,300,600][i],Math.min(i,2),{stat,tier:i+1}))),
  }
  return book
}

// Resolve all amounts from the current merged save, including multi-claim and midnight.
export function collect(p,info,action) {
  const book=info.missions
  const key=action.key ?? info.day+'-'+action.id
  const batch=action.type==='claimGroup'
  if(batch && (!Object.hasOwn(book,action.group)||action.day!==info.day))return p
  const rows=batch?book[action.group]:Object.values(book).flat().filter(q=>q.key===key)
  const ready=rows.filter(q=>q.ready)
  if(!ready.length)return p
  const claims={...p.claims}
  let owned=p.owned
  for(const q of ready){
    claims[q.key]=q.gold
    if(q.stat==='visit'){
      const gift={2:'beam-cyan',4:'hero-12',6:'frame-ruby'}[info.chain%7]
      if(gift && !owned[gift])owned={...owned,[gift]:-1}
    }
  }
  return {...p,claims,owned}
}
