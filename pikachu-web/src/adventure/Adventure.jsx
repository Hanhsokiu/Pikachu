import { useCallback, useEffect, useState } from 'react'
import { pikachuAudio } from '../utils/pikachuAudio'
import { levels, worlds } from './levels'
import { usePlayer } from '../player/usePlayer'
import Round from './Round'
import { Face, Icon, Stars } from './Parts'
import { Atmosphere } from '../components/Ui'
import './adventure.css'

const points = [[10, 72], [29, 62], [48, 73], [67, 65], [86, 73],
  [91, 30], [72, 19], [52, 28], [32, 19], [12, 27]]
const heroes = [4, 12, 18, 29, 30]
const trail = points.slice(1).map(([x,y], i) => {
  const [a,b] = points[i]
  const mx = (x+a)/2
  return 'M' + a + ' ' + b + (i === 4
    ? ' Q99 53 ' : ' C' + mx + ' ' + b + ' ' + mx + ' ' + y + ' ') + x + ' ' + y
})

function MapScreen({ current, change, progress, onHome, enter, saved }) {
  const unlocked = Math.min(levels.length, Object.keys(progress).length + 1)
  const first = current * 10 + 1
  const {info}=usePlayer()
  const stars = Object.values(progress).reduce((sum, entry) => sum + entry.stars, 0)
  const locked = unlocked < first
  useEffect(()=>{document.querySelector('.adv-mapfoot [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'center'})},[current])
  const next = Math.min(unlocked, first + 9)
  const cleared = !!progress[first + 9]
  return <section className="adv-map">
    <div className="adv-mapbar">
      <button className="adv-disc" aria-label="Trang chủ" onClick={onHome}><Icon name="home" /></button>
      <div className="adv-counter"><Icon name="star" /> {stars} / 300</div>
    </div>
    <header>
      <div>✦ THẾ GIỚI {String(current+1).padStart(2,'0')} ✦</div>
      <h1>{worlds[current].title}</h1>
    </header>
    <div className="adv-route" key={current}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {trail.map((d,i) => <g key={d} fill="none">
          <path d={d} stroke="#78461999" strokeWidth="13" vectorEffect="non-scaling-stroke" />
          <path d={d} stroke="#fff3be" strokeWidth="9" vectorEffect="non-scaling-stroke" />
          <path d={d} stroke={progress[first+i] ? '#ffa107' : '#c19568'}
            className={progress[first+i] ? 'adv-travel' : ''}
            vectorEffect="non-scaling-stroke" strokeWidth="4" strokeDasharray="6 5" />
        </g>)}
      </svg>
      {points.map(([x, y], i) => {
        const id = first + i
        const done = progress[id]
        const active = unlocked === id && !done
        return <button key={id} className={'adv-stop ' + (active ? 'current' : '')}
          style={{ left: x + '%', top: y + '%', '--order':i }} disabled={id > unlocked}
          aria-label={'Màn ' + id + ' · ' + levels[id-1].title + (done ? ' · ' + done.stars + ' sao' : '')}
          onClick={() => enter(id)}>
          {i === 9 && <Icon name="crown" />}
          {id > unlocked ? <Icon name="lock" /> : id}
          {done && <Stars count={done.stars} />}
          {active && <span className="adv-pointer"><Face face={info.equipped.hero}/></span>}
        </button>
      })}
    </div>
    <div className="adv-mapfoot">
      {locked ? <div className="adv-locknote"><Icon name="lock" /> Qua màn {first - 1} để mở</div>
        : <button className="adv-pill" onClick={() => enter(next)}><Icon name="play" />
          {cleared ? 'Chơi lại màn ' : 'Chơi màn '}{next}</button>}
      <nav aria-label="Chọn thế giới">{worlds.map((w, i) =>
        <button key={w.id} aria-label={w.title} title={w.title} aria-pressed={i === current}
          onClick={() => change(i)}><Face face={w.hero??heroes[i]} />
          {unlocked <= i * 10 && <Icon name="lock" />}</button>)}</nav>
      {!saved && <strong>Không thể lưu tiến độ trên thiết bị này.</strong>}
    </div>
  </section>
}

export default function Adventure({ account,onHome, onSettings }) {
  const {p:{progress,save},stored:saved,dispatch,info}=usePlayer()
  const [resume,setResume]=useState(()=>{
    const g=save?.game,l=levels[g?.level?.id-1]
    return l&&g.cells?.length===l.pairs*2&&g.left>0&&g.left<=l.seconds*(g.assist?1500:1000)&&l.id<=Object.keys(progress).length+1
      ? {...g,level:l,phase:'paused',lastMatch:g.lastMatch??-Infinity} : null
  })
  const [world, setWorld] = useState(() => resume?.level.world??Math.min(worlds.length-1, Math.floor(Object.keys(progress).length / 10)))
  const [round, setRound] = useState(resume?.level.id??null)
  const [attempt, setAttempt] = useState(() => Math.floor(Math.random() * 5))
  const [assist,setAssist]=useState(resume?.assist??false)
  function enter(id,help=false) {
    setAssist(help)
    setResume(null)
    setWorld(levels[id - 1].world)
    setRound(id)
    setAttempt(n => n + 1)
  }
  const checkpoint = useCallback(game=>dispatch({type:'save',game,at:Date.now()}),[dispatch])
  const finish = useCallback(run=>dispatch({type:'result',run,at:Date.now()}),[dispatch])
  const scene = worlds[world]
  useEffect(() => {
    pikachuAudio.setScene(info.equipped.music==='auto'?(scene.art||scene.id):info.equipped.music)
    if (!round) pikachuAudio.setPhase('menu')
  }, [round, scene, info.equipped.music])
  return <main className={'adventure adv-' + scene.id} style={{ '--scene': 'url(/adventure/' + scene.id + '.webp)' }}>
    <div className={round?'adv-scene in-round':'adv-scene'} key={scene.id} />
    <Atmosphere kind={scene.art||scene.id} />
    {round ? <Round assist={assist} account={account} key={attempt} level={levels[round-1]} variant={attempt} best={progress[round]}
      onSettings={onSettings}
      onMap={() => setRound(null)} enter={enter} resume={resume} checkpoint={checkpoint} finish={finish} saved={saved} />
      : <MapScreen current={world} change={setWorld} progress={progress} onHome={onHome} enter={enter} saved={saved} />}
  </main>
}
