import { memo, useEffect, useEffectEvent, useRef, useState } from 'react'
import { accountName } from '../utils/authFlow'
import { addLeaderboardEntry, leaderboardNameExists } from '../utils/leaderboardUtils'
import { isOnline, addOnlineScore, unlockAchievement, ALL_ACHIEVEMENTS } from '../utils/supabaseClient'
import { pikachuAudio } from '../utils/pikachuAudio'
import { intensityFor, matchSounds } from '../utils/gameSounds'
import { newRound, advance, selectTile, resume, shuffleClassic } from '../utils/rounds'
import { clock, number, buzz } from '../utils/format'
import { Face } from '../adventure/Parts'
import { names } from '../adventure/levels'
import { Art, Atmosphere, CountingScore, Confetti, Disc, Glyph, Panel } from './Ui'

const faces = [0,1,2,3,5,6,7,10,12,15,18,19,21,22,30,4,11,16,23,31,32]
const special = ['', 'Năng lượng', 'Bom', 'Băng', 'Ô nhiễm', 'Bất ổn']
const marks = ['', 'ϟ', '✹', '❄', '☠', '!']

function Trails({ effects, n }) {
  const size = n * 100
  const position = x => x === 0 ? -17 : x > n ? size + 17 : (x - .5) * 100
  const xy = p => position(p.c) + ',' + position(p.r)
  return <svg className="trails" viewBox={'0 0 ' + size + ' ' + size} aria-hidden="true">
    {effects.map(({ path, bombs, points, score, id }) => path &&
      <g key={id}>
        <g className="beam">
          <polyline points={path.map(xy).join(' ')} strokeWidth="19" opacity=".5" stroke="#ff9700" />
          <polyline points={path.map(xy).join(' ')} pathLength="1" strokeWidth="7" stroke="white" />
        </g>
        {points.map(p => <g key={xy(p)} transform={'translate(' + xy(p) + ')'}>
          <circle className="ripple" r={bombs.includes(p) ? 145 : 51} />
          {Array.from({length: 8}, (_,i) => <g key={i} transform={'rotate(' + i*45 + ')'}>
            <path className="spark" d="M0 -14L4 -4L13 0L4 4L0 14L-4 4L-13 0L-4 -4Z" />
          </g>)}
        </g>)}
        <g transform={'translate(' + xy(points[1]) + ')'}>
          <text className="float-score" textAnchor="middle">{score > 0 ? '+' : ''}{score}</text>
        </g>
      </g>)}
  </svg>
}

const Tile = memo(function Tile({ r, c, value, type, selected, wrong }) {
  if (!value) return <span className="empty-slot" />
  const face = faces[value - 1]
  const label = names[face] + (type ? ' · ' + special[type] : '')
  return <button data-r={r} data-c={c} data-value={value}
    aria-label={label} aria-pressed={selected} title={type ? label : undefined}
    className={'pair-tile type-' + type + (wrong ? ' missed' : '')}>
    <Face face={face} />
    {!!type && <b>{marks[type]}</b>}
  </button>
})

function Board({ g, effects, pick }) {
  const n = g.side - 2
  const wrong = effects.flatMap(e => e.wrong || [])
  function click(event) {
    const tile = event.target.closest('button[data-r]')
    if (tile) pick(+tile.dataset.r, +tile.dataset.c)
  }
  return <div className="playfield" style={{'--count': n}}>
    <div className="pair-frame">
      <div className="pair-grid" key={g.shuffled} onClick={click}>
        {g.matrix.slice(1,-1).map((row,y) => row.slice(1,-1).map((value,x) =>
          <Tile key={y*n+x} r={y+1} c={x+1} type={g.specialType[y+1][x+1]} value={value}
            wrong={wrong.some(p => p.r === y+1 && p.c === x+1)}
            selected={g.selected?.r === y+1 && g.selected.c === x+1} />))}
      </div>
      <Trails effects={effects} n={n}/>
    </div>
  </div>
}

function EndPanel({ game: g, onSettings, onHome, account, retry, play, badges, notify }) {
  const [name, setName] = useState(() => account ? accountName(account).slice(0,15) : '')
  const [error, setError] = useState('')
  const paused = g.status === 'pause'
  const won = g.status === 'won'
  const title = paused ? 'Tạm dừng' : won ? 'Chiến thắng!' : g.overload ? 'Hết áp lực' : 'Hết giờ'
  function save(e) {
    e.preventDefault()
    const category = g.spec?.category ?? 'overload'
    const player = name.trim()
    if (!player || player.includes('|')) return setError('Nhập tên hợp lệ, không chứa ký tự |.')
    try {
      if (leaderboardNameExists(category, player)) return setError('Tên đã có trên bảng này. Hãy chọn tên khác.')
      addLeaderboardEntry(category, player, g.score, g.time)
    } catch { return setError('Trình duyệt chưa cho phép lưu trên máy.') }
    const local = 'Đã cập nhật bảng điểm trên máy.'
    notify(local)
    if (isOnline()) addOnlineScore(player, g.score, g.time, category).then(saved => {
      if (!saved) notify('Chưa gửi được điểm trực tuyến. ' + local)
    })
    onHome()
  }
  return <Panel title={title} styleName="results" close={paused ? play : onHome}>
    {won && <Confetti />}
    <Art id={won ? 3 : g.overload ? 2 : 1}/>
    <strong>{g.overload ? 'Overload' : 'Cổ điển · ' + g.spec.name}</strong>
    <div className="score-total"><Glyph name="star" /><CountingScore value={g.score}/></div>
    <p>{clock(g.time)} · {g.overload ? g.waves + ' đợt mới' : g.remaining/2 + ' cặp còn lại'}</p>
    {badges.map(b => <div className="earned" key={b}><Glyph name="crown"/>
      {ALL_ACHIEVEMENTS.find(a => a.id === b)?.name}</div>)}
    {paused ? <>
      <button className="ui-action" onClick={play}><Glyph name="play"/> Tiếp tục</button>
      <button className="ui-action subtle" onClick={onSettings}><Glyph name="gear"/> Cài đặt</button>
    </> : (won || g.overload) && <form onSubmit={save}>
      <input aria-label="Tên người chơi" value={name} maxLength={15} placeholder="Tên trên bảng xếp hạng"
        onChange={e => { setName(e.target.value); setError('') }} />
      {error && <div className="auth-error" role="alert">{error}</div>}
      <button className="ui-action">Lưu điểm</button>
    </form>}
    <div className="end-buttons">
      <button className="ui-action subtle" onClick={retry}><Glyph name="replay"/> Chơi lại</button>
      <button className="ui-action subtle" onClick={onHome}><Glyph name="home"/> Menu</button>
    </div>
  </Panel>
}

function Reactor({ g }) {
  const space = (g.side - 2) ** 2 - g.remaining
  const ready = space >= 24
  const praise = ['', '', 'Khéo lắm!', 'Tuyệt vời!', 'Siêu tốc!', 'Đỉnh cao!'][Math.min(5,g.combo)]
  return <>
    <aside className="dial-side">
      <div className="dial" style={{'--amount': g.pressure + '%'}}>
        <div><strong>{g.pressure}%</strong>{g.freeze ? '❄ ' + g.freeze + 's' : 'Áp lực'}</div>
      </div>
      {g.pressure <= 10 && <b className="critical">Nguy cấp</b>}
    </aside>
    <aside className="wave-side">
      <section className={'hud-box' + (g.combo >= 5 ? ' max-combo' : '')}>
        <span key={'praise'+g.combo}>{praise || 'Combo'}</span><strong key={g.combo}>{g.combo ? '×'+Math.min(5,g.combo) : '—'}</strong>
        <small>{g.combo} cặp liên tiếp</small>
        {!!g.combo && <i key={'bar'+g.lastMatch} className="streak" />}
      </section>
      <section key={g.waves} className={'hud-box' + (ready && g.wave <= 3 ? ' incoming' : '')}>
        <span>Đợt {g.waves+1}</span>
        <strong>{ready ? g.wave+'s' : space+'/24'}</strong>
        <small>{ready ? 'Thêm cặp mới' : 'Ô trống'}</small>
      </section>
    </aside>
  </>
}

export default function MatchGame({ difficulty, ...controls }) {
  const [g,setGame] = useState(() => newRound(difficulty))
  const [effects,setEffects] = useState([])
  const [badges,setBadges] = useState([])
  const current = useRef(g)
  const timers = useRef(new Set())
  const serial = useRef(0)
  const attempt = useRef(0)

  function award(id) {
    const round = attempt.current
    unlockAchievement(id).then(earned => {
      if (earned && round === attempt.current) setBadges(list => [...list,id])
    })
  }

  function commit(next, effect) {
    const prev = current.current
    if (prev === next) return
    current.current = next
    setGame(next)
    for (const args of matchSounds(prev,next,effect)) pikachuAudio.playSound(...args)
    if (next.overload) pikachuAudio.intensity(intensityFor(next.pressure), next.freeze > 0)
    if (effect) {
      const id = ++serial.current
      setEffects(items => [...items, { ...effect, id }])
      const timer = setTimeout(() => {
        timers.current.delete(timer)
        setEffects(items => items.filter(item => item.id !== id))
      }, effect.wrong ? 310 : 680)
      timers.current.add(timer)
      if (!effect.wrong) {
        buzz()
        if (next.combo === 5) award('combo_5')
        if (next.overload && !next.remaining) award('cleanse_all')
      }
    }
    if (prev.time < 120 && next.time >= 120 && next.overload) award('survive_120')
    if (prev.score < 500 && next.score >= 500) award('score_500')
    if (next.status !== prev.status && ['won','lost'].includes(next.status)) {
      if (next.status === 'won') award('first_win')
      pikachuAudio.result(next.status === 'won')
    }
  }

  function pause() {
    const now = Date.now()
    const active = advance(current.current, now)
    commit(active.status === 'play' ? { ...active, status:'pause', pausedAt:now } : active)
  }
  const autoPause = useEffectEvent(pause)
  const tick = useEffectEvent(() => commit(advance(current.current, Date.now())))
  useEffect(() => {
    pikachuAudio.setPhase(g.status === 'play' || g.status === 'pause' ? g.status : 'end')
  }, [g.status])
  useEffect(() => {
    const pending = timers.current
    const interval = setInterval(tick,120)
    function key(e) {
      if (e.key === 'Escape' && !e.repeat && !document.querySelector('dialog[open]')) {
        e.preventDefault()
        autoPause()
      }
    }
    const visibility = () => { if (document.hidden) autoPause() }
    document.addEventListener('keydown',key)
    document.addEventListener('visibilitychange',visibility)
    return () => {
      clearInterval(interval)
      pending.forEach(clearTimeout)
      document.removeEventListener('keydown',key)
      document.removeEventListener('visibilitychange',visibility)
    }
  }, [])

  function pick(r,c) {
    const {game,effect} = selectTile(current.current,r,c,Date.now())
    commit(game,effect)
  }
  function retry() {
    attempt.current++
    setBadges([])
    setEffects([])
    commit(newRound(difficulty))
  }
  const seconds = g.overload ? g.time : g.spec.seconds - g.time
  const tint = g.pressure > 75 ? '#58eeff' : g.pressure > 50 ? '#c48aff' : g.pressure > 25 ? '#ffac37' : '#ff534c'
  return <main className={'match ' + (g.overload ? 'reactor' : 'garden') + (g.status === 'pause' ? ' waiting' : '')}
    style={{'--tint':tint}}>
    <Atmosphere kind={g.overload ? 'electric' : 'forest'}/>
    <header className="game-bar">
      <strong>{g.overload ? 'Overload' : g.spec.name}</strong>
      <span key={g.score}><Glyph name="star"/>{number(g.score)}</span>
      <span className={!g.overload && seconds <= 30 ? 'urgent' : ''}>
        <Glyph name="time"/>{clock(seconds)}
      </span>
      <Disc icon="pause" label="Tạm dừng" onClick={pause}/>
      {!g.overload && <i style={{width:seconds / g.spec.seconds * 100+'%'}}/>}
    </header>
    <Board g={g} effects={effects} pick={pick}/>
    {g.overload ? <Reactor g={g}/> : <>
      <aside className="pairs-left hud-box"><Art id={1}/><strong>{g.remaining/2}</strong><span>Cặp còn lại</span></aside>
      <button className="mix" disabled={!g.shuffles} onClick={() => {
        commit(shuffleClassic(advance(current.current,Date.now())))
      }}><Glyph name="shuffle"/>Đảo ô<b>{g.shuffles}</b></button>
    </>}
    {g.status !== 'play' && <EndPanel game={g} {...controls} badges={badges} retry={retry}
      play={() => commit(resume(current.current, Date.now()))} />}
  </main>
}
