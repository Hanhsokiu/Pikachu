// A tick may skip several seconds. Only announce the current state, never a backlog.
export function clockCue(before, after) {
  if (after >= before || after <= 0) return
  if (after <= 5) return 'tick'
  if (after === 10 || after === 30) return 'alarm'
}

export function intensityFor(pressure) {
  return pressure <= 10 ? 4 : pressure <= 25 ? 3 : pressure <= 50 ? 2 : pressure <= 75 ? 1 : 0
}

export function matchSounds(prev, next, effect) {
  if (next.status !== 'play' || prev.status !== 'play') return []
  const events = []
  if (effect?.wrong) events.push(['wrong'])
  else if (effect) {
    const special = effect.bombs.length ? 'bomb' : effect.types.includes(3) ? 'ice'
      : effect.types.includes(4) ? 'lose' : effect.types.includes(1) ? 'energy' : null
    events.push([special || 'match', special ? {} : { rate: 1 + .04 * Math.max(0,Math.min(5,next.combo)-1) }])
    if ([5,10,20].includes(next.combo)) events.push(['combo',{ delay:.1, level:.62 }])
  } else if (prev.selected !== next.selected && prev.shuffled === next.shuffled) {
    events.push([next.selected ? 'pick' : 'back'])
  }
  if (prev.shuffled !== next.shuffled) events.push(['shuffle',{delay:effect ? .15 : 0}])
  if (!next.overload) {
    const cue = clockCue(next.spec.seconds-prev.time,next.spec.seconds-next.time)
    if (cue) events.push([cue])
    return events
  }
  if (next.waves > prev.waves) events.push(['wave'])
  if (prev.freeze && !next.freeze) events.push(['ice',{rate:.82,level:.6}])
  if (!next.freeze) {
    const threshold = next.pressure <= 10 ? 10 : next.pressure <= 25 ? 25 : 0
    const entered = threshold && (prev.pressure > threshold || prev.freeze)
    const reminder = threshold && prev.time !== next.time && next.time % (threshold === 10 ? 3 : 6) === 0
    if (entered || reminder || (prev.wave > 3 && next.wave <= 3 && next.remaining > 0)) {
      events.push(['alarm',{rate:threshold === 10 ? 1.17 : 1,level:.8}])
    }
  }
  return events
}

export function adventureSounds(prev,next) {
  if (next.phase !== 'playing' || prev.phase !== 'playing') return []
  const events = []
  if (next.soundId !== prev.soundId && next.sound) {
    events.push([next.sound])
    if (next.bonus && !prev.bonus) events.push(['combo',{delay:.1,level:.65}])
    else if (next.left > prev.left) events.push(['energy',{delay:.1,level:.75}])
  }
  if (next.matched !== prev.matched) {
    const locked = new Map(prev.cells.filter(cell => cell?.lock).map(cell => [cell.id,cell]))
    for (const cell of next.cells) {
      const old = locked.get(cell?.id)
      if (old && old.lock > cell.lock) {
        events.push([old.special,{level:.75}])
        break
      }
    }
    if (next.level.id === 50 && [24,48].includes(next.matched)) events.push(['wave'])
  }
  const cue = clockCue(Math.ceil(prev.left/1000),Math.ceil(next.left/1000))
  if (cue) events.push([cue])
  return events
}
