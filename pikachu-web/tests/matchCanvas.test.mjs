import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createTrails, trailGeometry } from '../src/components/matchCanvas.js'

const outside = [{r:1,c:4},{r:0,c:4},{r:0,c:1},{r:1,c:1}]
const pair = {path:outside, types:[0,2], score:20}

test('Canvas measures a padded path in cells, including adjacent and outside moves', () => {
  const {points,length,duration} = trailGeometry(outside,14)
  assert.deepEqual(points.map(p=>[p.x,p.y]),[[3.5,.5],[3.5,-.17],[.5,-.17],[.5,.5]])
  assert.equal(points[0].distance,0)
  assert.ok(Math.abs(length-4.34)<.0001)
  assert.equal(points.at(-1).distance,length)
  assert.ok(duration<=100)
  const simple = trailGeometry([{r:10,c:9},{r:10,c:10}],10)
  assert.equal(simple.length,1)
  assert.ok(simple.duration>0 && simple.duration<duration)
})

test('Unavailable Canvas falls back to CSS', () => {
  assert.equal(createTrails({getContext:()=>null},14,0),null)
  assert.equal(createTrails({getContext:()=>({})},14,0),null)
})

test('A single frame loop serves rapid taps, then releases the layer and handles resize', t => {
  const queue = new Map(), images = [], labels = [], strokes = [], rings = []
  const settings = {motion:'on',matchDetail:'auto'}
  let seq = 0, resize, disconnected = false
  const env = {
    document:{documentElement:{dataset:settings},createElement:()=>({getContext:()=>ctx})},window:{devicePixelRatio:3},
    matchMedia:()=>({matches:false}),
    Image:class {naturalWidth=500; naturalHeight=500},
    ResizeObserver:class {
      constructor(cb){resize=width=>cb([{contentRect:{width}}])}
      observe(){resize(400)}
      disconnect(){disconnected=true}
    },
    requestAnimationFrame:cb=>{queue.set(++seq,cb);return seq},
    cancelAnimationFrame:id=>queue.delete(id),
  }
  for (const [key,value] of Object.entries(env)) {
    const old = Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>old ? Object.defineProperty(globalThis,key,old) : delete globalThis[key])
  }
  const ctx = {
    beginPath(){},arc(x,y,r){rings.push(r)},roundRect(){},fill(){},moveTo(){},lineTo(){},
    stroke(){strokes.push(this.strokeStyle)},setTransform(){},clearRect(){},strokeText(){},
    fillText(label){labels.push(label)},drawImage(img){images.push(img.src)},
  }
  const canvas = {getContext:()=>ctx,addEventListener(){},removeEventListener(){}}
  const painter = createTrails(canvas,14,18)
  const step = ms=>{
    assert.equal(queue.size,1)
    const [id,cb] = queue.entries().next().value
    queue.delete(id)
    cb(ms)
  }
  assert.equal(canvas.width,800)
  for(let i=0;i<8;i++) assert.ok(painter.show({...pair,score:i+1},3,'cyan'))
  step(10)
  assert.equal(images.filter(src=>src==='/shop/ocean.webp').length,8)
  assert.ok(strokes.includes('#008fff'))
  assert.ok(rings[1]>rings[0])
  resize(900)
  assert.equal(canvas.width,1120)
  step(130)
  assert.deepEqual(labels.slice(-4),['+5','+6','+7','+8'])
  step(148)
  assert.equal(labels.length,8)
  step(490)
  assert.equal(queue.size,0)
  settings.motion='off'
  assert.equal(painter.show(pair,2,'gold'),false)
  assert.equal(queue.size,0)
  settings.motion='on'
  painter.show(pair,2,'gold')
  painter.clear()
  assert.equal(queue.size,0)
  painter.show(pair,2,'gold')
  painter.destroy()
  assert.equal(queue.size,0)
  assert.ok(disconnected)
})
