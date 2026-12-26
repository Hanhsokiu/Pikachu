import {
  Scene, WebGLRenderer, OrthographicCamera, HemisphereLight, DirectionalLight,
  CylinderGeometry, Mesh, MeshStandardMaterial, TorusGeometry, Group,
} from 'three'
import { makeBuddy, resultSeconds } from './buddy.js'

export function stage(canvas, {layout='closet',onFrame,onError}={}) {
  const interactive=layout==='closet'
  const podium=layout==='podium'
  const low=document.documentElement.dataset.quality==='low'
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const mobile=matchMedia('(pointer:coarse)').matches
  const limited=navigator.hardwareConcurrency<=4 || navigator.deviceMemory<=4 || navigator.connection?.saveData
  const restFPS=limited?0:mobile||low?15:24
  const actionFPS=interactive?(low?24:30):low||mobile?30:60
  const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,low?1.55:2))
  const scene=new Scene()
  const camera=new OrthographicCamera(-2,2,2,-2,.1,30)
  scene.add(new HemisphereLight(0xfff8ef,0xe3cce0,1.94))
  function light(color,x,y,z,power){
    const sun=new DirectionalLight(color,power)
    sun.position.set(x,y,z)
    scene.add(sun)
  }
  light(0xfff0dd,-4,6,6,2.16)
  light(0xc8e1ff,5,2,3,.86)
  light(0xffe3b2,3,4,-5,1.76)
  function stand(geo,color,y){
    const item=new Mesh(geo,new MeshStandardMaterial({color}))
    item.position.y=y
    scene.add(item)
    return item
  }
  if(interactive){
    stand(new CylinderGeometry(1.26,1.17,.15,60),'#23709e',-.086)
    stand(new CylinderGeometry(1.245,1.25,.06,60),'#7ce7eb',.006)
    stand(new TorusGeometry(1.224,.028,8,60),'#ffd164',.03).rotation.x=Math.PI/2
    stand(new CylinderGeometry(.68,.68,.003,40),'#46b1c0',.039).scale.z=.63
  }
  let actors=[],animation,visible=false,dirty=true,angle=-.12,zoom=1,started
  let previous=0,acted=-5000,alive=true,restingAt,frames=0
  const fingers=new Map()
  let distance,moved
  const gap=()=>{const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
  function resize(){
    const {clientWidth:w,clientHeight:h}=canvas
    if(!w||!h)return
    const half=Math.max(interactive?2.15:2.24,1.68*h/w*Math.max(1,actors.length))
    camera.left=-half*w/h
    camera.right=-camera.left
    camera.top=half
    camera.bottom=-half
    camera.position.set(0,3.36,10)
    camera.lookAt(0,interactive?1.69:1.94,0)
    actors.forEach(({pivot},i)=>{
      pivot.position.x=camera.right*((2*i+1)/actors.length-1)
      if(podium && i!==1){
        pivot.scale.setScalar(.84)
        pivot.position.y=-.08
      }
    })
    camera.zoom=zoom
    camera.updateProjectionMatrix()
    renderer.setSize(w,h,false)
    redraw()
  }
  function draw(now){
    animation=0
    if(!alive || !visible || document.hidden || !actors.length) return
    // Begin on the first painted pose. Shader compilation can otherwise
    // consume the entire anticipation on older phones.
    const still=podium || document.documentElement.dataset.motion==='off' || reduced.matches
    const elapsed=Math.max(0,now-(started??now))/1000
    // Always paint the neutral pose, even when a slow frame skips the hand-off.
    const settle=!interactive && restingAt===undefined && (still||elapsed>=resultSeconds)
    if(settle)restingAt=now
    const resting=restingAt!==undefined
    const stop=still || (resting && (!restFPS || frames<22))
    const fps=resting?restFPS:actionFPS
    if(settle || dirty || (fps && now-previous>=1000/fps-1)) {
      previous=now
      dirty=false
      try {
        actors.forEach(({model,pivot},i)=>{
          if(!model)return
          if(interactive)model.pose(still?0:now/1000,still?2:(now-acted)/1000)
          else model.pose(resting?resultSeconds+(stop?0:(now-restingAt)/1000):elapsed)
          pivot.rotation.y=interactive?angle:actors.length===1?-.1:(actors.length-1-2*i)*.17
        })
        renderer.render(scene,camera)
        if(!resting)frames++
        started??=performance.now()
        onFrame?.()
      } catch(error){
        if(!onError)throw error
        onError()
        return
      }
    }
    if(!stop)animation=requestAnimationFrame(draw)
  }
  function redraw(){
    dirty=true
    if(!alive || !visible || document.hidden){
      cancelAnimationFrame(animation)
      animation=0
    }else if(!animation)animation=requestAnimationFrame(draw)
  }
  function adjust(value){
    zoom=Math.min(1.55,Math.max(.86,value))
    camera.zoom=zoom
    camera.updateProjectionMatrix()
    redraw()
  }
  function start(e){
    if(e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    moved=fingers.size>1
    if(moved)distance=gap()
  }
  function move(e){
    const last=fingers.get(e.pointerId)
    if(!last)return
    const delta=e.clientX-last.x
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(fingers.size===2){
      const d=gap()
      if(distance>4)adjust(zoom*d/distance)
      distance=d
    } else {
      if(Math.abs(delta)>1)moved=true
      angle+=delta*.021
      redraw()
    }
  }
  function release(e){
    if(!fingers.delete(e.pointerId))return
    if(!moved && e.type==='pointerup') {acted=performance.now();redraw()}
  }
  const actions={pointerdown:start,pointermove:move,pointerup:release,pointercancel:release,lostpointercapture:release}
  if(interactive)for(const [name,fn] of Object.entries(actions)) canvas.addEventListener(name,fn)
  function clear(){
    for(const {pivot,model} of actors){
      scene.remove(pivot)
      model?.dispose()
    }
    actors=[]
  }
  const size=new ResizeObserver(resize)
  size.observe(canvas)
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    redraw()
  })
  observer.observe(canvas)
  document.addEventListener('visibilitychange',redraw)
  reduced.addEventListener('change',redraw)
  resize()
  return {
    show(value){
      clear()
      started=undefined
      restingAt=undefined
      frames=0
      for(const {look,pose} of interactive?[{look:value}]:value){
        const model=look?makeBuddy(look,pose):null
        const pivot=new Group()
        if(model)pivot.add(model.root)
        actors.push({model,pivot})
        scene.add(pivot)
      }
      resize()
    },
    control(key){
      if(key==='zoom')adjust(zoom>1?1:1.35)
      if(key==='left')angle-=Math.PI/4
      if(key==='right')angle+=Math.PI/4
      if(key==='reset'){angle=-.12;adjust(1);acted=performance.now()}
      redraw()
    },
    destroy(){
      alive=false
      cancelAnimationFrame(animation)
      size.disconnect()
      observer.disconnect()
      document.removeEventListener('visibilitychange',redraw)
      reduced.removeEventListener('change',redraw)
      for(const [name,fn] of Object.entries(actions))canvas.removeEventListener(name,fn)
      clear()
      for(const item of scene.children){
        item.geometry?.dispose()
        item.material?.dispose()
      }
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
