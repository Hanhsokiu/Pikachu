import { usePlayer } from '../player/usePlayer'
import { useEffect, useState } from 'react'
import { isOnline, fetchOnlineLeaderboard, fetchLegacyLeaderboard } from '../utils/supabaseClient'
import { getLeaderboardEntries } from '../utils/leaderboardUtils'
import { clock, number } from '../utils/format'
import { difficulties } from '../utils/rounds'
import { Panel, Art } from './Ui'
import { Cast, Portrait } from '../player/Showcase.jsx'
import { Preview } from '../player/Wardrobe.jsx'
import { piece,slots } from '../player/wardrobe'
import { ownCard,safeLook } from '../player/showcase'
import { playerCards } from '../player/online'
import { playerName } from '../utils/playerName'

const tabs = [...difficulties, ...Object.entries({overload:'Overload',evolve:'Tiến hóa',daily:'Hôm nay',blitz:'Blitz',adventure:'Vượt ải',duel:'Đấu đôi'}).map(([category,name])=>({category,name}))]
const legacyTabs = [
  {name:'Dễ · 6×6',category:'classic_easy'}, {name:'Vừa · 10×10',category:'classic_normal'},
  {name:'Khó · 14×14',category:'classic_hard'}, {name:'Overload',category:'overload'},
]
const tier=place=>place<=10?'Huyền thoại':place<=25?'Cao thủ':place<=50?'Kim cương':place<=100?'Bạch kim':place<=250?'Vàng':place<=500?'Bạc':'Đồng'
export default function Leaderboard({ onBack, account }) {
  const {p,info,dispatch}=usePlayer()
  const [period,setPeriod]=useState('all')
  const [friends,toggle]=useState(false)
  const [tab, setTab] = useState('classic_easy')
  const [local] = useState(getLeaderboardEntries)
  const [source, setSource] = useState('local')
  const online = source !== 'local'
  const legacy = source === 'legacy'
  function selectSource(next) {
    if (source === next) return
    if (next === 'legacy' && !legacyTabs.some(t => t.category === tab)) setTab('classic_easy')
    setRemote(null)
    setSource(next)
  }
  const [remote, setRemote] = useState(null)
  const [selected,inspect]=useState(null)
  useEffect(() => {
    if (!online) return
    let active = true
    const controller = new AbortController()
    const timer = setTimeout(() => {
      active = false
      setRemote(false)
      controller.abort()
    }, 5000)
    const result = legacy ? fetchLegacyLeaderboard(tab, controller.signal) :
      fetchOnlineLeaderboard(tab, controller.signal,period,friends?Object.keys(p.peers||{}).filter(id=>p.peers[id].on):null)
    result.then(data => {
      if (!active)return
      const rows=data?.map(item => ({
        place:item.place, id:item.user_id,name: item.player_name, score: item.score, time: item.elapsed_time,
        mine: !!account && item.user_id === account.id
      })) ?? false
      setRemote(rows)
      if(!legacy && rows.length){
        playerCards(rows.map(row=>row.id),controller.signal).then(cards=>{
          if(active && cards.size)setRemote(rows.map(row=>({...row,...cards.get(row.id)})))
        })
      }
    }).finally(() => clearTimeout(timer))
    return () => { active = false; clearTimeout(timer); controller.abort() }
  }, [online, legacy, tab, account,period,friends,p.peers])
  const past=info.history.filter(r=>!r.assist&&r.mode===tab&&(r.win||['overload','evolve','blitz'].includes(tab))&&(tab!=='daily'||r.day===info.day))
    .map(r=>({...ownCard(info),name:r.mode==='adventure'?r.label:'Bạn',score:r.score,time:r.time}))
  const list = online ? remote && remote.map(row=>row.mine&&!legacy?{...row,...ownCard(info,row.name)}:row) :
    [...(local[tab]||[]).map(row=>({...row,look:row.look?safeLook(row.look):null})),...past]
      .sort((a,b)=>b.score-a.score||a.time-b.time).slice(0,50)
  const place = list ? list.findIndex(entry => entry.mine) : -1
  const podium=[1,0,2]
  function identity(entry,i,mini=false){
    const content=<>{mini&&<Portrait small look={entry.look}/>}<strong>{entry.name}</strong></>
    if(!entry.look)return <span className="rank-person">{content}</span>
    return <button className="rank-person" aria-label={'Xem nhân vật của '+entry.name}
      onClick={()=>inspect({...entry,place:entry.place||i+1})}>{content}</button>
  }
  return <Panel title="Bảng xếp hạng" close={onBack} styleName="rankings">
    <div className="tabs">
      <button aria-pressed={!online} onClick={() => selectSource('local')}>Trên máy</button>
      <button disabled={!isOnline()} aria-pressed={online&&!legacy} onClick={() => selectSource('online')}>Trực tuyến</button>
      <button disabled={!isOnline()} aria-pressed={legacy} onClick={() => selectSource('legacy')}>Điểm cũ</button>
    </div>
    <div className="tabs compact">{(legacy?legacyTabs:tabs).map(({name,category}) =>
      <button key={category} aria-pressed={category === tab} onClick={() => {
        if (category !== tab) { setRemote(null); setTab(category) }
      }}>{name}</button>)}</div>
    {legacy&&<p>Kỷ lục trước V2 · Chỉ xem, không tính xếp hạng mùa.</p>}
    {online&&!legacy&&<div className="stock">
      {tab!=='daily'&&Object.entries({all:'Tất cả',day:'Ngày',week:'Tuần',season:'Mùa 28 ngày'}).map(([id,label])=>
        <button key={id} aria-pressed={period===id} onClick={()=>{if(id!==period){setRemote(null);setPeriod(id)}}}>{label}</button>)}
      <button aria-pressed={friends} onClick={()=>{toggle(!friends);setRemote(null)}}>Bạn theo dõi</button>
    </div>}
    {online&&!legacy&&account&&<p className="public-name">Tên của bạn · <b>{playerName(account)}</b></p>}
    {online&&!legacy&&<p>Chỉ tính điểm đã xác thực. Bấm ☆ để theo dõi bạn bè. Top 100 mỗi mùa nhận khung Quán quân khi sang mùa mới.</p>}
    {!list?.length ? <div className="no-rank" role="status"><Art id={3} />
      {list === null ? 'Đang tải kỷ lục…' : list === false ? 'Chưa thể tải bảng trực tuyến.' : 'Chưa có kỷ lục ở chế độ này.'}
      {online && <button className="ui-action" onClick={() => selectSource('local')}>Xem trên máy</button>}
    </div> : <>
      <section className="honours" aria-label="Bục vinh danh">
      <Cast cards={podium.map(i=>list[i])} poses={['wave','trophy','wave']} layout="podium" live={!selected}/>
      <div key={tab} className="podium">{podium.map(i =>
        <div key={i} className={'podium-' + i}>
          {list[i] && identity(list[i],i)}
          <div><b>{i+1}</b>{list[i] ? number(list[i].score) : '—'}</div>
        </div>)}</div>
      </section>
      {place >= 0 && <p className="my-rank">Hạng tốt nhất của bạn · #{list[place].place||place+1} {!legacy&&period==='season'&&tab!=='daily'&&tier(list[place].place)}</p>}
      <table><thead><tr><th>Hạng</th><th>Người chơi</th><th>Điểm</th><th>Thời gian</th></tr></thead>
        <tbody>{list.map((entry, i) => <tr className={entry.mine ? 'mine' : ''} key={i}>
          <td>{entry.place||i+1}</td><td>{identity(entry,i,true)}{online&&!legacy&&!entry.mine&&<button className="follow"
            aria-label={'Theo dõi '+entry.name} aria-pressed={!!p.peers?.[entry.id]?.on}
            onClick={()=>dispatch({type:'peer',id:entry.id,at:Date.now()})}>{p.peers?.[entry.id]?.on?'★':'☆'}</button>}</td><td>{number(entry.score)}</td><td>{clock(entry.time)}</td>
        </tr>)}</tbody></table>
    </>}
    {selected&&<Panel title="Hồ sơ nhân vật" close={()=>inspect(null)} styleName="rank-profile">
      <h3>{selected.name}</h3>
      <p>Hạng #{selected.place} · {number(selected.score)} điểm · {clock(selected.time)}</p>
      {selected.champion&&<strong>Đang đeo khung Quán quân mùa</strong>}
      <Preview look={selected.look}/>
      <p>Kéo để xoay · Chạm để vẫy tay</p>
      <ul>{Object.entries(slots).map(([key,label])=><li key={key}>{label}<b>{piece(selected.look,key).name}</b></li>)}</ul>
      <button className="ui-action" onClick={()=>inspect(null)}>Về bảng xếp hạng</button>
    </Panel>}
  </Panel>
}
