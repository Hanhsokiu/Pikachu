// Deliver resolved touches without dispatching a second DOM event per tile.
// Native clicks still work for mouse, keyboard and assistive technologies.
const handlers = new WeakMap()
export function bindTileTap(board, onTap) {
  handlers.set(board,onTap)
  return () => handlers.delete(board)
}

// Touch uses the grid coordinates, independent of tile scale, badges and browser tap correction.
export function gridIndex(rect, rows, cols, x, y) {
  if (!rect.width || !rect.height) return -1
  const col = Math.floor((x - rect.left) * cols / rect.width)
  const row = Math.floor((y - rect.top) * rows / rect.height)
  return col<0 || col>=cols || row<0 || row>=rows ? -1 : row*cols+col
}

export function installLens() {
  const selector='.adv-grid,.pair-grid'
  let active, timer, lens, handled, frame
  function stop() {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    lens?.remove()
    lens=active=null
  }
  function tileAt(x,y) {
    const {board,rect,rows,cols}=active
    const i=gridIndex(rect,rows,cols,x,y)
    if(i<0 || !board.isConnected) return null
    if(board.dataset.cols) return board.querySelector('[data-position="'+i+'"]')
    const cell=board.children[i]
    return cell?.matches('.pair-tile') ? cell : null
  }
  function inspect() {
    const {x,y}=active
    const tile=tileAt(x,y)
    lens.hidden=!tile
    if (!tile) return
    lens.style.left=Math.max(42,Math.min(innerWidth-42,x))+'px'
    lens.style.top=(y>115?y-75:y+85)+'px'
    const face=tile.querySelector('.adv-face')
    if (face && lens.previewTile!==tile) {
      lens.previewTile=tile
      const badge=tile.querySelector('b')
      lens.replaceChildren(face.cloneNode())
      if(badge) {
        const mark=badge.cloneNode(true)
        mark.style.backgroundColor=getComputedStyle(badge).backgroundColor
        lens.append(mark)
      }
    }
  }
  function finishTouch(e) {
    // Avoid a second hit test and synthesized click on the newly cleared grid.
    if (e.cancelable && handled?.board===e.currentTarget) e.preventDefault()
  }
  function down(e) {
    if(!e.isPrimary) return
    handled=null
    stop()
    if(e.pointerType!=='touch' && e.pointerType!=='pen') return
    const board=e.target.closest(selector)
    if (!board) return
    // The board already resolves the gesture on pointerup. Skip compatibility mouse events.
    if(e.cancelable) e.preventDefault()
    if(e.pointerType==='touch') board.addEventListener('touchend',finishTouch,{once:true,passive:false})
    const {clientX:x,clientY:y}=e
    const cols=Number(board.dataset.cols || board.dataset.size)
    const rows=Number(board.dataset.rows || cols)
    const rect=board.getBoundingClientRect()
    active={board,rect,cols,rows,id:e.pointerId,x,y,startX:x,startY:y}
    active.first=tileAt(x,y)
    if(document.documentElement.dataset.lens==='off')return
    timer=setTimeout(()=>{
      lens=document.createElement('div')
      lens.className='tile-lens'
      lens.setAttribute('aria-hidden','true')
      document.body.append(lens)
      inspect()
    },200)
  }
  function move(e) {
    if (e.pointerId!==active?.id) return
    active.x=e.clientX
    active.y=e.clientY
    if(lens) {
      cancelAnimationFrame(frame)
      frame=requestAnimationFrame(inspect)
    }
  }
  function up(e) {
    if(e.pointerId!==active?.id) return
    const {board,first,id,startX,startY,rect,cols}=active
    const moved=Math.hypot(e.clientX-startX,e.clientY-startY)>rect.width/cols*.48
    const target=moved || lens ? tileAt(e.clientX,e.clientY) : first
    handled={board,id}
    const swipe=first && target && first!==target && moved && !lens &&
      first.dataset.value && first.dataset.value===target.dataset.value &&
      !board.querySelector('[aria-pressed="true"]') &&
      Math.abs(+first.dataset.r-target.dataset.r)+Math.abs(+first.dataset.c-target.dataset.c)===1
    stop()
    if(!board.isConnected || document.querySelector('dialog[open]')) return
    const tap=handlers.get(board)
    if (!tap || !target || !board.contains(target)) return
    if(swipe && board.contains(first)) tap(first)
    tap(target)
  }
  function click(e) {
    // Suppress only the compatibility click for this gesture. A new tap resets it on pointerdown.
    if (!handled || !e.isTrusted || !e.detail || !handled.board.contains(e.target)) return
    if(e.pointerId>0 && e.pointerId!==handled.id && e.pointerType!=='touch')return
    handled=null
    e.stopPropagation()
    e.preventDefault()
  }
  function cancel(e) {
    if(e.pointerId===active?.id) stop()
  }
  const events={pointerdown:down,pointermove:move,pointerup:up,pointercancel:cancel,click,visibilitychange:stop}
  for(const [key,fn] of Object.entries(events))document.addEventListener(key,fn,true)
  window.addEventListener('resize',stop)
  return ()=>{
    stop()
    window.removeEventListener('resize',stop)
    for(const [key,fn] of Object.entries(events))document.removeEventListener(key,fn,true)
  }
}
