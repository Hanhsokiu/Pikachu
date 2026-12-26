import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { pikachuAudio, soundscapes } from '../utils/pikachuAudio'
import { Icon } from '../adventure/Parts'

const lines = {
  back: 'M20 12H4 M11 5 4 12 11 19',
  right: 'M9 5 16 12 9 19',
  replay: 'M4 5v6h6 M4 11a8 8 0 1 1 2 7',
  sound: 'M3 9v6h4l5 4V5L7 9H3 M16 9q3 3 0 6 M19 5q7 7 0 14',
  mute: 'M3 9v6h4l5 4V5L7 9H3 M16 9l6 6 M16 15l6-6',
  gear: 'M10 2h4l.6 2.6 2.3 1.3 2.6-.8 2 3.5-2 1.9v3l2 1.9-2 3.5-2.6-.8-2.3 1.3L14 22h-4l-.6-2.6-2.3-1.3-2.6.8-2-3.5 2-1.9v-3l-2-1.9 2-3.5 2.6.8 2.3-1.3z M15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 0 1 6.8 0',
  expand: 'M4 9V4H9 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
  tiles: 'M3 5h12v14H3z M18 6h3v12h-3',
  exit: 'M10 4H4v16h6 M9 12h12 M17 7l5 5-5 5',
}
export function Glyph({ name }) {
  if (!lines[name]) return <Icon name={name} />
  return <svg className="ui-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
    <path d={lines[name]} />
  </svg>
}

export function Art({ id }) {
  return <i aria-hidden="true" className={'ui-art art-' + id}
    style={{backgroundPosition: (id % 3) * 50 + '% ' + Math.floor(id / 3) * 50 + '%'}} />
}

export function Disc({ icon, label, onClick }) {
  return <button type="button" className="ui-disc" title={label} aria-label={label} onClick={onClick}><Glyph name={icon} /></button>
}

export function Panel({ title, close, children, styleName = '' }) {
  const dialog = useRef(null)
  useLayoutEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  return <dialog className={'ui-panel ' + styleName} aria-label={title} ref={dialog}
    onCancel={e => { e.preventDefault(); e.stopPropagation(); close() }}>
    <header><h2>{title}</h2><Disc label="Đóng" icon="close" onClick={close} /></header>
    <div className="ui-panel-body">{children}</div>
  </dialog>
}

export function Atmosphere({ kind }) {
  return <div aria-hidden="true" className={'atmos ' + kind}>
    {Array.from({length: 24}, (_, i) =>
      <i key={i} style={{ left: (i * 37 + 7) % 100 + '%', top: (i * 61 + 11) % 99 + '%',
        '--drift': (i % 2 ? 1 : -1) * (12 + i % 6 * 7) + 'px',
        '--delay': -i * 1.37 + 's', '--speed': 4 + i % 7 + 's', '--dot': 4 + i % 5 * 2 + 'px' }} />)}
  </div>
}

export function Confetti() {
  return <div className="confetti" aria-hidden="true">
    {Array.from({length: 34}, (_, i) => <i key={i} style={{
      left: (i * 37) % 100 + '%', animationDelay: i % 8 * .06 + 's',
      background: ['#ffb904','#00c196','#fe6464','#8b65f9','#27c5fe'][i % 5],
      '--slide': (i % 2 ? 1 : -1) * (16 + i % 6 * 7) + 'px' }} />)}
  </div>
}

export function CountingScore({ value }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const node = ref.current
    if (document.documentElement.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      node.textContent = value.toLocaleString('vi-VN')
      return
    }
    node.textContent = '0'
    let frame, start
    function tick(now) {
      start ??= now
      const t = Math.max(0, Math.min(1, (now - start) / 650))
      node.textContent = Math.round(value * (1 - (1-t) ** 3)).toLocaleString('vi-VN')
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <span ref={ref}/>
}

export function Settings({ close, muted, onMute, prefs, update }) {
  const [music, setMusic] = useState(() => Math.round(pikachuAudio.getBGMVolume() * 100))
  const [sfx, setSfx] = useState(() => Math.round(pikachuAudio.getSFXVolume() * 100))
  const [air, setAir] = useState(() => Math.round(pikachuAudio.getAmbience() * 100))
  const [alerts, setAlerts] = useState(pikachuAudio.alertsEnabled)
  const [track, setTrack] = useState(pikachuAudio.getScene)
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (!playing || muted) return
    pikachuAudio.preview(track)
    return () => pikachuAudio.preview(null)
  }, [track, playing, muted])
  const [full, setFull] = useState(!!document.fullscreenElement)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { setNotice('Trình duyệt chưa cho phép mở toàn màn hình.') }
  }
  return <Panel title="Cài đặt" close={close} styleName="preferences">
    <label>Âm thanh<input type="checkbox" checked={!muted} onChange={() => { setPlaying(false); onMute() }} /></label>
    <label>Nhạc nền<input type="range" min="0" max="100" value={music} disabled={muted} onChange={e => {
      setMusic(e.target.value); pikachuAudio.setBGMVolume(e.target.value / 100)
    }} /><output>{music}%</output></label>
    <label>Hiệu ứng<input type="range" min="0" max="100" value={sfx} disabled={muted} onChange={e => {
      setSfx(e.target.value); pikachuAudio.setSFXVolume(e.target.value / 100)
    }} onPointerUp={() => pikachuAudio.playSound('match')} /><output>{sfx}%</output></label>
    <label>Môi trường<input type="range" min="0" max="100" value={air} disabled={muted} onChange={e => {
      setAir(e.target.value); pikachuAudio.setAmbience(e.target.value / 100)
    }} /><output>{air}%</output></label>
    <label>Âm cảnh báo<input type="checkbox" checked={alerts} disabled={muted} onChange={e => {
      setAlerts(e.target.checked); pikachuAudio.setAlerts(e.target.checked)
      if (e.target.checked) pikachuAudio.playSound('alarm')
    }} /></label>
    <div className="sound-sampler">
      <select aria-label="Chọn nhạc nghe thử" value={track} onChange={e => setTrack(e.target.value)}>
        {Object.entries(soundscapes).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
      </select>
      <button className="ui-action" disabled={muted || (!playing && !Number(music) && !Number(air))} aria-pressed={playing && !muted}
        onClick={() => setPlaying(!playing)}><Glyph name={playing ? 'pause' : 'play'}/>
        {playing ? 'Dừng thử' : 'Nghe thử'}</button>
    </div>
    <label>Đồ họa<select value={prefs.quality} onChange={e => update('quality', e.target.value)}>
      <option value="auto">Tự động</option><option value="high">Cao</option><option value="low">Tiết kiệm</option>
    </select></label>
    <label>Giữ để phóng to ô<input type="checkbox" checked={prefs.lens!==false} onChange={e=>update('lens',e.target.checked)}/></label>
    <label>Giảm chuyển động<input type="checkbox" checked={prefs.reduce} onChange={e => update('reduce',e.target.checked)} /></label>
    {'vibrate' in navigator && <label>Rung khi ghép<input type="checkbox" checked={prefs.haptic} onChange={e => update('haptic',e.target.checked)} /></label>}
    {document.fullscreenEnabled && <label>Toàn màn hình<input type="checkbox" checked={full} onChange={fullscreen} /></label>}
    {notice && <p role="status">{notice}</p>}
    <button className="ui-action" onClick={close}>Xong</button>
  </Panel>
}
