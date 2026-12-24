import { useEffect, useState } from 'react'
import { isOnline, fetchOnlineLeaderboard } from '../utils/supabaseClient'
import { getLeaderboardEntries } from '../utils/leaderboardUtils'
import { clock, number } from '../utils/format'
import { difficulties } from '../utils/rounds'
import { Panel, Art } from './Ui'
import { Face } from '../adventure/Parts'

const tabs = [...difficulties, {name:'Overload', category:'overload'}]
export default function Leaderboard({ onBack, account }) {
  const [tab, setTab] = useState('classic_easy')
  const [local] = useState(getLeaderboardEntries)
  const [online, setOnline] = useState(false)
  const [remote, setRemote] = useState(null)
  useEffect(() => {
    if (!online) return
    let active = true
    const controller = new AbortController()
    const timer = setTimeout(() => {
      active = false
      setRemote(false)
      controller.abort()
    }, 5000)
    fetchOnlineLeaderboard(tab, controller.signal).then(data => {
      if (active) setRemote(data?.map(item => ({
        name: item.player_name, score: item.score, time: item.elapsed_time,
        mine: !!account && item.user_id === account.id
      })) ?? false)
    }).finally(() => clearTimeout(timer))
    return () => { active = false; clearTimeout(timer); controller.abort() }
  }, [online, tab, account])
  const list = online ? remote : local[tab]
  const place = list && list.findIndex(entry => entry.mine)
  return <Panel title="Bảng xếp hạng" close={onBack} styleName="rankings">
    <div className="tabs">
      <button aria-pressed={!online} onClick={() => setOnline(false)}>Trên máy</button>
      <button disabled={!isOnline()} aria-pressed={online} onClick={() => {
        if (!online) { setRemote(null); setOnline(true) }
      }}>Trực tuyến</button>
    </div>
    <div className="tabs compact">{tabs.map(({name,category}) =>
      <button key={category} aria-pressed={category === tab} onClick={() => {
        if (category !== tab) { setRemote(null); setTab(category) }
      }}>{name}</button>)}</div>
    {!list?.length ? <div className="no-rank" role="status"><Art id={3} />
      {list === null ? 'Đang tải kỷ lục…' : list === false ? 'Chưa thể tải bảng trực tuyến.' : 'Chưa có kỷ lục ở chế độ này.'}
      {online && <button className="ui-action" onClick={() => setOnline(false)}>Xem trên máy</button>}
    </div> : <>
      <div key={tab} className="podium">{[1,0,2].map(i =>
        <div key={i} className={'podium-' + i}>
          {list[i] && <><span className="portrait"><Face face={[4,12,18][i]}/></span>
            <strong>{list[i].name}</strong></>}
          <div><b>{i+1}</b>{list[i] ? number(list[i].score) : '—'}</div>
        </div>)}</div>
      {place >= 0 && <p className="my-rank">Hạng tốt nhất của bạn · #{place + 1}</p>}
      <table><thead><tr><th>Hạng</th><th>Người chơi</th><th>Điểm</th><th>Thời gian</th></tr></thead>
        <tbody>{list.map((entry, i) => <tr className={entry.mine ? 'mine' : ''} key={i}>
          <td>{i+1}</td><td>{entry.name}</td><td>{number(entry.score)}</td><td>{clock(entry.time)}</td>
        </tr>)}</tbody></table>
    </>}
  </Panel>
}
