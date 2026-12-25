import { useState } from 'react'
import { loadProgress } from '../adventure/progress'
import { Face } from '../adventure/Parts'
import { Art, Panel } from '../components/Ui'
import { Collection } from '../components/Collection'
import { clock, number } from '../utils/format'
import { accountName } from '../utils/authFlow'
import { playerName } from '../utils/playerName'
import { pikachuAudio } from '../utils/pikachuAudio'
import { gifts, quests, shop } from './model'
import { usePlayer } from './usePlayer'
import {ProfileBuddy,Wardrobe} from './Wardrobe.jsx'

function Missions({open}) {
  const { p, info, dispatch } = usePlayer()
  const done = (id) => !!p.claims[info.day + '-' + id]
  const claim = (id) => {
    dispatch({ type: 'claim', id, at: Date.now() })
    pikachuAudio.playSound('energy')
  }
  const n = (info.chain - (done('visit') ? 1 : 0)) % 7
  return (
    <>
      <article className='voyage'>
        <h3>Điểm danh · {info.chain} ngày liên tiếp</h3>
        <div className='week'>
          {gifts.map((amount, i) => (
            <span key={i} className={i === n ? 'today' : ''}>
              N{i + 1}
              <b>{i < n || i === n && done('visit') ? '✓' : amount}</b>
            </span>
          ))}
        </div>
        <small>Ngày 3 mở Sấm xanh · Ngày 5 mở Cáo · Ngày 7 mở khung Hồng ngọc</small>
        <button className='ui-action' disabled={done('visit')} onClick={() => claim('visit')}>
          {done('visit') ? 'Đã nhận quà hôm nay' : 'Nhận ' + gifts[n] + ' vàng'}
        </button>
      </article>
      <p>Đổi nhiệm vụ lúc 0 giờ Việt Nam. Kết quả tính khi hết ván.</p>
      <button className="ui-action subtle" onClick={open}>Dùng vàng thử trang phục</button>
      {[...quests, ['Rương ngày', 'chest', quests.length, 400]].map(([label, key, goal, gold], i) => {
        const chest = key === 'chest', id = chest ? 'chest' : i
        const count = chest ? quests.filter((_, j) => done(j)).length : info.today[key]
        return (
          <div className='loot' key={key}>
            <Art id={chest ? 4 : i % 3} />
            <div>
              <strong>{label}</strong>
              <progress max={goal} value={count} aria-label={label} />
              <small>{Math.min(goal, count)} / {goal}</small>
            </div>
            <button disabled={done(id) || count < goal} onClick={() => claim(id)}>
              {done(id) ? '✓ Đã nhận' : '+' + gold + ' 🪙'}
            </button>
          </div>
        )
      })}
    </>
  )
}
function Boutique({open}) {
  const { info, dispatch } = usePlayer()
  const [slot, select] = useState('hero')
  return (
    <>
      <button className="ui-action" onClick={open}>Nhân vật và trang phục</button>
      <div className='stock'>
        {Object.entries({
          hero: 'Ảnh đại diện',
          frame: 'Khung',
          beam: 'Đường nối',
          skin: 'Phong cảnh',
          deck: 'Bộ hình',
          music: 'Nhạc',
        }).map(([s, name]) => (
          <button
            key={s}
            aria-pressed={s === slot}
            onClick={() => select(s)}
          >
            {name}
          </button>
        ))}
      </div>
      <p>Chỉ thay đổi diện mạo và âm thanh. Bộ hình áp dụng ngoài Vượt ải.</p>
      {shop.filter((item) => item.slot === slot).map((item) => {
        const equipped = info.equipped[slot] === item.value, owned = info.owned.has(item.id)
        return (
          <div className='loot' key={item.id}>
            <div className={'sample ' + item.value}>
              {['hero', 'deck'].includes(slot)
                ? <Face face={item.value} />
                : <Art id={slot === 'music' ? 2 : slot === 'skin' ? 0 : 3} />}
            </div>
            <strong>{item.name}</strong>
            <button
              disabled={equipped || (!owned && (item.cost > info.wallet || item.value === 'season'))}
              onClick={() => {
                dispatch({ type: 'buy', id: item.id, at: Date.now() })
                pikachuAudio.playSound('energy')
              }}
            >
              {equipped
                ? 'Đang dùng'
                : owned
                ? 'Trang bị'
                : item.value === 'season'
                ? 'Top 100 mùa'
                : item.cost + ' 🪙'}
            </button>
          </div>
        )
      })}
    </>
  )
}
function Profile({ account, signIn, open }) {
  const { p, uid, info, cloud, stored, dispatch, bump } = usePlayer()
  const { stats: s, level, xp, title, history, equipped } = info
  const [legacy] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('noicap_v2:guest'))?.progress ?? loadProgress()
    } catch {
      return loadProgress()
    }
  })
  const [confirm, setConfirm] = useState(false)
  return (
    <>
      <article className='voyage'>
        <div className='id-card'>
          <span className='portrait'>
            <Face face={equipped.hero} />
          </span>
          <div>
            <h3>{account ? accountName(account) : 'Người chơi khách'}</h3>Cấp {level} · {title}
            {account && <p className="public-name">Tên trên bảng điểm · {playerName(account)}</p>}
            {account?.temporaryName && <p>Tên cũ bị trùng. Chọn Quản lý tài khoản để đặt tên mới.</p>}
          </div>
        </div>
        <progress value={level === 100 ? 400 : xp % 400} max='400' aria-label='Kinh nghiệm' />
        <small>{xp} EXP · {level === 100 ? 'Cấp tối đa' : 400 - xp % 400 + ' EXP lên cấp'}</small>
      </article>
      <ProfileBuddy open={open}/>
      <div className='metrics'>
        {[
          [s.games, 'Ván'],
          [s.games ? Math.round(s.won / s.games * 100) + '%' : '—', 'Thắng'],
          [s.combo, 'Chuỗi'],
          [s.pairs, 'Cặp'],
          [s.stars, 'Sao'],
          [Math.floor(s.seconds / 60), 'Phút'],
        ].map(([v, k]) => (
          <div key={k}>
            <b>{v}</b>
            {k}
          </div>
        ))}
      </div>
      <p>+2 EXP mỗi cặp, tối đa 180 EXP mỗi ván. Thắng thêm 40 EXP. Mỗi 5 EXP nhận 1 vàng.</p>
      {!stored && <p role='alert'>Thiết bị chưa lưu được dữ liệu. Đừng đóng trang.</p>}
      {uid && <button className='auth-link' onClick={bump}>{cloud || 'Kiểm tra đồng bộ'}</button>}
      {uid && Object.keys(legacy).some((id) =>
        !p.progress[id] || legacy[id].stars > p.progress[id].stars || legacy[id].score > p.progress[id].score
      ) &&
        (
          <button
            className='ui-action subtle'
            onClick={() => confirm ? dispatch({ type: 'import', progress: legacy }) : setConfirm(true)}
          >
            {confirm
              ? 'Xác nhận đây là tiến trình của tôi'
              : 'Nhập ' + Object.keys(legacy).length + ' màn từ khách trên máy'}
          </button>
        )}
      <button className='ui-action' onClick={signIn}>
        {uid ? 'Quản lý tài khoản' : 'Đăng nhập / Đăng ký'}
      </button>
      {info.pvp.games>0 && <article className="voyage">
        <h3>Solo online · {info.pvp.games} trận</h3>
        <b>{info.pvp.wins} thắng · {info.pvp.draws} hòa · {info.pvp.losses} thua</b>
        <p>Tỷ lệ thắng {info.pvp.rate}% · Chuỗi thắng {info.pvp.streak} · Kỷ lục {info.pvp.longest}</p>
        {info.pvp.best && <p>Nhanh nhất {(info.pvp.best/1000).toFixed(2)} giây</p>}
      </article>}
      <h3>Ván gần đây</h3>
      {!history.length && <p>Hoàn thành ván đầu tiên để xem thống kê.</p>}
      {history.slice(0, 12).map((r) => (
        <div className='recap' key={r.id}>
          <b>{r.label}</b>
          <span>{r.win ? '★ ' : ''}{number(r.score)} · {clock(r.time)}</span>
        </div>
      ))}
    </>
  )
}
const sections = { profile: 'Hồ sơ', quests: 'Nhiệm vụ', shop: 'Cửa hàng', medals: 'Huy hiệu' }
export default function Hub({ initial, close, account, signIn }) {
  const [tab, setTab] = useState(initial)
  const [dressing,setDressing]=useState(false)
  const open=()=>setDressing(true)
  const { info } = usePlayer()
  return (
    <Panel title={'Hành trình · ' + number(info.wallet) + ' 🪙'} close={close} styleName={dressing?'hub dressing':'hub'}>
      {dressing?<Wardrobe back={()=>setDressing(false)}/>:<>
      <nav className='stock'>
        {Object.entries(sections).map(([key, title]) => (
          <button
            key={key}
            aria-pressed={key === tab}
            onClick={() => setTab(key)}
          >
            {title}
          </button>
        ))}
      </nav>
      {tab === 'quests'
        ? <Missions open={open} />
        : tab === 'shop'
        ? <Boutique open={open} />
        : tab === 'medals'
        ? <Collection account={account} />
        : <Profile account={account} signIn={signIn} open={open} />}
      </>}
    </Panel>
  )
}
