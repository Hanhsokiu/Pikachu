// Long tracks stream through media elements. Only short, reusable cues are decoded in memory.
export const soundscapes = {
  home: ['Đảo mây · Menu', 'breeze'],
  garden: ['Vườn cổ điển', 'brook'],
  reactor: ['Overload', 'power'],
  sky: ['Vương quốc Mây', 'breeze'],
  forest: ['Rừng Phép Thuật', 'woods'],
  reef: ['Rạn Ngọc', 'water'],
  town: ['Đêm Hội An', 'river'],
  moon: ['Cung Trăng', 'crystal'],
}

const defaults = { bgm_volume: .35, sfx_volume: .75, ambience: .2, alerts: true, muted: false }
function load(name) {
  const fallback = defaults[name]
  try {
    const raw = localStorage.getItem('pikachu_' + name)
    if (raw === null) return fallback
    const value = JSON.parse(raw)
    if (typeof fallback === 'boolean') return typeof value === 'boolean' ? value : fallback
    return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback
  } catch { return fallback }
}

const levels = Object.fromEntries(Object.keys(defaults).map(key => [key, load(key)]))
const buffers = new Map()
const voices = new Set()
const alerts = new Set(['alarm','tick'])
const ui = new Set(['click','back','pick','tick'])
let ctx, master, music, effects, ambience, filter
let current, pending, outgoing, atmosphere
let scene = 'home', preview = null, phase = 'menu', overlay = false, danger = 0, frozen = false
let enabled = false, generation = 0, previousMatch = 0
let lastAlarm = -Infinity
const active = () => enabled && !levels.muted && !document.hidden
const target = () => preview || scene

function fade(param, value, duration = .04) {
  if (!param) return
  const now = ctx.currentTime
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now)
  else {
    const from = param.value
    param.cancelScheduledValues(now)
    param.setValueAtTime(from, now)
  }
  param.linearRampToValueAtTime(value, now + duration)
}

function mix() {
  const playing = active()
  const reactor = !preview && scene === 'reactor'
  if (current) current.el.playbackRate = !reactor && !preview && phase === 'play' && danger >= 3 ? 1.08 : 1
  const duck = preview ? 1 : phase === 'end' ? .24 : phase === 'pause' ? .38 : overlay ? .55 : frozen ? .64 : 1
  const volume = levels.bgm_volume * duck
  if (ctx) {
    fade(master.gain, playing ? 1 : 0, .025)
    fade(music.gain, volume, phase === 'end' ? .12 : .3)
    fade(effects.gain, levels.sfx_volume)
    const room = reactor && !frozen ? .65 + danger * .35 : 1
    fade(ambience.gain, levels.ambience * duck * room, .45)
    fade(filter.frequency, reactor ? (frozen ? 1100 : [5300,7300,9700,13500,19000][danger]) : 21000, .65)
  } else if (current) current.el.volume = playing ? volume : 0
}

function setup() {
  if (ctx) return
  const Context = window.AudioContext || window.webkitAudioContext
  if (!Context) return
  try {
    ctx = new Context()
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -8
    limit.knee.value = 6
    limit.ratio.value = 8
    limit.connect(ctx.destination)
    master = ctx.createGain()
    master.connect(limit)
    filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.value = -.75
    filter.connect(master)
    music = ctx.createGain()
    music.connect(filter)
    effects = ctx.createGain()
    effects.connect(master)
    ambience = ctx.createGain()
    ambience.connect(master)
    for (const node of [master,music,effects,ambience]) node.gain.value = 0
    mix()
  } catch {
    ctx?.close().catch(() => {})
    ctx = null
  }
}

function decode(file) {
  if (!buffers.has(file)) {
    const task = fetch(file.startsWith('/') ? file : '/sounds/v2/' + file).then(response => {
      if (!response.ok) throw Error('Missing audio')
      return response.arrayBuffer()
    }).then(bytes => ctx.decodeAudioData(bytes)).catch(() => {
      buffers.delete(file)
      return null
    })
    buffers.set(file,task)
  }
  return buffers.get(file)
}

function dispose(track) {
  if (!track) return
  clearTimeout(track.timer)
  track.el.pause()
  track.el.removeAttribute('src')
  track.el.load()
  track.node?.disconnect()
  track.gain?.disconnect()
}

function retire(track) {
  dispose(outgoing)
  outgoing = null
  if (!track) return
  if (!track.gain || !active()) return dispose(track)
  outgoing = track
  fade(track.gain.gain, 0, .78)
  track.timer = setTimeout(() => {
    if (track === outgoing) { dispose(track); outgoing = null }
  }, 840)
}

function updateTrack() {
  const id = target()
  if (pending && (!active() || pending.id !== id)) {
    dispose(pending)
    pending = null
  }
  if (!active()) {
    current?.el.pause()
    dispose(outgoing)
    outgoing = null
    return
  }
  if (current?.id === id) {
    if (current.el.paused) current.el.play().catch(() => {})
    return
  }
  if (pending) return
  const el = new Audio('/sounds/v2/' + id + '.mp3')
  el.loop = true
  const track = { id, el }
  pending = track
  if (ctx) {
    track.node = ctx.createMediaElementSource(el)
    track.gain = ctx.createGain()
    track.gain.gain.value = 0
    track.node.connect(track.gain)
    track.gain.connect(music)
  } else el.volume = 0
  el.play().then(() => {
    if (track !== pending) return
    pending = null
    const old = current
    current = track
    retire(old)
    if (ctx) fade(track.gain.gain, 1, old ? .82 : .16)
    else mix()
  }).catch(() => {
    if (pending !== track) return
    pending = null
    dispose(track)
    if (current && current.id !== id) { retire(current); current = null }
  })
}

function updateAmbience() {
  const id = active() && levels.ambience && ctx ? soundscapes[target()][1] : null
  if (atmosphere?.id === id) return
  if (atmosphere?.source) {
    fade(atmosphere.gain.gain, 0, .32)
    atmosphere.source.stop(ctx.currentTime + .35)
  }
  atmosphere = null
  if (!id) return
  const layer = { id }
  atmosphere = layer
  const file = 'air/' + id + '.mp3'
  decode(file).then(buffer => {
    if (atmosphere !== layer || !buffer) {
      if (!buffer && atmosphere === layer) atmosphere = null
      return
    }
    for (const key of buffers.keys()) if (key.startsWith('air/') && key !== file) buffers.delete(key)
    const source = layer.source = ctx.createBufferSource()
    const gain = layer.gain = ctx.createGain()
    source.buffer = buffer
    source.loop = true
    gain.gain.value = 0
    source.connect(gain)
    gain.connect(ambience)
    source.onended = () => { source.disconnect(); gain.disconnect() }
    source.start()
    // These two low-frequency recordings are quieter than the outdoor ambiences.
    fade(gain.gain, id === 'water' || id === 'power' ? 2.5 : 1, .7)
  })
}

function stopCues() {
  generation++
  for (const voice of voices) voice.stop()
  voices.clear()
}

function refresh() {
  if (!active()) stopCues()
  mix()
  updateTrack()
  updateAmbience()
}

function save(key, value) {
  levels[key] = value
  try { localStorage.setItem('pikachu_' + key, JSON.stringify(value)) } catch { /* session only */ }
  if (key === 'ambience') updateAmbience()
  if (key === 'sfx_volume' && !value) stopCues()
  mix()
}

// Short samples are reusable. Stale loads from a previous scene must never fire during play.
function playSound(cue, { level = 1, rate = 1, delay = 0 } = {}) {
  if (!active() || !levels.sfx_volume || (alerts.has(cue) && !levels.alerts)) return
  if (cue === 'alarm') {
    const now = performance.now()
    if (now - lastAlarm < 1600) return
    lastAlarm = now
  }
  if (cue === 'match') {
    previousMatch = (previousMatch + 1 + Math.floor(Math.random()*3)) % 4
    cue = 'match' + (previousMatch + 1)
  }
  const file = cue === 'bomb' ? '/sounds/bomb.mp3' : 'fx/' + cue + '.wav'
  const volume = (ui.has(cue) ? .66 : cue === 'bomb' ? .35 : 1) * level
  const epoch = generation
  const requested = performance.now()
  function register(voice) {
    if (voices.size >= 7) {
      const first = voices.values().next().value
      first.stop()
      voices.delete(first)
    }
    voices.add(voice)
  }
  if (!ctx) {
    const el = new Audio(file.startsWith('/') ? file : '/sounds/v2/' + file)
    el.volume = Math.min(1, volume * levels.sfx_volume)
    const timer = setTimeout(() => el.play().catch(() => voices.delete(voice)), delay*1000)
    const voice = { stop() { clearTimeout(timer); el.pause() } }
    el.onended = () => voices.delete(voice)
    register(voice)
    return
  }
  decode(file).then(buffer => {
    if (!buffer || epoch !== generation || !active() || (alerts.has(cue) && !levels.alerts)) return
    const age = (performance.now() - requested) / 1000
    if (age > delay + (ui.has(cue) ? .16 : .7)) return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    const gain = ctx.createGain()
    gain.gain.value = volume
    source.connect(gain)
    gain.connect(effects)
    const voice = { stop: () => source.stop() }
    source.onended = () => { voices.delete(voice); source.disconnect(); gain.disconnect() }
    source.start(ctx.currentTime + Math.max(0, delay - age))
    register(voice)
  })
}

function unlock() {
  if (levels.muted || document.hidden) return
  const first = !enabled
  enabled = true
  setup()
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {})
  if (first || (!pending && (!current || current.el.paused))) refresh()
  if (first && ctx) {
    for (const file of ['pick','click','match1','match2','match3','match4','wrong','win','lose']) {
      decode('fx/' + file + '.wav')
    }
  }
}

function bind() {
  function visibility() {
    if (!document.hidden && enabled && ctx && !levels.muted) ctx.resume().catch(() => {})
    refresh()
  }
  for (const event of ['pointerdown','keydown','touchend']) window.addEventListener(event, unlock, true)
  document.addEventListener('visibilitychange', visibility)
  return () => {
    for (const event of ['pointerdown','keydown','touchend']) window.removeEventListener(event, unlock, true)
    document.removeEventListener('visibilitychange', visibility)
    enabled = false
    refresh()
  }
}

function setScene(id) {
  if (!Object.hasOwn(soundscapes,id) || scene === id) return
  scene = id
  frozen = false
  danger = 0
  stopCues()
  refresh()
  playSound(id === 'home' ? 'back' : id === 'reactor' ? 'energy' : id === 'garden' ? 'pick' : 'hint', { level:.72 })
}

function setPhase(next) {
  if (phase === next) return
  phase = next
  if (next === 'pause' || next === 'play' || next === 'menu') {
    stopCues()
    lastAlarm = -Infinity
    if (next !== 'menu') playSound(next === 'pause' ? 'back' : 'click')
  }
  mix()
}

export const pikachuAudio = {
  bind, playSound, setScene, setPhase,
  setOverlay(open) { overlay = open; mix() },
  preview(id) { preview = id; refresh() },
  getScene: () => scene,
  getBGMVolume: () => levels.bgm_volume,
  getSFXVolume: () => levels.sfx_volume,
  getAmbience: () => levels.ambience,
  alertsEnabled: () => levels.alerts,
  setBGMVolume: value => save('bgm_volume',value),
  setSFXVolume: value => save('sfx_volume',value),
  setAmbience: value => save('ambience',value),
  setAlerts: value => save('alerts',value),
  isMuted: () => levels.muted,
  toggleMute() {
    save('muted',!levels.muted)
    if (!levels.muted) unlock()
    refresh()
    return levels.muted
  },
  intensity(next, ice = false) {
    if (next === danger && frozen === ice) return
    danger = next
    frozen = ice
    mix()
  },
  result(won, stars = 0) {
    stopCues()
    playSound(won ? 'win' : 'lose')
    for (let i=0; i<stars; i++) playSound('star',{ delay:.12+i*.14, level:.45 })
  }
}
