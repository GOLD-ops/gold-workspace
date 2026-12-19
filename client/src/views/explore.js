import * as T from 'three'
import { aspect, landmark, scenery, slope, traveler } from './village'

// Coordinates are percentages of the illustrated map. Weight the footpaths
// below the grass so the traveler takes bends and crosses at the bridge.
const paths=[
  [[8,81],[16,80],[26,80],[36,79],[41,79],[46,77],[50,77],[57,79],[64,80],[77,79],[89,81]],
  [[18,67],[21,71],[19,75],[19,80]],
  [[40,64],[41,66],[37,70],[36,73],[38,79]],
  [[63,64],[60,68],[61,71],[64,74],[62,79]],
  [[83,68],[79,72],[78,75],[79,79]],
]
const costs=new Map()
const key=(x,y)=>100*y+x
for(let v=63;v<=97;v++)for(let u=4;u<=96;u++){
  if(v<67&&(u<27||u>74)||v<69&&u>74)continue
  if(Math.abs(u-49)<(v>82?8:6)&&(v<76||v>80))continue
  if(v>=88&&(u<20||u>80)||v===75&&(u<18||u>84))continue
  costs.set(key(u,v),2.45)
}
for(const path of paths) for(let i=1;i<path.length;i++){
  const [x,y]=path[i-1],[u,v]=path[i]
  for(let j=0;j<=24;j++){
    const k=key(Math.round(x+(u-x)*j/24),Math.round(y+(v-y)*j/24))
    if(costs.has(k))costs.set(k,1)
  }
}
function nearest(x,y){
  let best,dist=Infinity
  for(const k of costs.keys()){
    const d=(k%100-x)**2+(Math.floor(k/100)-y)**2
    if(d<dist){best=k;dist=d}
  }
  return best
}
const ground=k=>landmark(k%100,Math.floor(k/100),true)
function routeTo(from,to){
  const queue=[from],parent=new Map(),score=new Map([[from,0]])
  while(queue.length){
    const k=queue.pop()
    if(k===to)break
    for(const d of [1,-1,100,-100,101,-101,99,-99]){
      const n=k+d
      if(!costs.has(n))continue
      const next=score.get(k)+costs.get(n)*(Math.abs(d)===1||Math.abs(d)===100?1:1.4)
      if((score.get(n)??Infinity)<=next)continue
      parent.set(n,k)
      score.set(n,next)
      queue.push(n)
    }
    queue.sort((a,b)=>score.get(b)-score.get(a))
  }
  const route=[]
  for(let k=to;k!==from&&parent.has(k);k=parent.get(k))route.unshift(k)
  return route.length?route:[to]
}

export function start(canvas,tools,markers,activate,night,peers,initialAvatar){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(40,aspect,.1,100)
  cam.rotation.x=-.32
  const clamp=T.MathUtils.clamp, keys=new Set()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let dirty=true,drag,frame,last=0,route=[],arrival,previousNight
  const art=scenery(scene,()=>dirty=true)
  const {girl,pose,disposeActor}=traveler(scene,()=>dirty=true)
  let avatar=initialAvatar||"girl"
  const motion=new WeakMap()
  let current=key(49,78),target=ground(current)
  girl.position.copy(target)
  const tile=k=>ground(costs.has(k)?k:key(49,78))
  const ring=new T.Mesh(new T.RingGeometry(.3,.395,32),new T.MeshBasicMaterial({color:0xfff396,side:T.DoubleSide}))
  ring.rotation.x=-Math.PI/2
  ring.visible=false
  scene.add(ring)
  let zoom=1,x=0,z=0,anchor=.2
  function camera(){
    dirty=true
    const ratio=canvas.clientWidth/canvas.clientHeight
    cam.zoom=zoom
    // Bound translation by the closest edge of the artwork.
    const crop=Math.min(1,ratio/1.28)
    const offset=anchor*(zoom-1)*canvas.clientHeight
    cam.setViewOffset(canvas.clientWidth/crop,canvas.clientHeight,canvas.clientWidth*(1/crop-1)/2,offset,canvas.clientWidth,canvas.clientHeight)
    cam.aspect=clamp(ratio,1.28,2.12)
    cam.updateProjectionMatrix()
    const h=cam.aspect*crop/zoom
    const limit=17*slope*Math.max(0,aspect-h)
    x=clamp(x,-limit,limit)
    z=clamp(z,-5*(zoom-1)/zoom,4*(zoom-1)/zoom)
    cam.position.set(x,12,24+z)
    cam.updateMatrixWorld()
    canvas.classList.toggle('exploring',zoom>1.04||Math.abs(x)>.3)
  }
  function reset(){
    zoom=Math.max(1,Math.min(2.12,canvas.clientWidth/canvas.clientHeight)/aspect)
    anchor=.2
    x=z=0
    camera()
  }
  const observer=new ResizeObserver(()=>{
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
    reset()
  })
  observer.observe(canvas)
  function walk(u,v,done){
    route=routeTo(current,nearest(u,v))
    target=ground(route.at(-1))
    ring.position.copy(target)
    ring.position.y=.05
    ring.visible=true
    arrival=done
    dirty=true
  }
  const ray=new T.Raycaster()
  function down(e){
    if(!e.isPrimary)return
    canvas.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,startX:x,startZ:z,zoom,moved:false}
  }
  function move(e){
    if(!drag||!e.isPrimary)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved&&Math.hypot(dx,dy)<5)return
    drag.moved=true
    const distance=canvas.clientHeight
    if(drag.zoom<=1.1)anchor=dy>0?-.14:.22
    zoom=Math.max(drag.zoom,1+Math.min(.54,(Math.abs(dy)+Math.abs(dx)*.35)/distance*2.5))
    x=drag.startX-dx*18/distance/zoom
    z=drag.startZ-dy*14/distance/zoom
    camera()
  }
  function up(e){
    if(!drag||!e.isPrimary)return
    const click=!drag.moved
    drag=null
    if(!click)return
    const rect=canvas.getBoundingClientRect()
    ray.setFromCamera({x:(e.clientX-rect.left)/rect.width*2-1,y:1-2*(e.clientY-rect.top)/rect.height},cam)
    if(ray.intersectObject(girl,true).length)return activate('pet')
    const hit=ray.intersectObject(art.surface)[0]
    if(!hit)return
    const u=100*hit.uv.x,v=100*(1-hit.uv.y)
    const place=tools.find(t=>Math.abs(u-t.u)<10.5&&v>=t.v&&v<t.door[1])
    if(place)return activate(place)
    if(v>47)walk(u,v)
  }
  const events=new AbortController()
  const on=(el,type,fn)=>el.addEventListener(type,fn,{signal:events.signal})
  on(canvas,'wheel',e=>{
    e.preventDefault()
    if(zoom<1.1)anchor=clamp(e.offsetY/canvas.clientHeight-.5,-.25,.27)
    zoom=clamp(zoom*Math.exp(-e.deltaY*.001),Math.max(1,cam.aspect/aspect),2.6)
    camera()
  })
  on(canvas,'pointerdown',down)
  on(canvas,'pointermove',move)
  on(canvas,'pointerup',up)
  on(canvas,'pointercancel',()=>drag=null)
  on(window,'blur',()=>keys.clear())
  on(window,'keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD'].includes(e.code)){
      e.preventDefault()
      keys.add(e.code)
    }
  })
  on(window,'keyup',e=>keys.delete(e.code))
  const pressed=(a,b)=>Number(keys.has(a)||keys.has(b))
  function draw(now){
    frame=requestAnimationFrame(draw)
    if(!dirty&&!keys.size&&!route.length&&night.value===previousNight){last=now;return}
    dirty=false
    const dt=Math.min((now-last)/1000,.15)
    last=now
    if(night.value!==previousNight){
      previousNight=night.value
      art.light(night.value)
    }
    if(keys.size){
      if(zoom<1.1)anchor=pressed("KeyW","ArrowUp")?-.14:.22
      zoom=Math.max(zoom,Math.min(1.44,zoom+dt*.94))
      x+=(pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft'))*dt*10
      z+=(pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp'))*dt*6
      camera()
    }
    let steps=dt*11
    const pos=girl.position
    while(route.length&&steps>0){
      const dest=ground(route[0]),d=dest.distanceTo(pos)
      const angle=Math.atan2(dest.x-pos.x,dest.z-pos.z)
      girl.userData.heading=angle
      if(d<=steps){pos.copy(dest);current=route.shift();steps-=d}
      else{pos.lerp(dest,steps/d);steps=0}
    }
    if(!route.length&&ring.visible){
      ring.visible=false
      girl.rotation.y=0
      arrival?.()
      arrival=null
    }
    pose(reduced?700:now,route.length>0,avatar)
    const width=canvas.clientWidth,height=canvas.clientHeight
    const occupied=[]
    for(const {user,el} of peers()){
      if(!el||!user.cells.length)continue
      // Interpolate in world space so the residents stay anchored when panning.
      const cell=user.cells.at(-1)
      let m=motion.get(el)
      if(!m||m.cell!==cell){
        const to=tile(cell)
        const from=m?.position||to
        m={cell,from,to,position:from.clone(),start:now,duration:reduced?0:Math.min(1100,from.distanceTo(to)*1000/11)}
        motion.set(el,m)
      }
      const t=m.duration?Math.min(1,(now-m.start)/m.duration):1
      m.position.lerpVectors(m.from,m.to,t)
      const walking=t<1
      if(walking)dirty=true
      const dx=m.to.x-m.from.x, dz=m.to.z-m.from.z
      const side=Math.abs(dx)>.4*Math.abs(dz)
      const frameIndex=!walking?0:side?1+Math.floor(now/168)%2:dz<0?3:0
      const sprite=el.querySelector('i')
      sprite.style.backgroundPositionX=(frameIndex*100/3)+'%'
      sprite.style.transform='scaleX('+(walking&&side&&dx<0?-1:1)+') translateY('+(walking?-Math.abs(Math.sin(now*.0187))*4:0)+'%)'
      const v=m.position.clone().project(cam)
      const end=[(v.x+1)*width/2,(1-v.y)*height/2]
      const high=m.position.clone()
      high.y=user.avatar==='host'?3.32:2.1
      const size=Math.max(25,end[1]-(1-high.project(cam).y)*height/2)
      const same=m.position.distanceTo(pos)<.7
      let shift=same?size*.82:0
      while(occupied.some(([xx,yy])=>Math.abs(xx-end[0]-shift)<54&&Math.abs(yy-end[1])<25))shift+=60
      occupied.push([end[0]+shift,end[1]])
      el.style.left=end[0]+shift+'px'
      el.style.top=end[1]+'px'
      el.style.setProperty('--size',size+'px')
    }
    for(const [el,at] of markers()){
      if(!el)continue
      const point=landmark(at.u,at.v).project(cam)
      el.hidden=point.y>.86||point.y<-.96||Math.abs(point.x)>(canvas.clientWidth<520?1.24:1.04)
      const margin=at.path?62:22,width=canvas.clientWidth
      if(at.game){
        if(Math.abs(point.x)>1)el.hidden=true
        const near=pos.distanceTo(landmark(at.u,at.v,true))<1.4
        if(near)point.x+=point.x>0?-.14:.14
      }
      el.style.left=clamp((point.x+1)*width/2,margin,width-margin)+'px'
      el.style.top=(1-point.y)*50+'%'
    }
    renderer.render(scene,cam)
  }
  reset()
  frame=requestAnimationFrame(draw)
  return {walk,home:reset,
    refresh(){dirty=true},
    setAvatar(id){if(avatar!==id){avatar=id;dirty=true}},
    track(){return [current]},
    dispose(){
    cancelAnimationFrame(frame)
    observer.disconnect()
    events.abort()
    art.dispose()
    disposeActor()
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    renderer.dispose()
  }}
}
