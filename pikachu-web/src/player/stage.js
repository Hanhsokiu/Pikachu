import {
  Scene, WebGLRenderer, OrthographicCamera, HemisphereLight, DirectionalLight,
  CylinderGeometry, Mesh, MeshStandardMaterial, TorusGeometry,
} from 'three'
import { makeBuddy } from './buddy.js'

export function stage(canvas) {
  const low=document.documentElement.dataset.quality==='low'
  const still=document.documentElement.dataset.motion==='off' || matchMedia('(prefers-reduced-motion: reduce)').matches
  const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,low?1.55:2))
  const scene=new Scene()
  const camera=new OrthographicCamera(-2,2,2,-2,.1,30)
  scene.add(new HemisphereLight(0xfff7ef,0xffdcdc,1.81))
  function light(color,x,y,z,power){
    const sun=new DirectionalLight(color,power)
    sun.position.set(x,y,z)
    scene.add(sun)
  }
  light(0xfff1dc,4,7,5,2.05)
  light(0xa2eeff,-5,1,3,.94)
  light(0xffefaa,-2,4,-4,2.3)
  function stand(geo,color,y){
    const item=new Mesh(geo,new MeshStandardMaterial({color}))
    item.position.y=y
    scene.add(item)
    return item
  }
  stand(new CylinderGeometry(1.26,1.17,.15,60),'#23709e',-.086)
  stand(new CylinderGeometry(1.245,1.25,.06,60),'#7ce7eb',.006)
  stand(new TorusGeometry(1.224,.028,8,60),'#ffd164',.03).rotation.x=Math.PI/2
  stand(new CylinderGeometry(.68,.68,.003,40),'#46b1c0',.039).scale.z=.63
  let model,animation,visible=false,dirty=true,angle=-.12,zoom=1
  let previous=0,acted=-5000,alive=true
  const fingers=new Map()
  let distance,moved
  const gap=()=>{const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
  function resize(){
    const {clientWidth:w,clientHeight:h}=canvas
    if(!w||!h)return
    const half=Math.max(2.15,1.68*h/w)
    camera.left=-half*w/h
    camera.right=-camera.left
    camera.top=half
    camera.bottom=-half
    camera.position.set(0,3.36,10)
    camera.lookAt(0,1.69,0)
    camera.zoom=zoom
    camera.updateProjectionMatrix()
    renderer.setSize(w,h,false)
    redraw()
  }
  function draw(now){
    animation=0
    if(!alive || !visible || document.hidden || !model) return
    if(dirty || now-previous>=1000/(low?24:30)-1) {
      previous=now
      dirty=false
      model.pose(still?0:now/1000,still?2:(now-acted)/1000)
      model.root.rotation.y=angle
      renderer.render(scene,camera)
    }
    if(!still)animation=requestAnimationFrame(draw)
  }
  function redraw(){
    dirty=true
    if(visible && !animation && !document.hidden) animation=requestAnimationFrame(draw)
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
  for(const [name,fn] of Object.entries(actions)) canvas.addEventListener(name,fn)
  const size=new ResizeObserver(resize)
  size.observe(canvas)
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    if(visible)redraw()
  })
  observer.observe(canvas)
  document.addEventListener('visibilitychange',redraw)
  resize()
  return {
    show(look){
      if(model){scene.remove(model.root);model.dispose()}
      model=makeBuddy(look)
      scene.add(model.root)
      redraw()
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
      for(const [name,fn] of Object.entries(actions))canvas.removeEventListener(name,fn)
      if(model){scene.remove(model.root);model.dispose()}
      for(const item of scene.children){
        item.geometry?.dispose()
        item.material?.dispose()
      }
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
