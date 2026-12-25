import { Face } from '../adventure/Parts'

const colors = {
  cloud:['#75c7ef','#efffff'], ruby:['#bc163f','#ff7392'], crystal:['#4051cb','#6df9ff'],
  kitty:['#8e445c','#ffb1bd'], sakura:['#b73876','#ffb0d1'], orbit:['#453194','#b088ff'],
  angel:['#337ac5','#bdeefe'], laurel:['#087968','#90e778'], dragon:['#8f201a','#ff7929'],
  season:['#af530c','#ffcf32']
}
function Gem({x,y,size=1}) {
  return <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M0-12 10 0 0 12 -10 0Z" stroke="#fff8b4" strokeWidth="2" fill="var(--rim-dark)"/>
    <path d="M0-10 8 0 0 4 -8 0Z" fill="var(--rim-light)"/>
    <path d="M-7 0 0-10 0 3Z" fill="#fff9"/>
  </g>
}
function Side({kind}) {
  switch (kind) {
    case 'kitty': return <path d="M15 35Q11 4 17 6Q35 7 43 18L34 22 22 15 21 29Z" fill="#ff92ae"/>
    case 'dragon': return <path d="M31 23Q9 23 9 4Q2 25 17 40L4 34Q5 48 15 55L6 54Q9 65 21 69Z" fill="#ff6c20"/>
    case 'angel': return <path d="M19 45L-6 23Q-6 39 8 45L-4 40Q-3 51 10 55L0 54Q3 63 20 68Z" fill="#f8ffff"/>
    case 'laurel': return [0,1,2,3,4].map(i=><path key={i} transform={'rotate('+(-50+i*23)+' 50 50)'}
      d="M11 52Q-1 43 7 34Q18 38 11 52" fill={i%2?'#f9db4d':'#9bff92'}/>)
    case 'crystal': return <g><Gem x={13} y={50}/><Gem x={23} y={23} size={.62}/></g>
    case 'sakura': return <g transform="translate(20 73)">
      {[0,72,144,216,288].map(a=><ellipse key={a} transform={'rotate('+a+')'} cy="-8" rx="5" ry="8" fill="#ffbfda" strokeWidth="1.5"/>)}
      <circle r="5" fill="#ffd259"/>
    </g>
    case 'ruby': return <path d="M22 68Q-4 59 8 50Q14 45 19 52Q24 42 30 51Q34 57 22 68Z" fill="#ff486c" stroke="#ffef92"/>
    case 'orbit': return <g><circle cx="14" cy="26" r="7" fill="#ffcf5a"/><path fill="#fff" stroke="none" d="M12 52 16 62 24 65 16 68 12 78 9 68 1 65 9 62Z"/></g>
    case 'season': return <path d="M28 22 23 5 41 15 50 0 50 20Z" fill="#ffce35"/>
    default: return <path d="M15 73Q1 72 6 64Q8 61 13 62Q15 53 24 59L32 72Z" fill="white" stroke="#8bdaff"/>
  }
}

export default function Avatar({hero,frame}) {
  const [dark,light]=colors[frame] || colors.cloud
  return <span className="player-avatar" style={{'--rim-dark':dark,'--rim-light':light}} data-frame={frame}>
    <Face face={hero}/>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <g fill="none" stroke={dark} strokeWidth="12">
        <circle cx="50" cy="50" r="38"/>
        <circle cx="50" cy="50" r="38" stroke={light} strokeWidth="8"/>
        <circle cx="50" cy="50" r="41" stroke="#fff9d2" strokeWidth="2.5"/>
      </g>
      <g stroke={dark} strokeWidth="2.5" strokeLinejoin="round">
        <Side kind={frame}/>
        <g transform="translate(100) scale(-1 1)"><Side kind={frame}/></g>
      </g>
      {frame!=='cloud' && <Gem x={50} y={88} size={.83}/>}
    </svg>
  </span>
}
