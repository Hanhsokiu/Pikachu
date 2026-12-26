export function compactEffects() {
  return matchMedia('(pointer: coarse)').matches || document.documentElement.dataset.quality === 'low'
}

// Project the engine's padded grid onto the board. Outside links stay in the frame.
function axis(value, size) {
  return value === 0 ? -.17 : value > size ? size + .17 : value - .5
}

export function projectPath(path, rows, cols, vertical = false) {
  return path.map(({r,c}) => ({
    x:axis(vertical ? r : c, cols),
    y:axis(vertical ? c : r, rows)
  }))
}

export function matchPath(path, rows, cols, vertical = false) {
  const points = projectPath(path, rows, cols, vertical)
  const position = ({x,y}) => ({left:x*100/cols+'%', top:y*100/rows+'%'})
  let length = 0
  const segments = points.slice(1).map(({x,y},i) => {
    const from = points[i]
    const across = y === from.y
    const distance = Math.abs(x-from.x) + Math.abs(y-from.y)
    const start = length
    length += distance
    return {
      across, start, distance,
      style:{
        ...position({x:Math.min(x,from.x),y:Math.min(y,from.y)}),
        [across?'width':'height']:distance*100/(across?cols:rows)+'%',
        transformOrigin: across ? (x>from.x?'left':'right') : (y>from.y?'top':'bottom')
      }
    }
  })
  // Draw at constant speed through bends, even if one leg is very short.
  const msPerCell = Math.min(100, 76 + length*5) / length
  for (const s of segments) {
    s.style.animationDelay = s.start*msPerCell+'ms'
    s.style.animationDuration = s.distance*msPerCell+'ms'
  }
  return {segments, ends:[position(points[0]),position(points.at(-1))]}
}
