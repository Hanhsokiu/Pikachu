import {
  Group, Mesh, MeshStandardMaterial, SphereGeometry, CylinderGeometry, TorusGeometry,
  TubeGeometry, LatheGeometry, CatmullRomCurve3, Shape, ExtrudeGeometry, Vector2, Vector3,
  DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping,
} from 'three'
import { piece } from './wardrobe.js'

const ivory='#fff5dc', ink='#281b32', gold='#ffb523', pink='#ff8290'
const sides=[-1,1]
export const resultSeconds=1.6
function smooth(from,to,t){
  const x=Math.min(1,Math.max(0,(t-from)/(to-from)))
  return x*x*(3-2*x)
}

// Directional fibres for the coat, crosswise stitches for fabric. Bake once
// on the CPU. Mipmaps keep the texture from shimmering on small silhouettes.
const swatches=new Map()
function textile(kind){
  const size=128
  if(!swatches.has(kind)){
    const pixels=new Uint8Array(size*size*4)
    let seed=275
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const fuzz=seed>>>24
      const stitch=(x+(y>>1))%4===0 || y%4===0
      const shade=kind==='coat'?170+fuzz/3: (stitch?175:224)+fuzz/9
      pixels.set([shade,shade,shade,255],4*(y*size+x))
    }
    swatches.set(kind,pixels)
  }
  const map=new DataTexture(swatches.get(kind),size,size)
  map.wrapS=map.wrapT=RepeatWrapping
  map.repeat.set(kind==='coat'?2:1,kind==='coat' ? .65 : 1)
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

// Local pivots let ears, glasses, headwear and the tail follow the same pose on every body.
export function makeBuddy(look,gesture='idle') {
  const root=new Group(), resources=new Set(), materials=new Map()
  const cat=look.pet==='cat', bunny=look.pet==='bunny', panda=look.pet==='panda', fox=look.pet==='fox'
  const fur=piece(look,'pet').color, shirt=piece(look,'shirt').color
  const pants=piece(look,'pants').color, shoes=piece(look,'shoes').color
  const hat=piece(look,'hat').color
  const coat=textile('coat'),fabric=textile('fabric')
  const prize=gesture==='trophy'||gesture==='finale'
  const spin=gesture==='spin'||gesture==='finale'
  const cheer=spin||prize||gesture==='jump'
  const retry=gesture==='encourage'
  const sphere=new SphereGeometry(1,28,18)
  const small=new SphereGeometry(1,14,10)
  function mount(parent,item,x,y,z) {
    item.position.set(x,y,z)
    parent.add(item)
    return item
  }
  function mesh(parent,geo,color,x,y,z) {
    if(!materials.has(color)){
      const metal=color===gold||color==='#ffe18a'||color==='#ffdc70'
      const plush=color===fur||color===ivory||color===pink||color==='#443848'
      const cloth=color===pants||color===shirt||(color===hat && look.hat!=='crown')
      materials.set(color,new MeshStandardMaterial({
        color,roughness:metal ? .34 : color===ink ? .36 : .96,metalness:metal ? .34 : 0,
        map:plush?coat:cloth?fabric:null,
      }))
    }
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
  const eyes=[],arms=[],ears=[],lids=[],brows=[]
  const restMouth=mount(head,new Group(),0,0,0)
  if(fox){
    ball(tail,fur,.69,.22,-.38,.32,.67,.29,-.86)
    ball(tail,ivory,1.08,.57,-.38,.23,.39,.22,-.86)
  } else if(cat) {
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
    if(look.pants==='cargo'){
      ball(body,'#47552f',s*.39,.55,.14,.1,.105,.055)
      ball(body,'#a0b961',s*.39,.609,.167,.112,.047,.06)
    }
    if(look.pants==='guard'){
      ball(body,'#86a3bf',x,.52,.2,.18,.18,.065)
      badge(body,x,.53,.263,.073)
    }
    ball(root,'#363253',x,.132,.083,.245,.091,.32)
    ball(root,shoes,x,.226,.079,.247,.184,.326)
    ball(root,look.shoes==='cloud'?'#95dedb':ivory,x,.202,.333,.18,.088,.08)
    for(const y of [.299,.345])ball(root,ivory,x,y,y>.31?.282:.326,.101,.016,.016)
    if(look.shoes==='boots'){
      ball(root,shoes,x,.32,.017,.226,.137,.255)
      ball(root,'#512918',x,.394,.017,.24,.058,.266)
      ball(root,gold,x,.381,.273,.069,.043,.025)
    }
    if(look.shoes==='ballet'){
      for(const d of sides)ball(root,'#e33577',x+d*.076,.31,.34,.092,.046,.045,d*.34)
      ball(root,ivory,x,.305,.371,.038)
    }
    if(look.shoes==='jet'){
      for(let i=0;i<2;i++)ball(root,i?'#25bde3':'#9ffaff',s*.463,.246+i*.07,-.044,.047,.044,.166).rotation.x=.43
      ball(root,'#56efff',x,.136,.357,.178,.024,.056)
    }
  }
  if(look.pants==='skirt'){
    disc(body,'#d22b6c',.42,.615,.19,.59).scale.z=.76
    disc(body,pants,.43,.59,.158,.68).scale.z=.78
    ring(body,ivory,0,.608,0,.583,.022,true).scale.y=.78
    for(let i=-2;i<=2;i++)ball(body,ivory,.184*i,.679,.415-.024*i*i,.027)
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
    ball(arm,panda?ink:fur,0,-.426,.025,.148,.17,.16)
    ball(arm,panda?ink:ivory,0,-.512,.046,.136,.123,.146)
    if(look.shirt==='armor'){
      ball(arm,gold,0,-.07,0,.226,.18,.252)
      ball(arm,'#a0c4ea',0,-.047,.015,.22,.176,.247)
    }
  }
  if(look.shirt==='mint'){
    ball(body,'#ffdb5e',0,1.09,.382,.155,.155,.035)
    badge(body,0,1.09,.418,.102,ivory)
  }
  if(look.shirt==='star')badge(body,0,1.086,.405,.202)
  if(look.shirt==='apron'){
    ball(body,ivory,0,1.016,.335,.319,.28,.082)
    for(const s of sides)ball(body,ivory,s*.18,1.264,.338,.045,.184,.035,-s*.29)
    ball(body,'#93d9be',0,.984,.407,.18,.101,.027)
    ball(body,'#f73836',0,1.158,.428,.054)
  }
  if(look.shirt==='armor'){
    ball(body,'#99bde3',0,1.086,.303,.388,.282,.146)
    for(const s of sides)ball(body,gold,s*.137,1.155,.445,.037,.19,.021,-s*.94)
    ball(body,'#e63141',0,1.062,.458,.075,.096,.039)
  }
  if(look.shirt==='mage'){
    disc(body,shirt,.288,.608,.84,.95,-.213).scale.z=.54
    for(const s of sides)tube(body,gold,.023,[[s*.28,1.342,.24],[s*.074,1.16,.389],[s*.12,.812,.396]])
    badge(body,0,1.201,.412,.102)
    for(const x of [-.28,.28])badge(body,x,.96,.35,.065,ivory)
  }
  if(look.shirt==='aloha'){
    for(const [x,y,z] of [[-.19,1.16,.359],[.17,1.036,.375],[-.09,.904,.4]]){
      for(let i=0;i<5;i++)ball(body,ivory,x+.063*Math.sin(i*1.257),y+.063*Math.cos(i*1.257),z,.046)
      ball(body,gold,x,y,z+.03,.042)
    }
  }
  if(look.charm==='bag'){
    tube(body,'#6b3020',.037,[[-.32,1.39,.32],[0,1.137,.49],[.36,.868,.418]])
    ball(body,'#bd6121',.328,.86,.437,.219,.171,.085)
    ball(body,'#f0a145',.328,.931,.486,.218,.093,.064)
    ball(body,gold,.328,.884,.554,.04)
  }
  if(look.charm==='rocket')for(const s of sides){
    const tank=mount(body,new Group(),s*.61,1.11,-.41)
    tank.rotation.z=-s*.36
    disc(tank,'#82afff',0,.156,.156,.68)
    disc(tank,'#e72c43',.42,.028,.168,.26)
    disc(tank,'#243655',-.376,.112,.154,.12)
    ball(tank,'#ff9921',0,-.53,0,.112,.204,.112)
    ball(tank,'#fff976',0,-.524,.063,.067,.137,.067)
    ring(tank,ivory,0,.181,0,.158,.028,true)
  }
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
    const ear=mount(head,new Group(),s*(bunny ? .536 : cat||fox ? .61 : .688),.566,0)
    ears.push(ear)
    if(cat||fox) {
      ear.rotation.z=-s*.33
      const shape=new Shape()
      shape.moveTo(-.25,-.12)
      shape.quadraticCurveTo(-.105,.465,0,.465)
      shape.quadraticCurveTo(.105,.465,.25,-.12)
      shape.lineTo(-.25,-.12)
      const form=new ExtrudeGeometry(shape,{depth:.14,bevelSize:.055,bevelThickness:.085,bevelSegments:5,curveSegments:12})
      mesh(ear,form,fur,0,0,-.08)
      mesh(ear,form,'#ff918a',0,.044,.12).scale.set(.64,.653,.34)
      if(fox)ball(head,ivory,s*.5,-.274,.516,.426,.211,.18,s*.22)
      else for(let i=0;i<2;i++)ball(head,'#cc652a',s*.844,-.067-i*.121,.328,.096,.037,.067,s*.23)
    } else {
      const y=bunny ? .267 : .024
      ball(ear,panda?'#332841':fur,0,y,-.082,bunny ? .221 : .338,bunny ? .61 : .33,.183,-s*.205)
      ball(ear,bunny?pink:'#69352a',0,y+.036,.017,bunny ? .126 : .216,bunny ? .49 : .22,.109,-s*.205)
    }
    if(panda)ball(head,'#443848',s*.38,-.045,.666,.244,.294,.104,s*.45).rotation.y=s*.4
    const eye=mount(head,new Group(),s*.367,-.035,panda ? .767 : .716)
    eyes.push(eye)
    eye.rotation.y=s*.315
    ball(eye,ink,0,0,0,.133,.168,.073)
    ball(eye,'#824032',0,-.077,.052,.078,.054,.019)
    ball(eye,'#ffffff',-.033,.061,.073,.046)
    ball(eye,'#ffffff',.052,-.04,.067,.019)
    if(cheer||retry){
      const lid=tube(head,ink,.026,[[-.116,0,0],[0,retry?-.046:.078,.012],[.116,0,0]])
      lid.position.copy(eye.position)
      lid.position.z+=.04
      lid.rotation.y=eye.rotation.y
      lids.push(lid)
      if(retry){
        const brow=tube(head,'#6a392c',.023,[[0,0,0],[s*.075,-.044,0],[s*.13,-.055,-.01]])
        brow.position.set(s*.25,.205,.735)
        brow.rotation.y=s*.34
        brows.push(brow)
      }
    }
    ball(head,pink,s*.571,-.209,.586,.121,.058,.034).rotation.y=s*.58
    ball(head,ivory,s*.113,-.235,.739,.185,.149,.078)
    tube(restMouth,'#4e2430',.014,[[0,-.223,.824],[s*.071,-.282,.825],[s*.135,-.235,.821]])
  }
  const smile=mount(head,new Group(),0,-.322,.822)
  if(cheer){
    ball(smile,'#602437',0,0,0,.132,.122,.031)
    ball(smile,'#ff8992',0,-.057,.023,.083,.047,.012)
  }
  if(retry)tube(smile,'#512c37',.018,[[-.095,-.018,0],[0,.021,.009],[.095,-.018,0]])
  if(cat)for(let i=-1;i<=1;i++)ball(head,'#df7732',i*.127,.534,.586-Math.abs(i)*.013,.034,.127,.024,i*.11).rotation.x=-.68
  ball(head,bunny?'#ed6f85':ink,0,-.18,.824,.074,.047,.036)
  if(look.charm==='bow'){
    for(const s of sides)ball(head,'#dd1960',-.62+s*.128,.533,.44,.164,.13,.086,s*.39)
    ball(head,'#ff93bd',-.62,.533,.515,.098)
  }
  if(look.charm==='monocle'){
    ring(head,gold,.37,-.038,.873,.247,.032)
    tube(head,gold,.016,[[.59,-.142,.874],[.712,-.436,.7],[.664,-.573,.409]])
    ball(head,gold,.664,-.577,.411,.043)
  }
  if(look.charm==='glasses'){
    for(const s of sides){
      ring(head,'#34364f',s*.368,-.039,.841,.231,.028)
      tube(head,'#34364f',.023,[[s*.602,0,.84],[s*.841,.051,.47],[s*.94,.048,0]])
    }
    tube(head,'#34364f',.028,[[-.139,-.017,.84],[0,.024,.848],[.139,-.017,.84]])
  }

  const top=mount(head,new Group(),0,.70,.078)
  if(look.hat==='chef'){
    disc(top,hat,.144,.41,.374,.272)
    ring(top,'#cf4332',0,.059,0,.381,.032,true)
    for(const x of [-.275,0,.275])ball(top,hat,x,.369-Math.abs(x)*.23,0,.263,.24,.39)
  }
  if(look.hat==='mushroom'){
    ball(top,ivory,0,.086,0,.586,.15,.56)
    ball(top,hat,0,.219,0,.608,.294,.588)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      ball(top,ivory,.506*Math.sin(a),.326,.494*Math.cos(a),.098,.07,.096)
    }
    ball(top,ivory,0,.493,0,.16,.039,.151)
  }
  if(look.hat==='witch'){
    disc(top,hat,.059,.639,.631,.072)
    disc(top,hat,.352,.022,.394,.582)
    disc(top,'#e36220',.182,.276,.349,.107)
    badge(top,0,.203,.345,.101)
    ball(top,gold,0,.652,0,.061)
  }
  if(look.hat==='bloom'){
    ring(top,'#379354',0,.042,0,.448,.041,true)
    for(let i=0;i<5;i++){
      const x=(i-2)*.226,z=.48-.074*(i-2)**2
      for(let j=0;j<5;j++)ball(top,i%2?ivory:hat,x+.077*Math.sin(j*1.257),.095+.077*Math.cos(j*1.257),z,.065)
      ball(top,gold,x,.094,z+.06,.057)
    }
  }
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

  let cup,glints
  if(prize){
    // Keep the cup next to the paw and clear of tall hats.
    cup=mount(body,new Group(),1.02,1.68,.24)
    disc(cup,'#62334f',-.17,.17,.21,.095)
    disc(cup,gold,-.04,.052,.09,.2)
    disc(cup,gold,.15,.25,.084,.29)
    ring(cup,'#ffe18a',0,.30,0,.25,.024,true)
    for(const side of sides)ring(cup,gold,side*.223,.192,0,.085,.022)
    badge(cup,0,.18,.214,.084,'#fff6bc')
    glints=mount(body,new Group(),0,0,.32)
    for(let i=0;i<5;i++)badge(glints,0,0,0,.065,i%2?gold:'#fff197')
  }
  const baseEar=cat||fox ? .33 : 0
  function expression(amount){
    if(!cheer&&!retry)return
    restMouth.visible=amount<1
    restMouth.scale.x=1-amount
    smile.visible=amount>0
    smile.scale.set(amount,amount,1)
    for(const brow of brows){
      brow.visible=amount>0
      brow.scale.setScalar(amount)
    }
  }
  // The wardrobe, static podium and completed result all share one rest pose.
  // Use absolute time so a skipped frame can never strand a hand or eyelid.
  const blinkPeriod=3.2+Math.random()*1.6
  function idle(t,action){
    const wave=action>=0&&action<1.25?Math.sin(Math.PI*action/1.25):0
    const breath=Math.sin(t*2.35),sway=Math.sin(t*1.66)
    const blinkSize=.06+.94*smooth(0,.105,Math.abs(t%blinkPeriod-(blinkPeriod-.2)))
    root.position.y=0
    root.rotation.y=0
    body.scale.set(1,1,1)
    body.position.y=.014*breath+wave*.035
    head.rotation.set(0,.045*Math.sin(t*.95),.025*sway-wave*.15)
    for(let i=0;i<2;i++){
      eyes[i].visible=true
      eyes[i].scale.y=blinkSize
      if(lids[i])lids[i].visible=false
      ears[i].rotation.z=-sides[i]*(baseEar+.025*breath+.04*wave)
    }
    arms[0].rotation.z=-.375-.03*breath
    arms[1].rotation.z=.375+.03*breath+wave*(1.90+.3*Math.sin(action*17))
    arms[1].rotation.x=-.22-wave*.45
    tail.rotation.y=.2*Math.sin(2.6*t)
    expression(0)
    if(cup)cup.visible=glints.visible=false
  }
  function perform(time) {
    const progress=Math.min(1,Math.max(0,time/1.28))
    const ramp=(a,b)=>smooth(a,b,progress)
    const relax=1-smooth(.99,1.52,time)
    const lift=ramp(cheer ? .13 : .04,.43)*relax
    const headLift=ramp(.08,.44)*(1-smooth(1.07,resultSeconds,time))
    const jump=cheer?Math.max(0,1-((progress-.455)/.255)**2):0
    const turn=ramp(.16,.76)
    const gather=cheer?ramp(0,.12)-ramp(.12,.22):0
    const landing=cheer?ramp(.67,.75)-ramp(.75,.91):0
    const nod=retry?ramp(0,.31)-ramp(.47,.85):0
    const rebound=retry?ramp(.72,.88)-ramp(.88,1):0
    const waving=gesture==='wave'
    const settle=.12*gather+.093*landing+.045*nod
    const sway=Math.sin(time*8)*Math.sin(progress*Math.PI)
    root.position.y=.34*jump
    // Finish the spin forwards. Interpolating 2π back to 0 would unwind it.
    root.rotation.y=spin?Math.PI*2*(turn===1?0:turn)-.22*gather+.12*landing:.14*sway
    body.position.y=0
    body.scale.y=1-settle+.024*jump
    body.scale.x=1+settle*.45
    head.rotation.x=retry ? .47*nod+.075*headLift-.16*rebound : .17*gather-.14*jump+.15*landing
    head.rotation.z=retry?-.115*headLift:.11*headLift+.09*sway
    head.rotation.y=retry?-.16*nod:.07*sway
    const face=smooth(.04,.26,time)*(1-smooth(1.04,1.46,time))
    expression(face)
    if(cheer)smile.scale.y*=.55+.45*lift+.16*jump
    const close=cheer?Math.max(smooth(.32,.62,jump),smooth(.52,.8,landing)):smooth(.55,.94,nod)
    const shut=close>.84
    for(let i=0;i<2;i++){
      const s=sides[i]
      ears[i].rotation.z=-s*(baseEar+.43*nod+.19*landing-.12*jump+.05*sway)
      eyes[i].visible=!shut
      eyes[i].scale.y=1-.94*close
      if(lids[i])lids[i].visible=shut
    }
    arms[0].rotation.z=-.375-(cheer ? 1.49*lift+.43*jump-.29*landing : retry ? .23*lift : 0)
    arms[1].rotation.z=.375+lift*(prize?1.72+.12*jump:cheer?1.63+.31*jump:waving?1.64+.4*sway:0)
    if(retry)arms[1].rotation.z-=.93*ramp(.42,.82)*relax
    arms[1].rotation.x=-.22-(retry?1.26*ramp(.45,.86)*relax:0)
    if(prize){
      cup.position.x=.415+.63*Math.sin(arms[1].rotation.z)
      cup.position.y=1.29-.59*Math.cos(arms[1].rotation.z)+.09
      const dissolve=smooth(1.12,1.36,time)
      const size=ramp(.13,.43)*(1-dissolve)
      cup.visible=size>0
      cup.scale.setScalar(size)
      const burst=smooth(1.14,1.57,time)
      glints.visible=burst>0&&burst<1
      if(glints.visible){
        glints.position.set(1.02,1.34+.42*burst,.32)
        glints.children.forEach((star,i)=>{
          const angle=i*Math.PI*2/5
          star.position.set(.36*burst*Math.cos(angle),.38*burst*Math.sin(angle),0)
          star.rotation.z=burst*3+angle
          star.scale.setScalar(Math.sin(Math.PI*burst))
        })
      }
    }
    tail.rotation.y=.35*sway
  }
  function pose(time,action=2) {
    if(gesture==='idle')return idle(time,action)
    if(time>=resultSeconds)return idle(time-resultSeconds,2)
    perform(time)
  }
  pose(0,2)
  return {root,pose,dispose(){
    coat.dispose()
    fabric.dispose()
    for(const geometry of resources) geometry.dispose()
    for(const material of materials.values()) material.dispose()
  }}
}
