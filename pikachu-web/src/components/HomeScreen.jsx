import { useState } from 'react'
import { accountName } from '../utils/authFlow'
import { isOnline } from '../utils/supabaseClient'
import { pikachuAudio } from '../utils/pikachuAudio'
import { usePlayer } from '../player/usePlayer'
import Avatar from './Avatar'
import { Art, Atmosphere, Disc, Glyph } from './Ui'

const modes = [
  ['ADVENTURE', 'Vượt ải', 'quest'],
  ['DIFFICULTY', 'Cổ điển', 'classic'],
  ['REACTOR', 'Overload', 'energy'],
]
const tools = [['RANK', 'Xếp hạng'], ['quests', 'Nhiệm vụ'], ['HELP', 'Hướng dẫn']]

export default function HomeScreen({ go, onAccount, onSettings, account, open, onMute, muted }) {
  const {p:{progress,save},info}=usePlayer()
  const hasRewards=Object.values(info.missions).some(rows=>rows.some(q=>q.ready))
  const [cheer, setCheer] = useState(0)
  const count = Object.keys(progress).length
  const stars = Object.values(progress).reduce((sum, p) => sum + p.stars, 0)
  const name = account ? accountName(account) : isOnline() ? 'Đăng nhập' : 'Khách'
  function react() {
    setCheer(n => n + 1)
    pikachuAudio.playSound('match')
  }
  function move(e) {
    if (e.pointerType !== 'mouse') return
    const layer = e.currentTarget.style
    layer.setProperty('--px', (e.clientX / window.innerWidth - .5) * 16 + 'px')
    layer.setProperty('--py', (e.clientY / window.innerHeight - .5) * 10 + 'px')
  }
  return <main className="landing" onPointerMove={move}>
    <div className="panorama" />
    <Atmosphere kind="sky" />
    <div className="glints" aria-hidden="true"><i/><i/><i/><i/></div>
    <header className="top-tools">
      <button className="passport" onClick={onAccount}>
        <Avatar hero={info.equipped.hero} frame={info.equipped.frame}/>
        <strong>{account?name+' · '+info.level:name}</strong><Glyph name="right" />
      </button>
      <button className="passport wallet" aria-label="Cửa hàng" onClick={()=>open('shop')}>🪙 {info.wallet}</button>
        <button className="ui-disc" aria-label="Hồ sơ" onClick={()=>open('profile')}><Glyph name="crown"/></button>
        <Disc icon={muted ? 'mute' : 'sound'} label={muted ? 'Bật âm' : 'Tắt âm'} onClick={onMute} />
      <Disc icon="gear" label="Cài đặt" onClick={onSettings} />
    </header>
    <button className="mascot" aria-label="Chào dê phi công" onClick={react}>
      {cheer > 0 && <span key={cheer} className="greeting">
        {['Cất cánh thôi!', 'Chào bạn!', 'Cùng nối cặp nhé!'][cheer % 3]}
        <i>✦</i><i>★</i><i>✦</i>
      </span>}
    </button>
    <div className="menu-stack">
      <h1><img src="/scenes/logo.webp" alt="Nối Cặp Kỳ Diệu" fetchPriority="high" /></h1>
      <nav className="modes" aria-label="Chế độ chơi">
        {modes.map(([target, label, style], i) =>
          <button key={target} className={'mode ' + style} onClick={() => go(target)}>
            <Art id={i} /><span className="mode-label">{label}
              {!i && <small>{save?.game?'Tiếp màn '+save.game.level.id:count === 100 ? 'Hoàn thành' : 'Màn ' + (count + 1) + '/100'}
                <Glyph name="star" />{stars}/300</small>}
            </span>
            <Glyph name="right" />
          </button>)}
      </nav>
      <nav className="quick">
        <button onClick={()=>open('daily')}><Glyph name="time"/>{info.today.daily?'Đã thắng hôm nay':'Thử thách ngày'}</button>
        <button onClick={()=>open('arcade')}>Zen · Blitz · PvP <Glyph name="right"/></button>
      </nav>
      <nav className="shortcuts" aria-label="Tiện ích">
        {tools.map(([key, label], i) => <button key={key} onClick={() => {
          pikachuAudio.playSound('click')
          open(key)
        }}><Art id={i+3} /><span>{label}{key==='quests'&&hasRewards&&' •'}</span></button>)}
      </nav>
    </div>
  </main>
}
