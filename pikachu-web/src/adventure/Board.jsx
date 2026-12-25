import { memo, useState } from 'react'
import MatchFx from '../components/MatchFx'
import { bindTileTap } from '../components/lens'
import { compactEffects } from '../components/matchPath'
import { worlds, names } from './levels'
import { Face } from './Parts'

const marks = { ice: '❄', vine: '🌿', lantern: '🏮', clock: '+5', bubble: '' }
const labels = { ice: 'Băng', vine: 'Dây leo', lantern: 'Đèn lồng', clock: 'Thêm giờ', bubble: 'Bong bóng' }

function Trace({ line, rows, cols, vertical }) {
  // Map exterior routes to the actual gutter rather than the adjacent HUD.
  const axis = (x, size) => x === 0 ? -0.18 : x > size ? size + 0.18 : x - 0.5
  const points = line.map(({ r, c }) => [axis(vertical ? r : c, cols) * 100, axis(vertical ? c : r, rows) * 100])
  return <svg className="adv-trace" viewBox={'0 0 ' + cols * 100 + ' ' + rows * 100} aria-hidden="true">
    {[['#ff8800', 11], ['#ffe412', 7], ['#fff', 3]].map(([color, width]) =>
      <polyline key={color} points={points.map(p => p.join(',')).join(' ')} fill="none"
        stroke={color} strokeWidth={width} strokeLinejoin="round" strokeLinecap="round" />)}
    {points.map(([x,y], i) => <g key={i} transform={'translate(' + x + ',' + y + ')'}>
      <path className="adv-flash" fill="white" d="M0 -23 5 -5 23 0 5 5 0 23 -5 5 -23 0 -5 -5Z" />
      {(i === 0 || i === points.length - 1) && Array.from({length:6}, (_,j) =>
        <g key={j} transform={'rotate(' + j*60 + ')'}>
          <circle className="spark" fill="#ffeb7a" r="7" />
        </g>)}
    </g>)}
  </svg>
}

export default memo(function Board({ level, cells, selection, wrong, hint, pending, send, vertical }) {
  const [compact] = useState(compactEffects)
  const rows = vertical ? level.cols : level.rows
  const cols = vertical ? level.rows : level.cols
  const col = i => vertical ? Math.floor(i / level.cols) : i % level.cols
  const row = i => vertical ? i % level.cols : Math.floor(i / level.cols)
  const faces = worlds[level.world].faces
  const match = pending || hint
  const reveal = level.id === 1 && cells.every(Boolean) && selection === null && !match
  return <div className="adv-frame" style={{ '--cols': cols, '--rows': rows }}>
    <div className={compact?'adv-grid compact':'adv-grid'} data-rows={rows} data-cols={cols} role="group" aria-label="Bàn ghép đôi"
      ref={board=>bindTileTap(board,tile=>send('cell',+tile.dataset.index))}>
      {cells.map((cell, i) => !cell && <div className="adv-slot" key={'space' + i}
        style={{ gridColumn: col(i) + 1, gridRow: row(i) + 1 }} />)}
      {cells.map((cell, i) => {
        if (!cell) return null
        const face = faces[cell.face]
        const highlighted = i === match?.a || i === match?.b
        const state = wrong.includes(i) ? 'miss' : i === selection ? 'selected'
          : highlighted || (reveal && i < 2) ? 'lit' : ''
        const mark = cell.special
        return <button type="button" key={cell.id}
          className={'adv-cell ' + state + ' ' + mark + (highlighted && pending ? ' matching' : '')} data-index={i}
          data-position={row(i)*cols+col(i)} data-r={row(i)} data-c={col(i)}
          data-value={cell.cover || cell.lock ? undefined : cell.face}
          style={{ left: col(i) * 100 / cols + '%', top: row(i) * 100 / rows + '%' }}
          aria-label={(cell.cover ? 'Chạm gỡ lớp chắn · ' : '') + (mark ? labels[mark] + ' · ' : '') + names[face] + ', hàng ' +
            (row(i) + 1) + ' cột ' + (col(i) + 1)}
          aria-pressed={selection === i} onClick={() => send('cell', i)}>
          <span className="adv-stone">
            <Face face={face} />
            {cell.cover > 0 && <em className="shell">{cell.cover > 1 ? '×2' : '✧'}</em>}
            {mark && <b aria-hidden="true">{marks[mark]}{cell.lock === 2 && '2'}</b>}
          </span>
        </button>
      })}
      {pending && (compact
        ? <MatchFx path={pending.line} rows={rows} cols={cols} vertical={vertical}/>
        : <Trace line={pending.line} rows={rows} cols={cols} vertical={vertical} />)}
    </div>
    {[0,1,2,3].map(i => <i className={'adv-gem g' + i} key={i} />)}
  </div>
}, (a,b) => a.level===b.level && a.cells===b.cells && a.selection===b.selection &&
  a.wrong===b.wrong && a.hint===b.hint && a.pending?.line===b.pending?.line &&
  a.send===b.send && a.vertical===b.vertical)
