import {useEffect,useRef,useState} from 'react'
import {outfits,piece,quote,slots,wardrobe,worn} from './wardrobe'
import {usePlayer} from './usePlayer'
import {number} from '../utils/format'
import {pikachuAudio} from '../utils/pikachuAudio'
import './wardrobe.css'

function FlatBuddy({look}) {
  const color=slot=>piece(look,slot).color
  return <svg className="flat-buddy" viewBox="0 0 160 190" aria-hidden="true">
    <ellipse cx="80" cy="176" rx="55" ry="8" fill="#062c5880"/>
    <path d="M53 133h54v29H53z" fill={color('pants')}/>
    {[61,99].map(x=><ellipse key={x} cx={x} cy="165" rx="17" ry="10" fill={color('shoes')}/>)}
    <rect x="43" y="94" width="74" height="45" rx="19" fill={color('shirt')}/>
    <text x="80" y="108" textAnchor="middle" fontSize="96">{piece(look,'pet').icon}</text>
    {look.hat!=='bare' && <text x="80" y="44" fontSize="44" textAnchor="middle">{piece(look,'hat').icon}</text>}
    {look.charm!=='none' && <text x="80" y={look.charm==='glasses'?86:130} textAnchor="middle" fontSize="33">{piece(look,'charm').icon}</text>}
  </svg>
}

function ViewButton({view,action,label,children}) {
  const touch=useRef(false)
  return <button className={'turn '+action} aria-label={label}
    onPointerDown={e=>{if(e.isPrimary)touch.current=e.pointerType!=='mouse'}}
    onPointerUp={e=>{
      if(!touch.current || !e.isPrimary)return
      const box=e.currentTarget.getBoundingClientRect()
      if(e.clientX>=box.left && e.clientX<=box.right && e.clientY>=box.top && e.clientY<=box.bottom)
        view.current?.control(action)
    }}
    onClick={e=>{if(!touch.current || e.detail===0)view.current?.control(action)}}>
    {children}
  </button>
}

function Preview({look}) {
  const canvas=useRef(null)
  const view=useRef(null)
  const [state,setState]=useState('loading')
  const key=JSON.stringify(look)
  useEffect(()=>{
    let live=true
    const el=canvas.current
    const failed=()=>{if(live)setState('flat')}
    el.addEventListener('webglcontextlost',failed)
    import('./stage').then(({stage})=>{
      if(!live)return
      view.current=stage(el)
      setState('ready')
    }).catch(failed)
    return ()=>{
      live=false
      el.removeEventListener('webglcontextlost',failed)
      view.current?.destroy()
      view.current=null
    }
  },[])
  useEffect(()=>{
    if(state==='ready')view.current?.show(JSON.parse(key))
  },[state,key])
  return <div className="fitting-stage" data-view={state}>
    <canvas ref={canvas} aria-label={'Nhân vật '+piece(look,'pet').name+' · Kéo để xoay, chạm để vẫy tay'}/>
    {state==='loading' && <span role="status">Đang mở phòng thử đồ…</span>}
    {state==='flat' && <FlatBuddy look={look}/>}
    <b>{piece(look,'pet').name}</b>
    {state==='ready'?<>
      <ViewButton view={view} action="left" label="Xoay trái">‹</ViewButton>
      <ViewButton view={view} action="right" label="Xoay phải">›</ViewButton>
      <ViewButton view={view} action="zoom" label="Phóng to hoặc thu nhỏ">⤢</ViewButton>
      <ViewButton view={view} action="reset" label="Quay về phía trước">↺</ViewButton>
    </>:state==='flat'&&<small>Xem 2D · Thiết bị chưa hỗ trợ WebGL</small>}
  </div>
}

export function ProfileBuddy({open}) {
  const {info}=usePlayer()
  return <div className="profile-buddy">
    <Preview look={worn(info.equipped)}/>
    <button className="ui-action" onClick={open}>Mở tủ đồ</button>
  </div>
}

export function Wardrobe({back}) {
  const {p,info,dispatch}=usePlayer()
  const current=worn(info.equipped)
  const [look,wear]=useState(current)
  const [category,choose]=useState('pet')
  const [confirm,ask]=useState(null)
  const [message,say]=useState('')
  const {total,missing}=quote(look,info.owned)
  const changed=Object.keys(slots).some(s=>look[s]!==current[s])
  const short=total-info.wallet
  const favorites=category==='favorite'
  function preview(next) {
    wear(next)
    ask(null)
    say('')
    pikachuAudio.playSound('pick')
  }
  function apply(){
    if(!changed || short>0)return
    if(total && total!==confirm){ask(total);return}
    dispatch({type:'dress',look,total,at:Date.now()})
    ask(null)
    say(total?'Đã mua và mặc bộ đồ mới!':'Đã trang bị!')
    pikachuAudio.playSound('energy')
  }
  return <section className="closet">
    <div className="closet-heading">
      <button onClick={back}>‹ Quay lại</button>
      <strong>Tủ đồ</strong>
      <button disabled={!changed} onClick={()=>preview(current)}>Đặt lại</button>
    </div>
    <div className="fitting-room">
      <Preview look={look}/>
      <div className="outfits">
        {confirm!==null && confirm===total && total>0 ? <div className="order">
          <h3>Xác nhận mua {missing.length} món</h3>
          {missing.map(item=><div key={item.id}><span>{item.icon} {item.name}</span><b>{number(item.cost)} xu</b></div>)}
          <p>Còn lại {number(info.wallet-total)} xu</p>
          <button className="ui-action" disabled={short>0} onClick={apply}>Xác nhận · {number(total)} xu</button>
          <button className="ui-action subtle" onClick={()=>ask(null)}>Thử tiếp</button>
        </div>:<>
          <nav className="clothes-tabs" aria-label="Loại trang phục">
            {Object.entries({...slots,sets:'Phối sẵn',favorite:'Bộ đã lưu'}).map(([key,label])=>
              <button key={key} aria-pressed={category===key} onClick={()=>{choose(key);say('')}}>{label}</button>)}
          </nav>
          {category==='sets'?<div className="garments" key="sets">
            {outfits.map(({name,icon,clothes})=>{
              const next={...look,...clothes}
              const price=quote(next,info.owned).total
              return <button key={name} style={{'--swatch':piece(next,'shirt').color}}
                aria-pressed={Object.entries(clothes).every(([slot,v])=>look[slot]===v)}
                onClick={()=>preview(next)}>
                <i aria-hidden="true">{icon}</i><span>{name}</span>
                <small>{price?number(price)+' 🪙':'Đã có'}</small>
              </button>
            })}
          </div>:favorites?<div className="saved-looks">
            {[0,1,2].map(i=>{
              const outfit=p.looks?.[i]?.look
              const saved=quote(outfit,info.owned)
              return <div key={i}>
                <button disabled={!saved} onClick={()=>preview(outfit)}>Bộ {i+1} {saved?saved.pieces.filter(t=>!['bare','none'].includes(t.value)).map(t=>t.icon).join(''):'· Trống'}</button>
                <button disabled={changed} onClick={()=>{
                  dispatch({type:'favorite',index:i,at:Date.now()})
                  say('Đã lưu bộ '+(i+1))
                }}>{saved?'Ghi đè':'Lưu bộ'}</button>
              </div>
            })}
          </div>:<div className="garments" key={category}>
            {wardrobe.filter(item=>item.slot===category).map(item=>
              <button key={item.id} data-item={item.id} aria-pressed={look[category]===item.value}
                style={{'--swatch':item.color}} onClick={()=>preview({...look,[category]:item.value})}>
                <i aria-hidden="true">{item.icon}</i>
                <span>{item.name}</span>
                <small>{current[category]===item.value?'Đang mặc':info.owned.has(item.id)?'Sở hữu':number(item.cost)+' 🪙'}</small>
              </button>)}
          </div>}
          <p role="status">{message || (short>0?'Cần thêm '+number(short)+' xu · Xem Nhiệm vụ':changed?
            (total?'Đang thử '+missing.length+' món chưa mua.':'Bạn đang thử đồ đã có.') :
            favorites?'Lưu bộ đang mặc hoặc chọn bộ để thử.':category==='sets'?'Phối đồ trên nhân vật bạn chọn.':'Thử đồ miễn phí · Kéo để xoay nhân vật')}</p>
          <button className="ui-action wear" disabled={!changed||short>0} onClick={apply}>
            {total?'Mua và mặc · '+number(total)+' xu':changed?'Trang bị':'Đang trang bị'}
          </button>
        </>}
      </div>
    </div>
  </section>
}
