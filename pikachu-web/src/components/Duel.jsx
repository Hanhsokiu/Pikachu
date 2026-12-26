import { useEffect, useState } from 'react'
import { Confetti, Glyph, Panel } from './Ui'
import { FaceOff } from '../player/Showcase.jsx'
import { duelReward, duelStats } from '../player/duels'
import { usePlayer } from '../player/usePlayer'
import { clock } from '../utils/format'
import './duel.css'

export function DuelMeter({mine,count,emoji,close}) {
  return <aside className={'duel-meter '+(mine?'me':'them')+(!mine&&count>=29?' rush':'')}>
    <span>{mine?'Bạn':'Đối thủ'} {emoji}</span>
    <b>{count}<small>/32</small></b>
    <progress value={count} max="32" aria-label={mine?'Bạn':'Đối thủ'}/>
    {close && <small>Bám sát!</small>}
  </aside>
}

function DuelResult({race,result,problem,connection,host,onHome,findOpponent,offset,opponent}) {
  const {info}=usePlayer()
  const {win,draw,pairs,rival,time,reason}=result
  const reward=duelReward(result)
  const record=duelStats(info.history,result.opponent)
  const waiting=host?race.again_a:race.again_b
  const invited=host?race.again_b:race.again_a
  const [expired,setExpired]=useState(false)
  useEffect(()=>{
    const t=setTimeout(()=>setExpired(true),Math.max(0,Date.parse(race.ended)+60000-Date.now()-offset))
    return ()=>clearTimeout(t)
  },[race.ended,offset])
  function exit(callback) {
    if(waiting && !race.next_code) connection.current.action('cancel')
    callback()
  }
  const message={
    quit:win?'Đối thủ đã bỏ cuộc':'Bạn đã bỏ cuộc',
    disconnect:draw?'Cả hai mất kết nối':win?'Đối thủ mất kết nối':'Bạn đã mất kết nối',
    timeout:draw?'Hết giờ · Hai bên bằng số cặp':'Hết giờ · Chênh lệch '+Math.abs(pairs-rival)+' cặp',
    photo:'Hai người về đích cách nhau dưới 0,3 giây!',
    finish:win?'Bạn đã dọn sạch bàn trước!':pairs>=24&&pairs<32?'Còn '+(32-pairs)+' cặp nữa thôi!':'Đối thủ về đích trước!',
  }
  return <Panel styleName={'duel-result '+(win?'victory':draw?'tie':'defeat')}
    title={win?'Chiến thắng!':draw?'Hòa nhau!':'Thất bại'} close={()=>exit(onHome)}>
    {win && <Confetti/>}
    <FaceOff opponent={opponent} result={result}/>
    <p>{message[reason]}</p>
    <div className="duel-scores">
      <div>Bạn<strong>{pairs}/32</strong></div>
      <span>{clock(time)}</span>
      <div>Đối thủ<strong>{rival}/32</strong></div>
    </div>
    {reward.gold>0 && <strong className="duel-prize">+{reward.gold} vàng · +{reward.xp} XP</strong>}
    <div>Đối đầu · {record.wins} thắng · {record.draws} hòa · {record.losses} thua</div>
    {info.pvp.streak>=2 && <div>🔥 Chuỗi {info.pvp.streak} trận thắng</div>}
    <p role="status">{problem || (expired?'Đã hết thời gian mời đấu lại':waiting?'Đang chờ đối thủ đồng ý…':invited?'Đối thủ muốn đấu lại!':'')}</p>
    {!expired && <button className="ui-action" disabled={!!race.next_code}
      onClick={()=>connection.current.action(waiting?'cancel':'again')}>
      <Glyph name="replay"/>{waiting?'Hủy lời mời':invited?'Đồng ý tái đấu':win||draw?'Tái đấu':'Phục thù'}
    </button>}
    <button className="ui-action subtle" onClick={()=>exit(findOpponent)}>Tìm đối thủ mới</button>
    <button className="duel-home" onClick={()=>exit(onHome)}>Về trang chủ</button>
  </Panel>
}

export function DuelOverlay({duel,host,offset,finished,onHome,findOpponent,quitting,close}) {
  const {result,problem,connection}=duel
  if(result) return <DuelResult {...duel} {...{host,offset,onHome,findOpponent}}/>
  if(quitting) return <Panel title="Bỏ cuộc?" close={close} styleName="results">
    <p>Đối thủ sẽ thắng. Đồng hồ vẫn chạy.</p>
    <button className="ui-action" onClick={close}>Chơi tiếp</button>
    <button className="ui-action subtle" onClick={()=>connection.current.action('leave')}>Xác nhận bỏ cuộc</button>
    {problem && <button className="ui-action subtle" onClick={onHome}>Rời phòng</button>}
  </Panel>
  if(finished) return <div className="duel-wait" role="status">
    <strong>{problem || 'Đang xác nhận kết quả…'}</strong>
    {problem && <button className="ui-action" onClick={onHome}>Về trang chủ</button>}
  </div>
  return problem && <div className="duel-problem" role="status">{problem}</div>
}
