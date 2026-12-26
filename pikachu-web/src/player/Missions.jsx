import {useState} from 'react'
import {Art} from '../components/Ui'
import {number} from '../utils/format'
import {dayNumber} from '../utils/rounds'
import {pikachuAudio} from '../utils/pikachuAudio'
import {gifts,missionHints,weekStart} from './missions.js'
import {usePlayer} from './usePlayer'
import './missions.css'

const tabs={day:'Hôm nay',week:'Tuần',career:'Dài hạn'}
const grades=['Dễ','Vừa','Khó']
const lengths={day:['1 ván ngắn','Vài ván','Cần kỹ năng'],week:['Vài ván','Nhiều lượt','Cần kỹ năng']}
const icons={pairs:1,classic:6,clean:3,adventure:3,combo:2,survival:2,duel:5,fairWins:5,blitz:2,perfect:3,levels:3,stars:3,dailyDays:4}
function Reward({task:q,claim}) {
  return <button className="quest-reward" disabled={!q.ready} onClick={()=>claim(q)}
    aria-label={q.done?'Đã nhận '+q.label:(q.ready?'Nhận ':'Phần thưởng ')+number(q.gold)+' xu · '+q.label}>
    {q.done?'✓ Đã nhận':<>{q.ready?'Nhận ': '+'}{number(q.gold)} <span aria-hidden="true">🪙</span></>}
  </button>
}

function Task({task:q,claim}) {
  return <article className={'quest-line grade-'+q.difficulty+(q.done?' collected':q.ready?' available':'')}>
    <div className="quest-copy">
      <small>{grades[q.difficulty]}{q.tier?' · Mốc '+q.tier+'/4':''}</small>
      <strong>{q.label}</strong>
      {missionHints[q.stat]&&<span>{missionHints[q.stat]}</span>}
    </div>
    <Reward task={q} claim={claim}/>
    <div className="quest-track">
      <progress value={q.value} max={q.goal} aria-label={q.label}/>
      <b>{number(q.value)} / {number(q.goal)}</b>
    </div>
  </article>
}

export default function Missions({open}) {
  const {info,dispatch}=usePlayer()
  const [group,setGroup]=useState('day')
  const {missions,day,chain}=info
  const rows=missions[group]
  const visit=missions.day[0]
  const index=(chain-(visit.done?1:0))%7
  const chest=rows.find(q=>q.stat==='chest')
  const tasks=rows.filter(q=>!['visit','chest'].includes(q.stat))
  const amount=rows.reduce((sum,q)=>sum+(q.ready?q.gold:0),0)
  const complete=tasks.filter(q=>q.done||q.ready).length
  const [notice,say]=useState('')
  function claim(task){
    const at=Date.now()
    if(dayNumber(at)!==day){say('Đã sang ngày mới. Đang cập nhật…');return}
    dispatch(task?{type:'claim',key:task.key,at}:{type:'claimGroup',group,day,at})
    say('Đã nhận +'+number(task?.gold??amount)+' xu')
    pikachuAudio.playSound('energy')
  }
  const remaining=7-(day-weekStart(day))
  const schedule={day:'Làm mới lúc 0 giờ Việt Nam',week:'Làm mới 0 giờ thứ Hai · '+(remaining===1?'Ngày mai':'Còn '+remaining+' ngày'),career:'Tích lũy lâu dài · Không đặt lại'}
  return <section className="mission-board">
    <nav aria-label="Thời hạn nhiệm vụ">
      {Object.entries(tabs).map(([key,label])=><button key={key} aria-pressed={group===key}
        onClick={()=>{setGroup(key);say('')}}>{label}
        {missions[key].some(q=>q.ready)&&<i aria-label="Có quà"/>}
      </button>)}
    </nav>
    <div className={'quest-banner cycle-'+group}>
      <Art id={chest?4:3}/>
      <div>
        <strong>{chest?chest.label:'Hành trình cao thủ'}</strong>
        <span>{chest?'Hoàn thành 5 nhiệm vụ bất kỳ':complete+' / '+tasks.length+' mốc hoàn thành'}</span>
        <progress aria-label="Tiến độ" value={chest?.value??complete} max={chest?.goal??tasks.length}/>
        <small>{chest?chest.value+' / '+chest.goal+' · ':''}{schedule[group]}</small>
      </div>
      {chest&&<Reward task={chest} claim={claim}/>}
    </div>
    <div className="quest-tools">
      <span role="status">{notice||(chest?'Hoàn thành '+complete+'/'+tasks.length:'8 hành trình · 4 mốc')}</span>
      <button disabled={!amount} onClick={()=>claim()}>{amount?'Nhận tất cả · '+number(amount)+' 🪙':'Chưa có quà mới'}</button>
    </div>
    {group==='day'&&<details className="daily-gifts" open={!visit.done}>
      <summary>Điểm danh · {chain} ngày liên tiếp {visit.done?'✓':''}</summary>
      <div className="week">
        {gifts.map((amount,i)=><span key={i} className={i===index?'today':''}>N{i+1}<b>{i<index||i===index&&visit.done?'✓':amount}</b></span>)}
      </div>
      <small>Ngày 3 mở Sấm xanh · Ngày 5 mở Cáo · Ngày 7 mở khung Hồng ngọc</small>
      {!visit.done&&<Reward task={visit} claim={claim}/>}
    </details>}
    <p>Tiến độ cập nhật khi kết thúc ván.</p>
    {group==='career'?tasks.filter(q=>q.tier===1).map(({stat})=>{
      const track=tasks.filter(q=>q.stat===stat)
      const next=track.find(q=>!q.done)||track.at(-1)
      return <details className="quest-path" key={stat}>
        <summary>
          <Art id={icons[stat]??1}/>
          <div><strong>{next.label}</strong><span>{next.done?'Đã nhận đủ 4 mốc':'Mốc '+next.tier+'/4 · '+number(next.value)+' / '+number(next.goal)}</span></div>
          <b>{next.done?'✓':next.ready?'Nhận': '+'+next.gold+' 🪙'}</b>
        </summary>
        {track.map(q=><Task task={q} key={q.key} claim={claim}/>)}
      </details>
    }):grades.map((grade,i)=><section key={grade} className="quest-set">
      <h3>{(group==='day'?['Khởi động','Tăng tốc','Thử sức']:['Khởi động','Kiên trì','Chinh phục'])[i]} <small>· {lengths[group][i]}</small></h3>
      {tasks.filter(q=>q.difficulty===i).map(q=><Task task={q} key={q.key} claim={claim}/>)}
    </section>)}
    <button className="ui-action subtle" onClick={open}>Dùng xu thử trang phục</button>
  </section>
}
