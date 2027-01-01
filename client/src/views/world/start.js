import * as T from 'three'
import { traveler, walkFrame } from '../village.js'
import { drawHost } from '../hostWalk.js'
import { district, areas, games, height, waypoints } from './layout.js'
import { createRoutes } from './routes.js'
import { trunks } from './grove.js'
import { populate } from './village3d.js'
import { followCamera, frameTown, maxZoom } from './camera.js'
import { createGuide } from './guide.js'

const clamp=T.MathUtils.clamp
const walking=new Set(['KeyA','KeyD','KeyS','KeyW','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'])
const runSpeed=6.4
const damp=(a,b,rate,dt)=>T.MathUtils.damp(a,b,rate,dt)

export function start(canvas,places,markers,activate,night,peers,initialAvatar,{area,note,locator,shops=[],near}){
  const lite=matchMedia('(pointer:coarse)').matches||navigator.deviceMemory<=4
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const gl=canvas.getContext('webgl2',{antialias:!lite,alpha:false})
  if(!gl)throw Error('WebGL2 unavailable')
  const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:!lite})
  renderer.setPixelRatio(Math.min(devicePixelRatio,lite?1.18:1.5))
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(44,1,.22,420)
  const village=populate(scene,lite,shops),nav=createRoutes(trunks)
  const placeCamera=followCamera(village.sight)
  const actor=traveler(scene,()=>{dirty=true}),pos=actor.girl.position
  actor.girl.scale.setScalar(.96)
  pos.set(0,height(0,0),0)
  const destination=new T.Mesh(new T.RingGeometry(.34,.42,34),new T.MeshBasicMaterial({color:0xfff0a5,side:T.DoubleSide,transparent:true,opacity:.9}))
  destination.rotation.x=-Math.PI/2
  destination.visible=false
  scene.add(destination)
  const keys=new Set(),touches=new Map(),peerPositions=new WeakMap()
  const followPoint=new T.Vector3(0,4.9,0),aim=new T.Vector3(),target=new T.Vector3()
  const ray=new T.Raycaster(),ndc=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),0)
  let avatar=initialAvatar||'girl',dirty=true,route=[],arrive=null,drag=null
  let yaw=0,pitch=.296,distance=29,desiredYaw=0,desiredPitch=pitch,desiredDistance=distance
  let range=distance,panorama=false
  let previousNight,frame,previousTime=0,lastRender=0,walkDistance=0,initialView=true
  let paused=false, nearby=null
  const events=new AbortController()
  const on=(where,type,fn,options={})=>where.addEventListener(type,fn,{...options,signal:events.signal})
  function resize(){
    const width=canvas.clientWidth,h=canvas.clientHeight
    if(!width||!h)return
    cam.aspect=width/h
    cam.fov=cam.aspect<.85?58:cam.aspect<1.38?50:44
    cam.updateProjectionMatrix()
    renderer.setSize(width,h,false)
    dirty=true
  }
  resize()
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  function home(){
    desiredYaw=Math.round(yaw/(Math.PI*2))*Math.PI*2
    desiredPitch=area.value==='town' ? .296 : .56
    desiredDistance=area.value==='town'?29:19
    initialView=area.value==='town'
    dirty=true
  }
  function orbit(dt){
    const t=reduced?1:dt
    yaw=damp(yaw,desiredYaw,19,t)
    pitch=damp(pitch,desiredPitch,19,t)
    distance=damp(distance,desiredDistance,9,t)
    target.copy(pos)
    target.y+=initialView?4.28:2.02
    followPoint.lerp(target,1-Math.exp(-t*9))
    const view=frameTown(aim.copy(followPoint),cam,yaw,pitch,distance)
    range=view.distance
    panorama=view.wide>.55
    placeCamera(cam.position,pos,aim,yaw,view.pitch,range,t,view.wide)
    cam.lookAt(aim)
    cam.updateMatrixWorld()
    canvas.classList.toggle('exploring',!initialView)
  }
  function follow(){
    if(!initialView)return
    initialView=false
    desiredDistance=19.8
    desiredPitch=.52
  }
  function stop(){
    route=[]
    arrive=null
    destination.visible=false
  }
  function walk(x,z,callback){
    follow()
    stop()
    route=nav.path([pos.x,pos.z],[x,z])
    if(!route.length){note('这里走不到，换条路试试');return}
    arrive=callback
    const [u,v]=route.at(-1)
    destination.position.set(u,height(u,v)+.065,v)
    destination.visible=true
    dirty=true
  }
  function go(id){
    const spot=waypoints[id]
    if(spot)walk(...spot,id==='town'?home:null)
  }
  function visit(place,done){
    const end=games[place.id]||village.anchors[place.id]?.door
    if(end)walk(...end,done)
  }
  function focus(place){
    const marker=village.anchors[place.id]
    if(!marker?.door)return
    stop()
    keys.clear()
    const [x,z]=nav.coords(nav.nearest(...marker.door))
    pos.set(x,height(x,z),z)
    initialView=false
    desiredYaw=yaw=marker.yaw||0
    desiredPitch=pitch=.58
    desiredDistance=distance=cam.aspect<.75?18:15
    followPoint.copy(pos)
    followPoint.y+=2.02
    area.value=district(x,z)
    walkDistance=0
    actor.girl.userData.heading=Math.PI
    orbit(1)
    dirty=true
  }
  function proximity(){
    if(!near)return
    let closest=null,min=3.1
    if(!route.length && area.value==='street'){
      for(const place of places()){
        if(!place.shop)continue
        const door=village.anchors[place.id]?.door
        if(!door)continue
        const d=Math.hypot(pos.x-door[0],pos.z-door[1])
        if(d<min){min=d;closest=place.id}
      }
    }
    if(nearby!==closest){nearby=closest;near(closest)}
  }
  const held=(a,b)=>Number(keys.has(a)||keys.has(b))
  function move(dt){
    const dx=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')
    const dz=held('KeyS','ArrowDown')-held('KeyW','ArrowUp')
    const x=pos.x,z=pos.z
    let step=runSpeed*dt
    if(dx||dz){
      const scale=step/Math.hypot(dx,dz)
      const tx=(dx*Math.cos(yaw)+dz*Math.sin(yaw))*scale
      const tz=(dz*Math.cos(yaw)-dx*Math.sin(yaw))*scale
      if(nav.free(pos.x+tx,pos.z))pos.x+=tx
      if(nav.free(pos.x,pos.z+tz))pos.z+=tz
    }else{
      while(route.length&&step>0){
        const [u,v]=route[0],d=Math.hypot(u-pos.x,v-pos.z)
        if(d<=step){pos.x=u;pos.z=v;step-=d;route.shift()}
        else{pos.x+=(u-pos.x)*step/d;pos.z+=(v-pos.z)*step/d;step=0}
      }
    }
    pos.y=height(pos.x,pos.z)
    const moved=Math.hypot(x-pos.x,z-pos.z)
    walkDistance=moved>.0001?walkDistance+moved:0
    if(walkDistance)actor.girl.userData.heading=Math.atan2(pos.x-x,pos.z-z)-yaw
    const here=district(pos.x,pos.z)
    if(area.value!==here){
      area.value=here
      note(areas[here])
    }
    if(!route.length&&destination.visible){
      const done=arrive
      stop()
      done?.()
    }
  }
  function pick(e){
    const rect=canvas.getBoundingClientRect()
    ndc.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height)
    ray.setFromCamera(ndc,cam)
    const floor=ray.intersectObject(village.land,false)[0]
    const obj=ray.intersectObjects(village.clickable,false)[0]
    if(obj&&obj.distance<=range*1.85&&(!floor||obj.distance<floor.distance)){
      const place=obj.object.userData.place
      const entrance=places().find(it=>it.id===place.id)
      if(entrance)return activate(entrance)
      if(place.id==='sign')return go('street')
      if(place.id==='arch')return go(area.value==='street'?'market':'street')
      return walk(...place.door,()=>note(place.title))
    }
    const p=floor?.point||ray.ray.intersectPlane(plane,new T.Vector3())
    if(p&&(p.distanceTo(pos)<60||(panorama&&floor)))walk(p.x,p.z)
  }
  const pinch=()=>{
    const [a,b]=touches.values()
    return Math.hypot(b.x-a.x,b.y-a.y)
  }
  function zoom(value){
    desiredDistance=clamp(value,7,maxZoom)
    initialView=false
    dirty=true
  }
  on(canvas,'wheel',e=>{e.preventDefault();zoom(desiredDistance*Math.exp(e.deltaY*.0012))},{passive:false})
  on(canvas,'contextmenu',e=>e.preventDefault())
  on(canvas,'pointerdown',e=>{
    canvas.setPointerCapture(e.pointerId)
    const x=e.clientX,y=e.clientY
    touches.set(e.pointerId,{x,y})
    if(touches.size===1)drag={x,y,yaw:desiredYaw,pitch:desiredPitch,moved:e.button!==0}
    if(touches.size===2&&drag){drag.moved=true;drag.span=pinch();drag.dist=desiredDistance}
  })
  on(canvas,'pointermove',e=>{
    if(!drag||!touches.has(e.pointerId))return
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(touches.size>=2)return zoom(drag.dist*drag.span/Math.max(2,pinch()))
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved&&Math.hypot(dx,dy)<5)return
    initialView=false
    drag.moved=true
    desiredYaw=drag.yaw-dx*.007
    desiredPitch=clamp(drag.pitch+dy*.004,.23,1.14)
    dirty=true
  })
  function release(e){
    touches.delete(e.pointerId)
    const click=drag&&!drag.moved&&e.type==='pointerup'
    if(touches.size===1){
      const [{x,y}]=touches.values()
      drag={x,y,yaw:desiredYaw,pitch:desiredPitch,moved:true}
    }else drag=null
    if(click)pick(e)
  }
  on(canvas,'pointerup',release)
  on(canvas,'pointercancel',release)
  on(window,'blur',()=>{keys.clear();drag=null;touches.clear()})
  on(window,'keydown',e=>{
    if(paused||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]')||e.target.closest?.('input,textarea,[contenteditable]'))return
    if(walking.has(e.code)){
      e.preventDefault()
      follow()
      stop()
      keys.add(e.code)
    }
  })
  on(window,'keyup',e=>keys.delete(e.code))
  const probe=new T.Vector3(),head=new T.Vector3()
  function project(p){
    probe.copy(p).project(cam)
    return [(1+probe.x)*canvas.clientWidth/2,(1-probe.y)*canvas.clientHeight/2,probe.z<1&&probe.z>0]
  }
  function labels(){
    const width=canvas.clientWidth,height=canvas.clientHeight
    // Directly beneath a canopy or arch there may be no clear view from
    // above. Mark the spot without drawing the character through the model.
    head.copy(pos).y+=avatar==='host'?1.68:1.06
    const obscured=village.sight.blocked(head,cam.position)
    locator.hidden=!obscured&&!panorama
    if(!locator.hidden){
      const [x,y]=project(head)
      locator.style.left=x+'px'
      const size=(avatar==='host'?1.68:1.06)*height/(2*Math.tan(cam.fov*Math.PI/360)*pos.distanceTo(cam.position))
      locator.style.top=(obscured?y:y-size)+'px'
    }
    const claimed=[]
    for(const [el,place] of markers()){
      if(!el)continue
      if(panorama||(place.area&&place.area!==area.value)){el.hidden=true;continue}
      const spot=games[place.id]
      const p=spot?new T.Vector3(spot[0],.76,spot[1]):village.anchors[place.id]?.anchor
      if(!p){el.hidden=true;continue}
      const [screenX,y,facing]=project(p)
      const margin=spot?21:place.shop?Math.min(98,el.offsetWidth/2||88):width<650?59:68
      const x=clamp(screenX,margin,width-margin)
      const underBanner=place.shop&&y<(width<=890?150:108)&&Math.abs(x-width/2)<margin+92
      const remote=p.distanceTo(pos)>(initialView?31:spot?15:22)
      el.hidden=!facing||remote||underBanner||screenX<0||screenX>width||y<55||y>height-64||
        (spot&&Math.hypot(pos.x-spot[0],pos.z-spot[1])<1.38)||
        (y<113&&(x<222||x>width-267))||(!initialView&&village.sight.blocked(p,cam.position,place.id))||
        claimed.some(([a,b,r])=>Math.abs(b-y)<48&&Math.abs(a-x)<margin+r)
      if(el.hidden)continue
      el.style.left=x+'px'
      el.style.top=y+'px'
      claimed.push([x,y,margin])
    }
  }
  function residents(now){
    for(const {user,el} of peers()){
      if(!el||!user.cells.length)continue
      const next=user.cells.at(-1)
      let state=peerPositions.get(el)
      if(!state||state.cell!==next){
        const [x,z]=nav.coords(next)
        const end=new T.Vector3(x,height(x,z),z)
        const origin=state?.pos||end
        state={cell:next,at:now,origin,end,pos:origin.clone(),length:origin.distanceTo(end)}
        peerPositions.set(el,state)
      }
      const t=reduced?1:Math.min(1,(now-state.at)/960)
      state.pos.lerpVectors(state.origin,state.end,t)
      const [x,y,inFront]=project(state.pos)
      probe.copy(state.pos).y+=user.avatar==='host'?1.68:1.06
      el.style.display=inFront&&state.pos.distanceTo(pos)<30&&!village.sight.blocked(probe,cam.position)?'':'none'
      if(el.style.display==='none')continue
      const size=(user.avatar==='host'?3.32:2.1)*canvas.clientHeight/(2*Math.tan(cam.fov*Math.PI/360)*state.pos.distanceTo(cam.position))
      el.style.left=x+(state.pos.distanceTo(pos)<.6?size*.74:0)+'px'
      el.style.top=y+'px'
      el.style.setProperty('--size',size+'px')
      const angle=Math.atan2(state.end.x-state.origin.x,state.end.z-state.origin.z)-yaw
      const host=user.avatar==='host'
      const {frame,direction}=walkFrame(t<1?state.length*t:0,angle,host)
      const sprite=el.querySelector(host?'canvas':'i')
      if(host)drawHost(sprite,frame)
      else sprite.style.backgroundPositionX=(frame*100/3)+'%'
      sprite.style.transform='scaleX('+direction+')'
    }
  }
  function syncLight(){
    if(night.value!==previousNight){
      previousNight=night.value
      village.illuminate(previousNight)
    }
    return previousNight
  }
  function draw(now){
    frame=requestAnimationFrame(draw)
    const elapsed=now-lastRender
    if(!dirty&&!keys.size&&!route.length&&elapsed<(reduced?90:42)&&Math.abs(desiredYaw-yaw)<.005)return
    const dt=Math.min(.1,(now-previousTime)/1000)
    previousTime=lastRender=now
    dirty=false
    syncLight()
    if(document.querySelector('dialog[open]'))keys.clear()
    move(dt)
    proximity()
    orbit(dt)
    actor.pose(walkDistance,avatar,yaw,reduced)
    village.update(reduced?0:now,cam,range)
    labels()
    residents(now)
    renderer.render(scene,cam)
  }
  orbit(1)
  frame=requestAnimationFrame(draw)
  const guide=createGuide(renderer,scene,actor.girl,destination,lite,syncLight)
  return {
    visit,go,home,focus,guide,
    focusStreet(){
      focus({id:'vacancy'})
    },
    pause(value){
      if(value===paused)return
      paused=value
      if(value){
        cancelAnimationFrame(frame)
        keys.clear()
        touches.clear()
        drag=null
        stop()
      }else{
        resize()
        dirty=true
        previousTime=performance.now()
        frame=requestAnimationFrame(draw)
      }
    },
    setShops(next){
      if(village.setShops(next)){
        renderer.shadowMap.needsUpdate=true
        guide.invalidate()
        nearby=null
      }
      dirty=true
    },
    refresh(){dirty=true},
    track(){return [nav.nearest(pos.x,pos.z)]},
    setAvatar(id){avatar=id;dirty=true},
    dispose(){
      events.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
      village.dispose()
      actor.disposeActor()
      const resources=new Set()
      scene.traverse(obj=>{
        if(obj.isInstancedMesh)resources.add(obj)
        if(obj.geometry)resources.add(obj.geometry)
        if(obj.material){
          if(obj.material.map)resources.add(obj.material.map)
          resources.add(obj.material)
        }
      })
      for(const res of resources)res.dispose()
      renderer.dispose()
    }
  }
}
