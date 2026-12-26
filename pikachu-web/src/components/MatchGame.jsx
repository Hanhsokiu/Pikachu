import { usePlayer } from '../player/usePlayer'
import { FinishBuddy, FaceOff } from '../player/Showcase.jsx'
import { personalBest, roundPose } from '../player/showcase'
import { worn } from '../player/wardrobe'
import { begin, submit } from '../player/online'
import { useDuel } from '../player/useDuel'
import { DuelMeter, DuelOverlay } from './Duel'
import { choices, powers, upgrade } from '../utils/rounds'
import { memo, useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import MatchFx from './MatchFx'
import { createTrails } from './matchCanvas'
import { bindTileTap } from './lens'
import { compactEffects } from './matchPath'
import { playerName } from '../utils/playerName'
import { addLeaderboardEntry, leaderboardNameExists } from '../utils/leaderboardUtils'
import { unlockAchievement, ALL_ACHIEVEMENTS } from '../utils/supabaseClient'
import { pikachuAudio } from '../utils/pikachuAudio'
import { intensityFor, matchSounds } from '../utils/gameSounds'
import { newRound, advance, selectTile, resume, shuffleClassic } from '../utils/rounds'
import { clock, number, buzz, runId as makeId } from '../utils/format'
import { decks } from '../player/themes'
import TileFace from './TileFace'
import { names } from '../adventure/levels'
import { Art, Atmosphere, CountingScore, Confetti, Disc, Glyph, Panel } from './Ui'

const special = ['', 'Năng lượng', 'Bom', 'Băng', 'Ô nhiễm', 'Bất ổn']
const marks = ['', 'ϟ', '✹', '❄', '☠', '!']
const Backdrop = memo(Atmosphere)

const Trails=memo(function Trails({ effects, n }) {
  const particles=document.documentElement.dataset.quality!=='low' && document.documentElement.dataset.motion!=='off'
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
          {particles && Array.from({length: 8}, (_,i) => <g key={i} transform={'rotate(' + i*45 + ')'}>
            <path className="spark" d="M0 -14L4 -4L13 0L4 4L0 14L-4 4L-13 0L-4 -4Z" />
          </g>)}
        </g>)}
        <g transform={'translate(' + xy(points[1]) + ')'}>
          <text className="float-score" textAnchor="middle">{score > 0 ? '+' : ''}{score}</text>
        </g>
      </g>)}
  </svg>
})

const MatchCanvas = memo(function MatchCanvas({ref: trailsRef,n,deck}) {
  const canvas = useRef(null)
  useLayoutEffect(()=>{
    const painter = createTrails(canvas.current,n,deck)
    trailsRef.current = painter
    return () => {
      trailsRef.current = null
      painter?.destroy()
    }
  },[trailsRef,n,deck])
  return <canvas ref={canvas} className="match-canvas" aria-hidden="true" />
})

const Tile = memo(function Tile({ r, c, value, type, selected, wrong, deck }) {
  // Keep the grid slot alive across matches and waves, including under a moving finger.
  if (!value) return <button className="empty-slot" disabled aria-hidden="true"/>
  const pack = decks[deck] || decks[0]
  const label = (pack.labels?.[value-1] ?? names[pack.tiles[value-1]]) + (type ? ' · ' + special[type] : '')
  return <button data-r={r} data-c={c} data-value={value}
    aria-label={label} aria-pressed={selected} title={type ? label : undefined}
    className={'pair-tile type-' + type + (wrong ? ' missed' : '')}>
    <TileFace deck={deck} value={value}/>
    {!!type && <b>{marks[type]}</b>}
  </button>
})

const TileRow = memo(function TileRow({r,values,types,selected,misses,deck}) {
  return values.slice(1,-1).map((value,x) =>
    <Tile deck={deck} key={x} r={r} c={x+1} value={value} type={types[x+1]}
      wrong={!!(misses & (1<<x))} selected={selected===x+1}/>)
}, (a,b)=>a.r===b.r && a.deck===b.deck && a.selected===b.selected && a.misses===b.misses &&
  ((a.values===b.values && a.types===b.types) ||
    (a.values.length===b.values.length && a.values.every((v,i)=>v===b.values[i] && a.types[i]===b.types[i]))))

function Board({ g, effects, pick, deck, trails, compact }) {
  const n = g.side - 2
  const onPick = useRef(pick)
  useLayoutEffect(()=>{ onPick.current = pick },[pick])
  const bind = useCallback(board=>bindTileTap(board,tile=>onPick.current(+tile.dataset.r,+tile.dataset.c)),[])
  const wrong=[]
  for(const effect of effects) for(const p of effect.wrong || []) wrong[p.r]=(wrong[p.r]||0)|(1<<(p.c-1))
  function click(event) {
    const tile = event.target.closest('button[data-r]')
    if (tile) pick(+tile.dataset.r, +tile.dataset.c)
  }
  return <div className="playfield" style={{'--count': n}}>
    <div className="pair-frame">
      <div className="pair-grid" data-size={n} onClick={click} ref={bind}>
        {g.matrix.slice(1,-1).map((row,y) =>
          <TileRow key={y} deck={deck} r={y+1} values={row} types={g.specialType[y+1]}
            misses={wrong[y+1]||0} selected={g.selected?.r===y+1?g.selected.c:0}/>)}
      </div>
      {compact ? <>
        <MatchCanvas ref={trails} n={n} deck={deck}/>
        {effects.map(effect=>effect.path && <MatchFx key={effect.id} path={effect.path} rows={n} cols={n} effect={effect}/>)}
      </> : <Trails effects={effects} n={n}/>}
    </div>
  </div>
}

function EndPanel({ game: g, onSettings, onHome, account, retry, play, badges, notify, rank, record }) {
  const {info}=usePlayer()
  const [name, setName] = useState(() => account ? playerName(account) : '')
  const [error, setError] = useState('')
  const paused = g.status === 'pause'
  const won = g.status === 'won'
  const title = paused ? 'Tạm dừng' : record?'Kỷ lục mới!':g.difficulty==='blitz'?'Hết lượt Blitz':won ? 'Chiến thắng!' : g.overload ? 'Kết thúc lượt' : 'Hết giờ'
  function save(e) {
    e.preventDefault()
    const category = g.spec?.category ?? g.difficulty
    const player = name.trim()
    if (!player || player.includes('|')) return setError('Nhập tên hợp lệ, không chứa ký tự |.')
    try {
      if (leaderboardNameExists(category, player)) return setError('Tên đã có trên bảng này. Hãy chọn tên khác.')
      addLeaderboardEntry(category, player, g.score, g.time, worn(info.equipped), g.runId)
    } catch { return setError('Trình duyệt chưa cho phép lưu trên máy.') }
    const local = 'Đã cập nhật bảng điểm trên máy.'
    notify(local)
    onHome()
  }
  return <Panel title={title} styleName="results" close={paused ? play : onHome}>
    {(won||record) && <Confetti />}
    {paused?<Art id={g.overload?2:1}/>:<FinishBuddy pose={roundPose(g,record)}/>}
    <strong>{g.overload ? g.difficulty==='evolve'?'Tiến hóa':'Overload' : g.spec.name}</strong>
    <div className="score-total"><Glyph name="star" /><CountingScore value={g.score}/></div>
    <p>{clock(g.time)} · {g.overload ? g.waves + ' đợt mới' : g.remaining/2 + ' cặp còn lại'}</p>
    {rank&&<p role="status">{rank}</p>}
    {badges.map(b => <div className="earned" key={b}><Glyph name="crown"/>
      {ALL_ACHIEVEMENTS.find(a => a.id === b)?.name}</div>)}
    {paused ? <>
      <button className="ui-action" onClick={play}><Glyph name="play"/> Tiếp tục</button>
      <button className="ui-action subtle" onClick={onSettings}><Glyph name="gear"/> Cài đặt</button>
    </> : (won || g.overload || g.difficulty==='blitz') && g.difficulty!=='duel' && g.difficulty!=='daily' && g.difficulty!=='zen' && <form onSubmit={save}>
      <input aria-label="Tên lưu trên máy" value={name} maxLength={20} placeholder="Tên lưu trên máy"
        onChange={e => { setName(e.target.value); setError('') }} />
      {error && <div className="auth-error" role="alert">{error}</div>}
      <button className="ui-action">Lưu điểm trên máy</button>
    </form>}
    <div className="end-buttons">
      {g.difficulty!=='duel'&&<button className="ui-action subtle" onClick={retry}><Glyph name="replay"/> Chơi lại</button>}
      <button className="ui-action subtle" onClick={onHome}><Glyph name="home"/> Menu</button>
    </div>
  </Panel>
}

function Reactor({ g, compact }) {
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
        <span key={compact?'praise':'praise'+g.combo}>{praise || 'Combo'}</span><strong key={compact?'combo':g.combo}>{g.combo ? '×'+Math.min(5,g.combo) : '—'}</strong>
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
  const {p,dispatch,info}=usePlayer()
  const {room,account}=controls
  const zen=difficulty==='zen', blitz=difficulty==='blitz'
  const [rank,setRank]=useState('')
  const [record,setRecord]=useState(false)
  const [quitting,quit]=useState(false)
  const [reaction,emote]=useState('')
  const [g,setGame] = useState(() => {
    if(zen&&p.zen?.game?.difficulty==='zen') {
      const old=p.zen.game
      return {...old,spec:newRound('zen').spec,shuffles:Infinity,status:'pause',pausedAt:old.start+old.time*1000}
    }
    const start=room?Date.parse(room.starts)-room.offset:Date.now()
    return newRound(difficulty,room?.seed,start)
  })
  const current=useRef(g)
  const duel=useDuel(room,account,current,dispatch,controls.rematch)
  const {race,connection}=duel
  const countdown=room?Math.max(0,Math.ceil((g.start-Date.now())/1000)):0
  const [ready,setReady]=useState(countdown)
  const log=useRef([])
  const ticket=useRef(null)
  const runId=useRef(null)
  function open(game) {
    runId.current=makeId()
    log.current=[]
    if (!room) ticket.current=begin(account,{mode:difficulty,seed:game.seed})
  }
  const init=useEffectEvent(()=>open(g))
  useEffect(()=>{if(!runId.current)init()},[])
  const host=race?.host===account?.id
  const rival=host?race?.b:race?.a
  function note(r,c,now=Date.now()) {
    if (!account || zen || log.current.length>=2501) return
    const game=current.current
    log.current.push([Math.max(0,now-game.start),r,c])
  }
  const [effects,setEffects] = useState([])
  const trails = useRef(null)
  const [compact] = useState(()=>g.overload || compactEffects())
  const [badges,setBadges] = useState([])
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
    const finished = next.status !== prev.status && ['won','lost'].includes(next.status)
    if (finished && !room) next = {...next, runId:runId.current}
    current.current = next
    setGame(next)
    if (zen&&['play','pause'].includes(next.status)&&(prev.matched!==next.matched||prev.shuffled!==next.shuffled||next.status==='pause'||prev.status!=='play'))
      dispatch({type:'zen',at:Date.now(),game:next})
    for (const args of matchSounds(prev,next,effect)) pikachuAudio.playSound(...args)
    if (blitz&&next.fever>prev.fever) pikachuAudio.playSound('energy')
    if (blitz) pikachuAudio.intensity(next.fever>next.time?3:0)
    if (next.overload) pikachuAudio.intensity(intensityFor(next.pressure), next.freeze > 0)
    if (prev.status !== next.status && next.status !== 'play') trails.current?.clear()
    if (effect) {
      const first = effect.points?.[0]
      const painted = first && trails.current?.show(effect,prev.matrix[first.r][first.c],info.equipped.beam)
      if (!painted) {
        const id = ++serial.current
        setEffects(items => [...items.slice(-3), { ...effect, id }])
        const timer = setTimeout(() => {
          timers.current.delete(timer)
          setEffects(items => items.filter(item => item.id !== id))
        }, effect.wrong ? 310 : 680)
        timers.current.add(timer)
      }
      if (!effect.wrong) {
        buzz()
        if (next.overload && next.combo === 5) award('combo_5')
        if (next.overload && !next.remaining) award('cleanse_all')
      }
    }
    if (prev.time < 120 && next.time >= 120 && next.overload) award('survive_120')
    if (prev.score < 500 && next.score >= 500) award('score_500')
    if (room) {
      if (prev.status==='play' && next.status!=='play') {
        const ms=next.status==='won' ? log.current.at(-1)?.[0] : 120000
        connection.current.finish(log.current,ms)
      } else if (prev.matched!==next.matched) connection.current.progress()
      return
    }
    if (finished) {
      const win=next.status==='won'
      const best=personalBest(next,info.history)
      setRecord(best)
      if (win&&typeof difficulty==='number') award('first_win')
      const at=Date.now(),id=runId.current
      dispatch({type:'result',at,run:{id,mode:next.spec?.category??difficulty,label:next.spec?.name??(difficulty==='evolve'?'Tiến hóa':'Overload'),
        score:next.score,combo:next.peak,pairs:next.matched,time:next.time,win,
        ...(difficulty==='daily'?{boardDay:next.day}:{})}})
      if (account&&!zen&&(win||next.overload||blitz)) {
        setRank('Đang xác thực điểm…')
        submit(account,ticket.current,log.current,at-next.start).then(data=>{
          if (id===runId.current) setRank(data?'Đã lưu điểm trực tuyến · '+playerName(account):'Chưa xác thực được điểm. Kết quả vẫn lưu trên máy.')
        })
      }
      pikachuAudio.result(win||best)
    }
  }

  function pause() {
    if(room) return
    const now = Date.now()
    const active = advance(current.current, now)
    commit(active.status === 'play' ? { ...active, status:'pause', pausedAt:now } : active)
  }
  const autoPause = useEffectEvent(pause)
  const tick = useEffectEvent(() => {
    if(room&&ready) setReady(Math.max(0,Math.ceil((current.current.start-Date.now())/1000)))
    if(!duel.result) commit(advance(current.current,Date.now()))
  })
  useEffect(() => {
    pikachuAudio.setPhase(g.status === 'play' || g.status === 'pause' ? g.status : 'end')
  }, [g.status])
  useEffect(() => {
    const pending = timers.current
    const interval = setInterval(tick,200)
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
    const now=Date.now()
    if(quitting||now < current.current.start||current.current.status!=='play')return
    const {game,effect} = selectTile(current.current,r,c,now)
    if(game.status!=='power'&&!(game.status==='lost'&&!effect))note(r,c,now)
    commit(game,effect)
  }
  function retry() {
    trails.current?.clear()
    timers.current.forEach(clearTimeout)
    timers.current.clear()
    setEffects([])
    setRecord(false)
    attempt.current++
    setBadges([])
    setEffects([])
    const fresh=newRound(difficulty)
    setRank('')
    open(fresh)
    commit(fresh)
  }
  const seconds = g.overload ? g.time : g.spec.seconds - g.time
  const tint = g.pressure > 75 ? '#58eeff' : g.pressure > 50 ? '#c48aff' : g.pressure > 25 ? '#ffac37' : '#ff534c'
  return <main className={'match ' + (g.overload ? 'reactor' : 'garden')+(g.fever>g.time?' fever':'') + (g.status === 'pause' ? ' waiting' : '')}
    style={{'--tint':tint}}>
    <Backdrop kind={g.overload ? 'electric' : 'forest'}/>
    <header className="game-bar">
      <strong>{g.overload ? difficulty==='evolve'?'Tiến hóa':'Overload' : g.spec.name}</strong>
      <span key={compact?'score':g.score}><Glyph name="star"/>{number(g.score)}</span>
      <span className={!g.overload && seconds <= 30 ? 'urgent' : ''}>
        <Glyph name="time"/>{zen?'∞':clock(seconds)}
      </span>
      {room?<><button className="duel-emoji" aria-label="Biểu cảm" onClick={()=>{
        const next=reaction==='👏'?'🔥':'👏'
        emote(next)
        connection.current.progress(next)
      }}>{reaction||'👏'}</button><Disc icon="exit" label="Bỏ cuộc" onClick={()=>quit(true)}/></>:<Disc icon="pause" label="Tạm dừng" onClick={pause}/>}
      {!g.overload && !zen && <i style={{width:seconds / g.spec.seconds * 100+'%'}}/>}
    </header>
    <Board g={g} effects={effects} pick={pick} deck={info.equipped.deck} trails={trails} compact={compact}/>
    {ready>0&&!duel.result&&<div className="countdown duel-intro">
      <FaceOff opponent={duel.opponent} name={playerName(account)}/>
      <b>{ready}</b>
    </div>}
    {room ? <>
      <DuelMeter mine count={g.matched}/>
      <DuelMeter count={rival} emoji={host?race.b_emoji:race.a_emoji} close={rival>4&&Math.abs(g.matched-rival)<=1}/>
    </> : g.overload ? <Reactor g={g} compact={compact}/> : <>
      <aside className="pairs-left hud-box"><Art id={1}/><strong>{blitz?'×'+Math.max(1,Math.min(5,g.combo)):g.remaining/2}</strong><span>{blitz?g.fever>g.time?'Fever '+(g.fever-g.time)+'s':'Combo':'Cặp còn lại'}</span></aside>
      {difficulty==='daily'?<aside className="mix">Hôm nay<br/>{g.matched}/32</aside>:<button className="mix" disabled={!g.shuffles} onClick={() => {
        const now=Date.now(),active=advance(current.current,now)
        if(active.status==='play')note(-1,0,now)
        commit(shuffleClassic(active))
      }}><Glyph name="shuffle"/>Đảo ô<b>{zen?'∞':g.shuffles}</b></button>}
    </>}
    {room?<DuelOverlay duel={duel} host={host} offset={room.offset} finished={g.status!=='play'}
      onHome={controls.onHome} findOpponent={controls.findOpponent} quitting={quitting} close={()=>quit(false)}/>
    :g.status==='power'?<Panel title={'Nâng cấp · '+g.time+'s'} close={controls.onHome}>
      {choices(g).map(id=><button className="arc-card" key={id} onClick={()=>{
        note(-2,id,g.pausedAt);commit(upgrade(g,id,Date.now()))
      }}><Art id={id}/><span><strong>{powers[id][0]}</strong>{powers[id][1]}</span></button>)}
    </Panel>:g.status !== 'play' && <EndPanel record={record} rank={rank} game={g} {...controls} badges={badges} retry={retry}
      play={() => commit(resume(current.current, Date.now()))} />}
  </main>
}
