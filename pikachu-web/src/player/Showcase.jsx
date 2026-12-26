import {useEffect,useRef} from 'react'
import {piece} from './wardrobe'
import {duelPoses,ownCard} from './showcase'
import {usePlayer} from './usePlayer'
import './showcase.css'

// Always available on the first paint, including countdowns and WebGL loss.
export function Portrait({look,small=false,pose}) {
  if(!look)return <span className="unknown-buddy" aria-hidden="true">?</span>
  const color=key=>piece(look,key).color
  const {pet,hat,charm}=look
  const fur=color('pet'), panda=pet==='panda', bunny=pet==='bunny'
  const retry=pose==='encourage',happy=pose==='jump'||pose==='spin'||pose==='finale'||pose==='trophy'
  return <svg aria-hidden="true" className="buddy-print" data-gesture={happy?'cheer':pose} viewBox={small?'8 3 124 124':'0 0 140 180'}>
    <g stroke="#522850" strokeWidth="3" strokeLinejoin="round">
      {!small&&<>
        {charm==='wings'&&<path d="M70 120Q-20 49 24 127L49 135H91L116 127Q160 49 70 120" fill="#8eebff"/>}
        <rect x="39" y="130" width="62" height="28" rx="10" fill={color('pants')}/>
        {[-1,1].map(s=><g key={s}>
          <rect x={55+s*18} y="150" width="30" height="18" rx="9" fill={color('shoes')}/>
          <g transform={`translate(${70+s*25} 116) scale(${s} 1)`}>
            <g className={s===1?'print-paw right-paw':'print-paw'}>
              <path d="M0 0l21 18" stroke={color('shirt')} strokeWidth="15" strokeLinecap="round"/>
              <circle cx="21" cy="18" r="8" fill={panda?'#38283b':fur}/>
            </g>
          </g>
        </g>)}
        <rect x="37" y="98" width="66" height="46" rx="18" fill={color('shirt')}/>
        <text x="70" y="135" textAnchor="middle" fontSize="23" stroke="none">{charm==='none'?'★':piece(look,'charm').icon}</text>
      </>}
      <g className="print-head">
        {[-1,1].map(s=><g key={s} transform={`translate(70 0) scale(${s} 1)`}>
          {pet==='fox'||pet==='cat'?<path fill={fur} d="M8 46L45 18Q53 16 49 74Z"/>:
            <ellipse cx="34" cy={bunny?39:52} rx={bunny?13:19} ry={bunny?33:18} fill={panda?'#38283b':fur} transform="rotate(18 34 52)"/>}
          <path d="M23 49l17 -17 2 23" stroke="none" fill="#ffacaa"/>
        </g>)}
        <rect x="17" y="34" width="106" height="80" rx="40" fill={fur}/>
        <ellipse cx="70" cy="94" rx="26" ry="17" fill="#fff3d9" stroke="none"/>
        {[-1,1].map(s=><g key={s} transform={`translate(${70+s*22} 76)`}>
          {panda&&<ellipse rx="15" ry="18" fill="#47334b"/>}
          <g className="print-rest">
            <ellipse rx="8" ry="11" fill="#301c34" stroke="none"/>
            <circle cx="-2" cy="-4" r="3" fill="white" stroke="none"/>
          </g>
          {(happy||retry)&&<path className="print-emotion" d={happy?'M-9 2Q0 -12 9 2':'M-9 -2Q0 9 9 -2'} strokeWidth="5" strokeLinecap="round" fill="none"/>}
          <ellipse cx={s*11} cy="13" rx="7" ry="4" fill="#ff8896" stroke="none"/>
          {(charm==='glasses'||(s===1&&charm==='monocle'))&&<circle r="17" fill="none"/>}
        </g>)}
        <path d="M66 88h8l-4 4z" fill="#59303f"/>
        <path className="print-rest" d="M60 95q5 5 10 0q5 5 10 0" fill="none" strokeLinecap="round"/>
        {(happy||retry)&&<path className="print-emotion" d={retry?'M62 102q8 -7 16 0':'M60 95h20q-10 21 -20 0Z'}
          fill={happy?'#ed7180':'none'} strokeLinecap="round"/>}
        {hat!=='bare'&&<text x="70" y="48" textAnchor="middle" fontSize="48" stroke="none">{piece(look,'hat').icon}</text>}
      </g>
    </g>
  </svg>
}

function LiveCast({actors,layout}) {
  const ref=useRef(null)
  const key=JSON.stringify(actors)
  useEffect(()=>{
    const canvas=ref.current
    const host=canvas.parentElement
    const quality=document.documentElement.dataset.matchDetail
    if(!window.WebGL2RenderingContext || quality==='low' ||
      (quality!=='high' && (navigator.connection?.saveData || navigator.deviceMemory<=2 ||
        navigator.hardwareConcurrency<=2)))return
    let active=true,view
    function stop(){
      active=false
      canvas.removeEventListener('webglcontextlost',stop)
      host.removeAttribute('data-ready')
      view?.destroy()
      view=null
    }
    canvas.addEventListener('webglcontextlost',stop)
    // Allow the score and buttons to paint first. Do not fetch Three for quick retries.
    const timer=setTimeout(async()=>{
      try {
        const {stage}=await import('./stage')
        if(!active)return
        view=stage(canvas,{layout,onError:stop,onFrame:()=>{
          if(active && !host.hasAttribute('data-ready'))host.setAttribute('data-ready','')
        }})
        view.show(JSON.parse(key))
      } catch {stop()}
    },140)
    return ()=>{clearTimeout(timer);stop()}
  },[key,layout])
  return <canvas key={key} ref={ref} aria-hidden="true"/>
}

export function Cast({cards,poses,layout='solo',live=true}) {
  const actors=cards.map((card,i)=>({look:card?.look,pose:poses[i]}))
  return <div className={'buddy-cast cast-'+layout} aria-hidden="true">
    {cards.map((card,i)=><span key={i} className={'cast-spot'+(card?.champion?' season-star':'')}>
      {card&&<Portrait look={card.look} pose={layout==='podium'?undefined:poses[i]}/>}
    </span>)}
    {live&&actors.some(a=>a.look)&&<LiveCast layout={layout} actors={actors}/>}
  </div>
}

export function FinishBuddy({pose}) {
  const {info}=usePlayer()
  return <div className={'finish-buddy pose-'+pose}>
    <Cast cards={[ownCard(info)]} poses={[pose]}/>
    {['trophy','finale'].includes(pose)&&<span aria-hidden="true">🏆</span>}
  </div>
}

export function FaceOff({opponent,result,name='Bạn'}) {
  const {info}=usePlayer()
  const cards=[ownCard(info,name),opponent||{name:'Đối thủ'}]
  const poses=result?duelPoses(result):['wave','wave']
  return <section className="buddy-versus">
    <Cast cards={cards} layout="duel" poses={poses} live={!!result}/>
    <strong>{result?.draw?'=':'VS'}</strong>
    {cards.map(({name},i)=><span key={i} className={result&&!result.draw&&result.win===(i===0)?'victor':''}>{name}</span>)}
  </section>
}
