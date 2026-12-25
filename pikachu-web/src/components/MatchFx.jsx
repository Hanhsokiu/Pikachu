import { memo } from 'react'
import { Face } from '../adventure/Parts'
import { matchPath } from './matchPath'
import './matchFx.css'

export default memo(function MatchFx({path, rows, cols, vertical, effect}) {
  const {segments, ends} = matchPath(path, rows, cols, vertical)
  return <div className="match-fx" aria-hidden="true">
    {effect && ends.map((style,i) =>
      <span key={i} style={style} className={'fx-tile type-'+effect.types[i]}>
        <Face face={effect.face}/>
      </span>)}
    {segments.map(({across,style},i) =>
      <span key={i} style={style} className={across?'fx-horizontal':'fx-vertical'}/>)}
    {ends.map((style,i) =>
      <span key={i} className={'fx-ring'+(effect?.types[i]===2?' fx-bomb':'')} style={style}/>)}
    {effect && <span className="fx-score" style={ends[1]}>
      {effect.score>0?'+':''}{effect.score}
    </span>}
  </div>
})
