import { projectPath } from './matchPath.js'
import { decks } from '../player/themes.js'

const beams = {
  gold: ['#ff9307', '#fff87c'],
  cyan: ['#008fff', '#86ffff'],
  aurora: ['#b127ff', '#ffabfb'],
}
const clamp = t => Math.max(0, Math.min(1, t))
const burst = 325, lifetime = 470

// Measure in cells, including the path around the outside of the board.
// The same geometry survives rotation and resize during a match.
export function trailGeometry(path, n) {
  const points = projectPath(path, n, n)
  let length = 0
  for (let i = 0; i < points.length; i++) {
    const p = points[i], prev = points[i-1]
    if (prev) length += Math.abs(p.x-prev.x) + Math.abs(p.y-prev.y)
    p.distance = length
  }
  return { points, length, duration: Math.min(100, 76 + length*5) }
}

function beam(ctx, trail, age, light) {
  const {points, length, duration, colors} = trail
  const end = length * clamp(age / duration)
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) {
    const p = points[i], prev = points[i-1]
    if (p.distance <= end) ctx.lineTo(p.x,p.y)
    else {
      const t = (end - prev.distance) / (p.distance - prev.distance)
      ctx.lineTo(prev.x + (p.x-prev.x)*t, prev.y + (p.y-prev.y)*t)
      break
    }
  }
  const opacity = clamp((burst-age)/160)
  if (!light) {
    ctx.globalAlpha = opacity*.28
    ctx.lineWidth = .30
    ctx.strokeStyle = colors[0]
    ctx.stroke()
  }
  ctx.globalAlpha = opacity
  ctx.lineWidth = .158
  ctx.strokeStyle = colors[0]
  ctx.stroke()
  ctx.lineWidth = .077
  ctx.strokeStyle = '#fff'
  ctx.stroke()
}

// Only draw copies of the two cleared faces. Their buttons are already free
// for subsequent moves, even if a wave fills the slots during the animation.
function collect(ctx, sheet, grid, trail, p, t) {
  const size = .9 + .075*Math.sin(Math.PI*clamp(t*2)) - .79*clamp((t-.34)/.66)**2
  ctx.globalAlpha = clamp((1-t)*2.4)
  ctx.fillStyle = '#fff7be'
  ctx.beginPath()
  ctx.roundRect(p.x-size/2,p.y-size/2,size,size,size*.2)
  ctx.fill()
  if (!sheet.naturalWidth) return
  const w = sheet.naturalWidth/grid, h = sheet.naturalHeight/grid
  const face = trail.face, d = size*.87
  ctx.drawImage(sheet,(face%grid+.035)*w,(Math.floor(face/grid)+.035)*h,w*.93,h*.93,
    p.x-d/2,p.y-d/2,d,d)
}

function flash(ctx, p, color, t, bomb, texture) {
  const radius = (.29+.41*(1-(1-t)**3)) * (bomb ? 2.25 : 1)
  ctx.globalAlpha = (1-t)**1.4
  ctx.strokeStyle = color
  ctx.lineWidth = .085*(1-t)+.023
  ctx.beginPath()
  ctx.arc(p.x,p.y,radius,0,Math.PI*2)
  ctx.stroke()
  if (texture) {
    const d = radius*3.65
    ctx.globalAlpha = Math.sin(Math.PI*t)**.75
    ctx.drawImage(texture,0,0,256,256,p.x-d/2,p.y-d/2,d,d)
  }
}

// Rasterize the SVG once. Four fixed rows below it hold the scores of the
// four most recent matches, so no font shaping or SVG parsing runs per frame.
function textureCache(buffer) {
  const stars = new Image()
  stars.onload = () => buffer.drawImage(stars,0,0,256,256)
  stars.src = new URL('./matchStars.svg',import.meta.url).href
  buffer.font = '1000 40px Nunito, sans-serif'
  buffer.textAlign = 'center'
  buffer.textBaseline = 'middle'
  buffer.lineJoin = 'round'
  buffer.lineWidth = 7
  buffer.strokeStyle = '#702c15'
  buffer.fillStyle = '#fffdeb'
  const labels = []
  let row = 0
  return score => {
    row = (row+1)%4
    const y = 256 + row*64
    if (labels[row] !== score) {
      const label = (score>0?'+':'')+score
      buffer.clearRect(0,y,256,64)
      buffer.strokeText(label,128,y+32)
      buffer.fillText(label,128,y+32)
      labels[row] = score
    }
    return y
  }
}

function paint(ctx, sheet, grid, trail, age, light, texture) {
  const {points, types, colors, scoreY} = trail
  const last = points[points.length-1]
  if (age < burst) beam(ctx,trail,age,light)
  for (let i=0; i<2; i++) {
    const p = i ? last : points[0]
    const elapsed = Math.max(0,age-i*24)
    if (elapsed < 156) collect(ctx,sheet,grid,trail,p,elapsed/156)
    if (elapsed < burst) flash(ctx,p,colors[1],elapsed/burst,types[i]===2,light ? null : texture)
  }
  if (age < 112) return
  const progress = clamp((age-112)/(lifetime-112))
  const y = last.y - Math.min(1.25,last.y+.45)*(1-(1-progress)**3)
  ctx.globalAlpha = Math.min(1, progress*6, (1-progress)*3)
  ctx.drawImage(texture,0,scoreY,256,64,last.x-1.84,y-.46,3.68,.92)
}

export function createTrails(canvas, n, deck) {
  const ctx = canvas.getContext('2d')
  if (!ctx || !ctx.roundRect || typeof ResizeObserver === 'undefined') return null
  const pack = decks[deck] || decks[0]
  const sheet = new Image()
  sheet.src = pack.art ? '/shop/'+pack.art+'.webp' : '/adventure/tiles.webp'
  const grid = pack.art ? 5 : 6
  const texture = document.createElement('canvas')
  texture.width = 256
  texture.height = 512
  const buffer = texture.getContext('2d')
  if (!buffer) return null
  const scoreRow = textureCache(buffer)
  const active = []
  const settings = document.documentElement.dataset
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let frame = 0, previous = 0, slow = 0, lightenUntil = 0
  function resize(width, force = false) {
    const pixels = Math.min(1120, Math.round(width*Math.min(2,window.devicePixelRatio || 1)))
    if (!pixels || (!force && pixels === canvas.width && pixels === canvas.height)) return
    canvas.width = canvas.height = pixels
    const unit = pixels / (n+2)
    ctx.setTransform(unit,0,0,unit,unit,unit)
    ctx.lineJoin = ctx.lineCap = 'round'
  }
  const observer = new ResizeObserver(([entry]) => resize(entry.contentRect.width))
  observer.observe(canvas)
  const restore = () => resize(canvas.clientWidth, true)
  canvas.addEventListener('contextrestored', restore)
  function clear() {
    cancelAnimationFrame(frame)
    frame = previous = slow = active.length = 0
    ctx.clearRect(-1,-1,n+2,n+2)
  }
  function draw(now) {
    frame = 0
    if (document.hidden || reduced.matches || settings.motion === 'off') return clear()
    const dt = now-previous
    // Cap sustained animation near 60 Hz, but never defer the first frame of a new match.
    if (previous && dt < 15 && active.at(-1)?.start != null) {
      frame = requestAnimationFrame(draw)
      return
    }
    if (previous && dt > 24) {
      if (++slow >= 3) lightenUntil = now+2500
    } else slow = Math.max(0,slow-1)
    previous = now
    const light = settings.matchDetail === 'low' || (settings.matchDetail !== 'high' && now < lightenUntil)
    ctx.clearRect(-1,-1,n+2,n+2)
    while (active.length && now-active[0].start >= lifetime) active.shift()
    for (const trail of active) {
      trail.start ??= now
      paint(ctx,sheet,grid,trail,now-trail.start,light,texture)
    }
    if (active.length) frame = requestAnimationFrame(draw)
    else previous = 0
  }
  return {
    show(effect, value, beamId) {
      if (reduced.matches || settings.motion === 'off' || ctx.isContextLost?.()) return false
      if (active.length >= 4) active.shift()
      active.push({
        ...trailGeometry(effect.path,n), face:pack.tiles[value-1], types:effect.types,
        colors:beams[beamId] || beams.gold, scoreY:scoreRow(effect.score),
      })
      if (!frame) frame = requestAnimationFrame(draw)
      return true
    },
    clear,
    destroy() {
      observer.disconnect()
      canvas.removeEventListener('contextrestored', restore)
      clear()
    },
  }
}
