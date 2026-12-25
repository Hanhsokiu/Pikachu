// A short tap remains a native click. Hold, slide to inspect and release to select.
export function installLens() {
  const selector = '.pair-tile,.adv-cell'
  let active, timer, lens, cancelClick = 0
  function stop() {
    clearTimeout(timer)
    lens?.remove()
    lens = active = null
  }
  function inspect(x, y) {
    const tile = document.elementFromPoint(x, y)?.closest(selector)
    if (!tile || !active.board.contains(tile)) {
      lens.hidden = true
      return null
    }
    lens.hidden = false
    lens.style.left = Math.max(42, Math.min(innerWidth - 42, x)) + 'px'
    lens.style.top = (y > 115 ? y - 75 : y + 85) + 'px'
    const face = tile.querySelector('.adv-face')
    if (face && lens.dataset.face !== face.dataset.face) {
      lens.dataset.face = face.dataset.face
      lens.replaceChildren(face.cloneNode())
    }
    return tile
  }
  function down(event) {
    if (
      event.pointerType === 'mouse' || !event.isPrimary || document.documentElement.dataset.lens === 'off'
    ) return
    const board = event.target.closest('.adv-grid,.pair-grid')
    if (!board) return
    stop()
    active = { id: event.pointerId, board, x: event.clientX, y: event.clientY }
    timer = setTimeout(() => {
      lens = document.createElement('div')
      lens.className = 'tile-lens'
      lens.setAttribute('aria-hidden', 'true')
      document.body.append(lens)
      inspect(active.x, active.y)
    }, 200)
  }
  function move(e) {
    if (e.pointerId !== active?.id) return
    active.x = e.clientX
    active.y = e.clientY
    if (lens) inspect(active.x, active.y)
  }
  function up(e) {
    if (e.pointerId !== active?.id) return
    if (lens) {
      cancelClick = performance.now() + 350
      const tile = inspect(e.clientX, e.clientY)
      tile?.click()
    }
    stop()
  }
  function click(e) {
    if (
      e.isTrusted && e.detail && performance.now() < cancelClick && e.target.closest('.adv-grid,.pair-grid')
    ) {
      cancelClick = 0
      e.stopPropagation()
      e.preventDefault()
    }
  }
  const events = {
    pointerdown: down,
    pointermove: move,
    pointerup: up,
    pointercancel: stop,
    click,
    visibilitychange: stop,
  }
  for (const [key, fn] of Object.entries(events)) document.addEventListener(key, fn, true)
  return () => {
    stop()
    for (const [key, fn] of Object.entries(events)) document.removeEventListener(key, fn, true)
  }
}
