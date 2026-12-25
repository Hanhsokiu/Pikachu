import {
  Group, Mesh, MeshStandardMaterial, SphereGeometry, CylinderGeometry, TorusGeometry,
  TubeGeometry, LatheGeometry, CatmullRomCurve3, Shape, ExtrudeGeometry, Vector2, Vector3,
} from 'three'
import { piece } from './wardrobe.js'

const ivory='#fff5dc', ink='#281b32', gold='#ffb523', pink='#ff8290'
const sides=[-1,1]

// Local pivots let ears, glasses, headwear and the tail follow the same pose on every body.
export function makeBuddy(look) {
  const root=new Group(), resources=new Set(), materials=new Map()
  const cat=look.pet==='cat', bunny=look.pet==='bunny'
  const fur=piece(look,'pet').color, shirt=piece(look,'shirt').color
  const pants=piece(look,'pants').color, shoes=piece(look,'shoes').color
  const hat=piece(look,'hat').color
  const sphere=new SphereGeometry(1,28,18)
  const small=new SphereGeometry(1,14,10)
  function mount(parent,item,x,y,z) {
    item.position.set(x,y,z)
    parent.add(item)
    return item
  }
  function mesh(parent,geo,color,x,y,z) {
    if(!materials.has(color)) materials.set(color,new MeshStandardMaterial({
      color,roughness:color===ink ? .22 : .65,metalness:color===gold ? .22 : 0,
    }))
    resources.add(geo)
    return mount(parent,new Mesh(geo,materials.get(color)),x,y,z)
  }
  function ball(p,color,x,y,z,w,h=w,d=w,angle=0) {
    const m=mesh(p,Math.max(w,h,d)<.19?small:sphere,color,x,y,z)
    m.scale.set(w,h,d)
    m.rotation.z=angle
    return m
  }
  function ring(p,color,x,y,z,r,tube,flat=false) {
    const m=mesh(p,new TorusGeometry(r,tube,9,40),color,x,y,z)
    if(flat)m.rotation.x=Math.PI/2
    return m
  }
  function tube(p,color,r,points) {
    const curve=new CatmullRomCurve3(points.map(a=>new Vector3(...a)))
    return mesh(p,new TubeGeometry(curve,16,r,8,false),color,0,0,0)
  }
  function disc(p,color,y,t,b,h,z=0) {
    return mesh(p,new CylinderGeometry(t,b,h,40),color,0,y,z)
  }
  function badge(p,x,y,z,r,color=gold) {
    const shape=new Shape()
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,l=i%2?r*.51:r
      if(i===0) shape.moveTo(0,r)
      else shape.lineTo(l*Math.sin(a),l*Math.cos(a))
    }
    shape.closePath()
    return mesh(p,new ExtrudeGeometry(shape,{depth:.018,bevelSize:.01,bevelThickness:.01,bevelSegments:2}),color,x,y,z)
  }

  const body=mount(root,new Group(),0,0,0)
  const head=mount(body,new Group(),0,2.16,0)
  const tail=mount(body,new Group(),0,.76,-.32)
  const eyes=[],arms=[]
  if(cat) {
    tube(tail,fur,.105,[[0,0,0],[.5,.02,-.26],[.92,.22,-.28],[1.03,.55,-.2]])
    ball(tail,ivory,1.03,.55,-.2,.109,.17,.11,-.1)
  } else ball(tail,ivory,0,0,-.12,.19)
  if(look.charm==='wings') for(const s of sides) {
    for(let i=0;i<3;i++){
      ball(body,i===1?'#fff5ff':'#86ecff',s*(.78-i*.05),1.24-i*.18,-.33,.17,.52-i*.055,.13,-s*(.85+i*.31))
    }
  }
  // Trouser legs, contrasting soles, toe caps and laces.
  ball(body,pants,0,.71,0,.46,.29,.36)
  for(const s of sides) {
    const x=s*.245
    ball(body,pants,x,.525,0,.214,.285,.245)
    if(look.pants==='stripe') for(const h of [.46,.53])ball(body,'#e3bfff',x,h,0,.221,.034,.252)
    if(look.pants==='sand')ball(body,'#af6428',x,.56,.225,.105,.082,.02)
    ball(root,'#363253',x,.132,.083,.245,.091,.32)
    ball(root,shoes,x,.226,.079,.247,.184,.326)
    ball(root,look.shoes==='cloud'?'#95dedb':ivory,x,.202,.333,.18,.088,.08)
    for(const y of [.299,.345])ball(root,ivory,x,y,y>.31?.282:.326,.101,.016,.016)
  }
  const profile=[[0,.71],[.39,.71],[.49,.75],[.508,.81],[.471,1.16],[.398,1.35],[.29,1.46],[0,1.48]]
  mesh(body,new LatheGeometry(profile.map(a=>new Vector2(...a)),40),shirt,0,0,0).scale.z=.79
  const trim=look.shirt==='star'?gold:ivory
  ring(body,trim,0,.791,0,.492,.022,true).scale.y=.8
  for(const s of sides) {
    const arm=mount(body,new Group(),s*.415,1.29,0)
    arms.push(arm)
    ball(arm,shirt,0,-.163,0,.173,.263,.211)
    ball(arm,trim,0,-.326,0,.16,.053,.182)
    ball(arm,fur,0,-.426,.025,.148,.17,.16)
    ball(arm,ivory,0,-.512,.046,.136,.123,.146)
  }
  if(look.shirt==='mint'){
    ball(body,'#ffdb5e',0,1.09,.382,.155,.155,.035)
    badge(body,0,1.09,.418,.102,ivory)
  }
  if(look.shirt==='star')badge(body,0,1.086,.405,.202)
  if(look.shirt==='sport'){
    for(const x of [-.059,.059])ball(body,ivory,x,1.08,.389,.038,.123,.017)
    ring(body,'#143270',0,.875,0,.498,.03,true).scale.y=.8
  }
  if(look.shirt==='sailor'){
    for(const y of [.91,1.01,1.11])ring(body,ivory,0,y,0,.504-(y-.91)*.102,.023,true).scale.y=.8
    for(const s of sides)ball(body,'#ed3a3f',.084*s,1.26,.385,.056,.152,.045,-s*.65)
  }
  if(look.shirt==='suit'){
    ball(body,ivory,0,1.145,.376,.156,.244,.042)
    for(const s of sides) ball(body,'#e3364a',s*.081,1.278,.432,.102,.066,.048)
    ball(body,gold,0,1.278,.47,.045)
    for(const h of [1.12,1.01,.87])ball(body,gold,0,h,.42,.026)
  }
  if(look.charm==='scarf'){
    ring(body,'#e93445',0,1.374,0,.41,.118,true)
    ball(body,'#e93445',-.224,1.16,.42,.11,.245,.07,-.31)
    ball(body,gold,-.284,1.025,.483,.099,.023,.018,-.31)
  }

  // Face and ears
  ball(head,fur,0,0,0,.946,.807,.788)
  ball(head,fur,0,-.165,0,.97,.624,.763)
  for (const s of sides) {
    if(cat) {
      const ear=mount(head,new Group(),s*.61,.566,0)
      ear.rotation.z=-s*.33
      const shape=new Shape()
      shape.moveTo(-.25,-.12)
      shape.quadraticCurveTo(-.105,.465,0,.465)
      shape.quadraticCurveTo(.105,.465,.25,-.12)
      shape.lineTo(-.25,-.12)
      const form=new ExtrudeGeometry(shape,{depth:.14,bevelSize:.055,bevelThickness:.085,bevelSegments:5,curveSegments:12})
      mesh(ear,form,fur,0,0,-.08)
      mesh(ear,form,'#ff918a',0,.044,.12).scale.set(.64,.653,.34)
      for(let i=0;i<2;i++)ball(head,'#cc652a',s*.844,-.067-i*.121,.328,.096,.037,.067,s*.23)
    } else {
      const y=bunny ? .833 : .59, x=bunny ? .536 : .688
      ball(head,fur,s*x,y,-.082,bunny ? .221 : .338,bunny ? .61 : .33,.183,-s*.205)
      ball(head,bunny?pink:'#69352a',s*x,y+.036,.017,bunny ? .126 : .216,bunny ? .49 : .22,.109,-s*.205)
    }
    const eye=mount(head,new Group(),s*.367,-.035,.716)
    eyes.push(eye)
    eye.rotation.y=s*.315
    ball(eye,ink,0,0,0,.133,.168,.073)
    ball(eye,'#824032',0,-.077,.052,.078,.054,.019)
    ball(eye,'#ffffff',-.033,.061,.073,.046)
    ball(eye,'#ffffff',.052,-.04,.067,.019)
    ball(head,pink,s*.571,-.209,.586,.121,.058,.034).rotation.y=s*.58
    ball(head,ivory,s*.113,-.235,.739,.185,.149,.078)
    tube(head,'#4e2430',.014,[[0,-.223,.824],[s*.071,-.282,.825],[s*.135,-.235,.821]])
  }
  if(cat)for(let i=-1;i<=1;i++)ball(head,'#df7732',i*.127,.534,.586-Math.abs(i)*.013,.034,.127,.024,i*.11).rotation.x=-.68
  ball(head,bunny?'#ed6f85':ink,0,-.18,.824,.074,.047,.036)
  if(look.charm==='glasses'){
    for(const s of sides){
      ring(head,'#34364f',s*.368,-.039,.841,.231,.028)
      tube(head,'#34364f',.023,[[s*.602,0,.84],[s*.841,.051,.47],[s*.94,.048,0]])
    }
    tube(head,'#34364f',.028,[[-.139,-.017,.84],[0,.024,.848],[.139,-.017,.84]])
  }

  const top=mount(head,new Group(),0,.70,.078)
  if (look.hat==='cap'){
    ball(top,hat,0,.027,.09,.513,.296,.503)
    ball(top,'#1361ce',0,-.049,.487,.548,.053,.399)
    ball(top,ivory,0,.325,.071,.054)
    badge(top,0,.125,.56,.095)
  }
  if (look.hat==='sprout'){
    tube(top,'#197f35',.036,[[0,.022,0],[.05,.247,.03],[.025,.37,.03]])
    ball(top,hat,-.131,.41,.03,.23,.108,.095,-.407)
    ball(top,'#91de36',.202,.461,.03,.208,.104,.093,.508)
  }
  if (look.hat==='beanie'){
    ball(top,hat,0,.105,.071,.485,.382,.484)
    ring(top,'#b92554',0,.024,.089,.437,.091,true)
    ball(top,ivory,0,.488,.091,.134)
    ball(top,ivory,0,.04,.606,.093,.062,.028)
  }
  if (look.hat==='magic'){
    disc(top,hat,.034,.527,.527,.083)
    disc(top,hat,.279,.385,.326,.473)
    disc(top,'#ce334f',.149,.351,.342,.118)
    badge(top,0,.151,.351,.081)
  }
  if (look.hat==='crown'){
    disc(top,gold,.149,.391,.33,.24)
    ring(top,'#ffdc70',0,.049,0,.341,.035,true)
    for(let i=0;i<7;i++){
      const a=2*Math.PI*i/7
      const x=.343*Math.sin(a),z=.343*Math.cos(a)
      mesh(top,new CylinderGeometry(.017,.148,.26,10),gold,x,.305,z)
      ball(top,'#ffe389',x,.435,z,.046)
    }
    ball(top,'#dc205d',0,.164,.39,.067,.084,.039)
  }

  function pose(time,action) {
    const t=time, wave=action<1.25?Math.sin(Math.PI*action/1.25):0
    const blink=t%4.1
    const blinkSize=Math.max(.06,Math.min(1,Math.abs(blink-2.2)*12))
    for(const eye of eyes)eye.scale.y=blinkSize
    head.rotation.z=.025*Math.sin(t*1.66)-wave*.15
    head.rotation.y=.062*Math.sin(t*.95)
    body.position.y=.014*Math.sin(3*t)+wave*.035
    arms[0].rotation.z=-.375-.05*Math.sin(t*2)
    arms[1].rotation.z=.375+.05*Math.sin(t*2)+wave*(1.90+.3*Math.sin(action*17))
    arms[1].rotation.x=-.22-wave*.45
    tail.rotation.y=.25*Math.sin(3*t)
  }
  pose(0,2)
  return {root,pose,dispose(){
    for(const geometry of resources) geometry.dispose()
    for(const material of materials.values()) material.dispose()
  }}
}
