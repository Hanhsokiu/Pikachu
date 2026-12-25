import { useEffect, useState } from 'react'
import { usePlayer } from './usePlayer'
import { shop } from './model'
import { sceneStyle } from './themes'
import { number } from '../utils/format'
import { pikachuAudio } from '../utils/pikachuAudio'
import { Art, Panel } from '../components/Ui'
import Avatar from '../components/Avatar'
import TileFace from '../components/TileFace'
import './boutique.css'

const categories={skin:'Phong cảnh',deck:'Bộ hình',frame:'Khung',hero:'Đại diện',beam:'Đường nối',music:'Nhạc'}
const notes={
  skin:'Dùng tại sảnh và trên bàn chơi. Bản đồ Vượt ải giữ cảnh của từng thế giới.',
  deck:'21 hình khác nhau. Vượt ải giữ bộ hình riêng theo câu chuyện.',
  frame:'Khung bao quanh ảnh đại diện ở sảnh và hồ sơ.',
  hero:'Thử cùng khung bạn đang trang bị.',
  beam:'Ánh sáng khi nối đúng một cặp.',
  music:'Nhạc nền khi chơi và ở sảnh.'
}
function Sample({item,gear,full=false}) {
  const {slot,value}=item
  if(slot==='skin')return <span className="scene-print" style={sceneStyle(value,!full)}/>
  if(slot==='deck')return <span className="deck-print">
    {Array.from({length:full?21:6},(_,i)=>
      <TileFace key={i} deck={value} value={i+1}/>)}
  </span>
  if(slot==='hero'||slot==='frame')return <Avatar hero={slot==='hero'?value:gear.hero} frame={slot==='frame'?value:gear.frame}/>
  if(slot==='beam')return <span className={'light-print '+value}/>
  return <Art id={2}/>
}

function Inspect({item,close}) {
  const {info,dispatch}=usePlayer()
  const {slot,cost,id,value}=item
  const active=info.equipped[slot]===value
  const owned=info.owned.has(id)
  const seasonal=value==='season'&&!owned
  const short=owned?0:cost-info.wallet
  const [listening,play]=useState(false)
  useEffect(()=>{
    if(listening){
      pikachuAudio.preview(value==='auto'?'home':value)
      return ()=>pikachuAudio.preview(null)
    }
  },[listening,value])
  return <Panel title={item.name} close={close} styleName="inspection">
    <div className="merch large" data-slot={slot}><Sample item={item} gear={info.equipped} full/></div>
    <p>{notes[slot]}</p>
    {slot==='music' && <button className="ui-action subtle" onClick={()=>play(!listening)}>{listening?'Dừng nghe':'Nghe thử'}</button>}
    {!owned && !seasonal && <p className="price">Giá {number(cost)} 🪙 · Bạn có {number(info.wallet)} 🪙</p>}
    <button className="ui-action" disabled={active||seasonal||short>0} onClick={()=>{
      dispatch({type:'buy',id,at:Date.now()})
      pikachuAudio.playSound('energy')
      close()
    }}>
      {active?'Đang dùng':seasonal?'Dành cho Top 100 mùa':short>0?'Thiếu '+number(short)+' xu':owned?'Trang bị':'Mua và dùng · '+number(cost)+' xu'}
    </button>
  </Panel>
}

export default function Boutique({open}) {
  const {info}=usePlayer()
  const [slot,select]=useState('skin')
  const [item,inspect]=useState(null)
  return <section className="boutique">
    <button className="tailor" onClick={open}>
      <Avatar hero={info.equipped.hero} frame={info.equipped.frame}/><span>Nhân vật và trang phục<small>Thử đồ 3D · Phối theo sở thích</small></span><b>›</b>
    </button>
    <nav className="stock" aria-label="Danh mục cửa hàng">
      {Object.entries(categories).map(([key,name])=>
        <button key={key} aria-pressed={slot===key} onClick={()=>select(key)}>{name}</button>)}
    </nav>
    <div className="shelf" key={slot}>
      {shop.filter(x=>x.slot===slot).map(x=>{
        const active=info.equipped[slot]===x.value
        const label=active?'✓ Đang dùng':info.owned.has(x.id)?'Đã có':x.value==='season'?'Top 100 mùa':number(x.cost)+' 🪙'
        return <button className="product" key={x.id} data-item={x.id} data-active={active} onClick={()=>inspect(x)}>
          <span className="merch" data-slot={slot}><Sample item={x} gear={info.equipped}/></span>
          <strong>{x.name}</strong><small>{label}</small>
        </button>
      })}
    </div>
    {item&&<Inspect item={item} close={()=>inspect(null)}/>}
  </section>
}
