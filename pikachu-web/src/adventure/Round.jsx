import { useCallback, useEffect, useReducer, useRef, useSyncExternalStore } from 'react'
import { pikachuAudio } from '../utils/pikachuAudio'
import { adventureSounds } from '../utils/gameSounds'
import Board from './Board.jsx'
import { Icon, Stars } from './Parts'
import { Confetti, CountingScore } from '../components/Ui'
import { buzz } from '../utils/format'
import { rate, reduceGame, start } from './game'
import { directions, verticalDirections, gravity, worlds } from './levels'

const portrait = window.matchMedia('(max-aspect-ratio: 2/3)')
const isPortrait = () => portrait.matches
function observePortrait(notify) {
  portrait.addEventListener('change', notify)
  return () => portrait.removeEventListener('change', notify)
}

const pad = n => String(n).padStart(2, '0')
const time = ms => pad(Math.floor(Math.ceil(ms / 1000) / 60)) + ':' + pad(Math.ceil(ms / 1000) % 60)
const number = n => n.toLocaleString('vi-VN')

function Tips({ level, labels }) {
  const cycle = level.cycle.match(/[A-Z]+|\d+/g)
  return <div className="adv-tips">
    <p>Nối hai hình giống nhau qua ô trống, tối đa hai góc rẽ. Có thể đi vòng ngoài bàn.</p>
    {level.id === 1 && <p>Thử chạm hai chú sư tử đang sáng. Chạm lại ô đã chọn để bỏ chọn.</p>}
    {level.id === 3 && <p>Ghép cặp trên cùng bên trái, rồi tìm hai chú heo nối theo hình chữ L.</p>}
    {level.id === 6 && <p>Gợi ý làm sáng một cặp nối được. Dùng gợi ý sẽ nhận tối đa hai sao.</p>}
    {level.id === 7 && <p>Đảo ô đổi vị trí các hình. Khi hết nước, bàn tự đảo miễn phí.</p>}
    {level.id === 10 && <p>Tìm các cặp ở hàng ngoài cùng trước. Đường nối có thể vòng qua mép bàn.</p>}
    {level.id === 50 ? <p>24 cặp đầu dồn {labels.D}, 24 cặp tiếp đổi giữa và biên mỗi 6 cặp. Cuối cùng xoay hướng mỗi 4 cặp.</p>
      : level.cycle !== 'S' && <p>Ô dồn theo hướng {Array.from(cycle[0], d => labels[d]).join(' · ')}
        {cycle[1] && ', đổi sau mỗi ' + cycle[1] + ' cặp'}.</p>}
    {!!(level.ice || level.vine) && <p>Ghép sát cạnh {level.vine && '🌿 dây leo'} {level.vine && level.ice && 'hoặc '}
      {level.ice && '❄ băng'} để gỡ một lớp. Ô bị khóa sẽ đứng yên.</p>}
    {!!level.bubble && <p>Chạm bong bóng để làm vỡ, sau đó chọn hình bên trong.</p>}
    {!!level.clock && <p>Ô +5 cộng 5 giây khi ghép, tối đa bằng thời gian đầu màn.</p>}
    {!!level.lantern && <p>Mỗi 3 cặp sẽ thắp sáng và mở khóa 2 đèn lồng.</p>}
    {!!level.combo && <p>Thưởng 200 điểm một lần khi ghép {level.combo} cặp liên tiếp, cách nhau tối đa 4 giây.</p>}
  </div>
}

function Overlay({ game: g, best, send, onMap, enter, onSettings, saved, labels }) {
  const dialog = useRef(null)
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  const { level, phase } = g
  const paused = phase === 'paused', ready = phase === 'ready', won = phase === 'won'
  const title = ready ? level.title : paused ? 'Tạm dừng' : !won ? 'Hết giờ!' :
    level.id === 50 ? 'Chinh phục 5 thế giới!' : 'Vượt ải!'
  const restart = () => enter(level.id)
  const next = won && level.id < 50
  const dismiss = () => paused ? send('play') : onMap()
  return <dialog className="adv-dialog" ref={dialog} onCancel={e => { e.preventDefault(); dismiss() }}
    aria-labelledby="adv-heading">
    <button aria-label="Đóng" className="adv-dismiss" onClick={dismiss}><Icon name="close" /></button>
    <small>{worlds[level.world].title} · Màn {pad(level.id)}</small>
    <h2 id="adv-heading">{title}</h2>
    {ready || paused ? <>
      <div className="adv-details">{level.pairs - g.matched} cặp · {time(g.left)} · Độ khó {level.difficulty}/10</div>
      <Tips level={level} labels={labels} />
      <div className="adv-rating">★★ Còn ít nhất 20% thời gian<br />★★★ Còn ít nhất 40% và không dùng gợi ý</div>
      {best && <p>Kỷ lục {best.stars} ★ {number(best.score)} điểm</p>}
    </> : <>
      {won && <><Confetti /><Stars count={rate(g)} /></>}
      <div className="adv-result"><CountingScore value={g.score} /> điểm</div>
      <p>{g.matched}/{level.pairs} cặp · Còn {time(g.left)}</p>
      {won && <p>Đã cộng {Math.floor(g.left / 1000) * 5} điểm thời gian</p>}
      {won && level.id % 10 === 0 && next && <p>Đã mở {worlds[level.world + 1].title}</p>}
      {!won && <p>Thử ghép các cặp ở mép bàn để mở thêm lối đi.</p>}
      {!saved && <strong>Tiến độ chỉ được giữ đến khi rời Adventure.</strong>}
    </>}
    <button className="adv-pill" onClick={ready || paused ? () => send('play')
      : next ? () => enter(level.id + 1) : won ? onMap : restart}>
      <Icon name="play" />{ready ? 'Bắt đầu' : paused ? 'Tiếp tục' : next ? 'Màn tiếp theo' : won ? 'Về bản đồ' : 'Thử lại'}
    </button>
    <div className="adv-options">
      {(!won || next) && <button onClick={onMap}>Bản đồ</button>}
      {(won || paused) && <button onClick={restart}>Chơi lại</button>}
      {(paused || ready) && <button onClick={onSettings}>Cài đặt</button>}
    </div>
  </dialog>
}

export default function Round({ level, variant, onWin, ...actions }) {
  const [g, dispatch] = useReducer(reduceGame, null, () => start(level, variant))
  const vertical = useSyncExternalStore(observePortrait, isPortrait) && level.cols >= 8
  const labels = vertical ? verticalDirections : directions
  const send = useCallback((type, index) => dispatch({ type, index, now: performance.now() }), [])
  const recorded = useRef(false)
  useEffect(() => {
    if (g.phase === 'won' && !recorded.current) {
      recorded.current = true
      onWin(level.id, rate(g), g.score)
    }
  }, [g, level, onWin])
  const previous = useRef(g)
  useEffect(() => {
    const before = previous.current
    previous.current = g
    pikachuAudio.setPhase(g.phase === 'playing' ? 'play' :
      g.phase === 'paused' || g.phase === 'ready' ? 'pause' : 'end')
    if (before.phase !== g.phase && (g.phase === 'won' || g.phase === 'lost')) {
      pikachuAudio.result(g.phase === 'won',rate(g))
    }
    for (const args of adventureSounds(before,g)) {
      pikachuAudio.playSound(...args)
      if (args[0] === 'match') buzz()
    }
  }, [g])
  useEffect(() => {
    if (g.phase !== 'playing') return
    const timer = setInterval(() => send('tick'), 65)
    const hidden = () => { if (document.hidden) send('pause') }
    const key = e => {
      if (e.key === 'Escape' && !e.repeat) {
        e.preventDefault()
        send('pause')
      }
    }
    document.addEventListener('visibilitychange', hidden)
    window.addEventListener('keydown', key)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', hidden)
      window.removeEventListener('keydown', key)
    }
  }, [g.phase, send])
  const { direction, until } = gravity(level, g.matched)
  const ratio = g.left / (level.seconds * 1000)
  return <section className="adv-round" style={{ '--festival': level.id === 40 ? Math.floor(g.matched / 12) : 0 }}>
    <div className="adv-hud">
      <div>Màn {pad(level.id)}</div>
      <span><Icon name="star" /> {number(g.score)}</span>
      <span className={ratio <= 0.2 ? 'danger' : ''}><Icon name="time" /> {time(g.left)}
        <i style={{ width: ratio * 100 + '%' }} /></span>
      <button className="adv-disc" aria-label="Tạm dừng" onClick={() => send('pause')}><Icon name="pause" /></button>
    </div>
    <div className="adv-playarea">
      <Board level={level} vertical={vertical} cells={g.cells} selection={g.selection} wrong={g.wrong}
        hint={g.hint} pending={g.pending} send={send} />
    </div>
    <footer>
      <div className="adv-info" role="status">
        {g.message ? <span className="adv-feedback">{g.message}</span> : <>
          <span>Còn {level.pairs - g.matched} cặp</span>
          {direction !== 'S' && <span>{labels[direction]}{Number.isFinite(until) && ' · ' + until}</span>}
          {!!level.combo && <span>{g.bonus ? '✓ +200' : 'Chuỗi ' + g.streak + '/' + level.combo}</span>}
        </>}
      </div>
      <div className="adv-controls">
        <button className="adv-pill gold" disabled={!g.hints || !!g.hint} onClick={() => send('hint')}>
          <Icon name="bulb" />Gợi ý<b>{g.hints}</b></button>
        <button className="adv-pill" disabled={!g.shuffles} onClick={() => send('shuffle')}>
          <Icon name="shuffle" />Đảo ô<b>{g.shuffles}</b></button>
      </div>
    </footer>
    {g.phase !== 'playing' && <Overlay game={g} send={send} labels={labels} {...actions} />}
  </section>
}
