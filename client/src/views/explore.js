import * as T from 'three'
import { aspect, landmark, tilt, scenery, traveler, flatRenderer } from './village'
import { gates, nearest, routeTo, isWalkable } from './townPaths'
import { arrival, districts, exits, sights, contains, isSquare } from './destinations'

const clamp=T.MathUtils.clamp
const row=k=>Math.floor(k/100)
const col=k=>k%100
const speed=41 // percentage of picture height per second
const walkingKeys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD']

export function start(canvas,tools,markers,activate,night,peers,initialAvatar,{area,note}){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(40,aspect,.1,120)
  cam.position.set(0,12,24)
  const keys=new Set()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let dirty=true,drag,frame,last=0,route=[],onArrival,previousNight
  let disposed=false,loading=false,requestId=0
  const art=scenery(scene)
  const {girl,pose,disposeActor}=traveler(scene,()=>dirty=true)
  let avatar=initialAvatar||'girl'
  const motion=new WeakMap()
  let current=7849,u=49,v=78
  let square='market'
  const ring=new T.Mesh(new T.RingGeometry(.3,.395,32),new T.MeshBasicMaterial({color:0xfff396,side:T.DoubleSide}))
  ring.rotation.x=-Math.PI/2
  ring.visible=false
  scene.add(ring)
  const context=canvas.getContext('webgl2',{antialias:true,alpha:true})
  const renderer=context
    ? new T.WebGLRenderer({canvas,context,antialias:true,alpha:true})
    : flatRenderer(canvas,art.surface,girl,ring)
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))

  // All input, labels and the camera share an image-space viewport. Moving
  // its optical centre never exposes an unpainted edge, even in portrait.
  let zoom=1,cx=50,cy=50,w=100,h=100,left=0,top=0
  function camera(){
    const ratio=canvas.clientWidth/canvas.clientHeight
    w=100*Math.min(1,ratio/1.53)/zoom
    h=100*Math.min(1,1.92/ratio)/zoom
    cx=clamp(cx,w/2,100-w/2)
    cy=clamp(cy,h/2,100-h/2)
    left=cx-w/2
    top=cy-h/2
    cam.rotation.x=-tilt(area.value)
    cam.setViewOffset(100*aspect,100,left*aspect,top,w*aspect,h)
    cam.updateMatrixWorld()
    canvas.classList.toggle('exploring',zoom>1.04)
    dirty=true
  }
  function reset(){
    zoom=1
    cx=u
    cy=canvas.clientWidth/canvas.clientHeight>1.92?Math.max(55,v-22):50
    camera()
  }
  const observer=new ResizeObserver(()=>{
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
    reset()
  })
  observer.observe(canvas)
  function follow(){
    if(drag?.moved)return
    const x=clamp(cx,u-w*.24,u+w*.24),y=clamp(cy,v-h*.33,v+h*.21)
    if(x!==cx||y!==cy){cx=x;cy=y;camera()}
  }
  function stop(){
    route=[]
    onArrival=null
    ring.visible=false
    dirty=true
  }
  function walk(x,y,done){
    if(loading)return
    const to=nearest(area.value,x,y)
    route=routeTo(area.value,current,to)
    if(!route.length)return
    ring.position.copy(landmark(col(to),row(to),area.value,true))
    ring.position.y=.05
    ring.visible=true
    onArrival=done
    dirty=true
  }
  function gateTo(target){
    return gates[area.value].find(g=>g.to===(target==='market'?'plaza':target))
  }
  // Hold the outgoing frame until the next landscape is decoded. The
  // offset and push follow the direction in which the character walked.
  function dissolve(from,to){
    if(reduced||!art.surface.visible)return
    const still=document.createElement('canvas')
    still.width=canvas.width
    still.height=canvas.height
    still.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
    renderer.render(scene,cam)
    still.getContext('2d').drawImage(canvas,0,0)
    canvas.after(still)
    const dx=to==='street'?-5:from==='street'?5:0
    const dy=to==='town'?5:from==='town'?-5:0
    const end=dx||dy?'scale(1.13) translate('+dx+'%, '+dy+'%)':'none'
    still.animate([{opacity:1,transform:'none'},{opacity:0,transform:end}],{
      duration:dx||dy?520:390,easing:'ease-in-out'
    }).onfinish=()=>still.remove()
  }
  async function travel(target,point=arrival[target]){
    const id=++requestId
    loading=true
    stop()
    keys.clear()
    drag=null
    const from=area.value
    const timer=setTimeout(()=>{if(!disposed&&id===requestId)note('沿途风景加载中…')},600)
    try{
      let dark=night.value,tex=await art.load(target,dark)
      if(dark!==night.value){dark=night.value;tex=await art.load(target,dark)}
      if(disposed||id!==requestId)return
      dissolve(from,target)
      if(isSquare(target))square=target
      area.value=target
      art.show(target,tex)
      previousNight=dark
      current=nearest(target,...point)
      u=col(current)
      v=row(current)
      girl.position.copy(landmark(u,v,target,true))
      if(isSquare(from)&&isSquare(target))follow()
      else reset()
      note(target==='town'?'':districts[target])
      dirty=true
    }catch{
      if(!disposed&&id===requestId)note('风景未加载，点路牌再试一次')
    }finally{
      clearTimeout(timer)
      if(id===requestId)loading=false
    }
  }
  function go(where){
    if(loading)return
    const target=where==='riverside'?square:where
    if(target===area.value){reset();return}
    if(isSquare(target)&&isSquare(area.value)){
      // When stalls appear, keep the character at the closest safe position.
      return travel(target,[u,v])
    }
    const gate=gateTo(target)
    if(!gate)return travel(target)
    const at=target==='market'?[gate.marketEnterX,gate.marketEnterY]:[gate.enterX,gate.enterY]
    art.load(target,night.value).catch(()=>{})
    walk(gate.x,gate.y,()=>travel(target,at))
  }
  function approach(gate){
    go(gate.to==='plaza'?'riverside':gate.to)
  }
  function nearby(x,y){
    if(area.value==='town'&&x>=66&&x<=73&&y>=93)return gates.town[0]
    return gates[area.value].find(g=>Math.abs(g.x-x)<=2&&Math.abs(g.y-y)<=2)
  }
  function changeLight(){
    const dark=night.value
    previousNight=dark
    const place=area.value,id=++requestId
    art.load(place,dark).then(tex=>{
      if(disposed||id!==requestId)return
      art.show(place,tex)
      dirty=true
    }).catch(()=>{if(id===requestId&&!disposed)note('风景未加载，请再切换一次')})
  }

  function pointer(e){
    const rect=canvas.getBoundingClientRect()
    return [left+(e.clientX-rect.left)*w/rect.width,top+(e.clientY-rect.top)*h/rect.height]
  }
  function hit(x,y){
    const inside=contains(x,y)
    return exits[area.value].find(inside)||sights[area.value]?.find(inside)||
      (area.value==='town'&&tools.find(t=>Math.abs(x-t.u)<10.5&&y>=t.v&&y<t.door[1]))
  }
  function down(e){
    if(loading||!e.isPrimary||e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,cx,cy,zoom,moved:false}
  }
  function move(e){
    if(!e.isPrimary)return
    if(!drag){
      canvas.style.cursor=hit(...pointer(e))?'pointer':''
      return
    }
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved&&Math.hypot(dx,dy)<5)return
    drag.moved=true
    const dist=canvas.clientHeight
    if(w>=99||zoom>drag.zoom||Math.abs(dy)>Math.abs(dx)){
      zoom=Math.max(zoom,Math.min(1.52,drag.zoom+(Math.abs(dy)+Math.abs(dx)*.5)/dist))
    }
    cx=drag.cx-dx*w/canvas.clientWidth
    cy=drag.cy-dy*h/dist
    camera()
  }
  function up(e){
    if(!drag||!e.isPrimary)return
    const click=!drag.moved
    drag=null
    if(!click||loading)return
    const [x,y]=pointer(e)
    const place=hit(x,y)
    if(place?.to)return approach(place)
    if(place?.path)return activate(place)
    if(place)return walk(...place.door,()=>note(place.name))
    const gate=nearby(x,y)
    if(gate)return approach(gate)
    if(area.value==='town'&&Math.abs(u-x)<2&&v-y>1&&v-y<10)return activate('pet')
    if(area.value==='town'&&y<47)return
    walk(x,y)
  }
  const events=new AbortController()
  const on=(el,type,fn)=>el.addEventListener(type,fn,{signal:events.signal})
  on(canvas,'wheel',e=>{
    e.preventDefault()
    const [x,y]=pointer(e)
    const next=clamp(zoom*Math.exp(-e.deltaY*.001),1,2.6)
    cx=x+(cx-x)*zoom/next
    cy=y+(cy-y)*zoom/next
    zoom=next
    camera()
  })
  on(canvas,'pointerdown',down)
  on(canvas,'pointermove',move)
  on(canvas,'pointerup',up)
  on(canvas,'pointercancel',()=>drag=null)
  on(window,'blur',()=>keys.clear())
  on(window,'keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||loading||e.target.closest?.('input,textarea,[contenteditable]')||document.querySelector('dialog[open]'))return
    if(walkingKeys.includes(e.code)){
      e.preventDefault()
      if(!keys.has(e.code)){
        keys.add(e.code)
        stop()
        step()
      }
    }
  })
  on(window,'keyup',e=>keys.delete(e.code))
  const pressed=(a,b)=>Number(keys.has(a)||keys.has(b))
  function step(){
    const x=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')
    const y=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp')
    if(!x&&!y)return
    const gate=nearby(col(current),row(current))
    if(gate&&(area.value==='town'?y>0:area.value==='street'?x<0||y<0:y<0)){
      return approach(gate)
    }
    // Slide along a stall or wall rather than cutting its corner.
    const open=d=>d&&isWalkable(area.value,current+d)
    const dx=open(x),dy=open(y*100)
    const offset=dx&&dy&&open(x+y*100)?x+y*100:dx?x:dy?y*100:0
    if(offset)route=[current+offset]
  }
  function draw(now){
    frame=requestAnimationFrame(draw)
    if(!dirty&&!keys.size&&!route.length&&night.value===previousNight){last=now;return}
    dirty=false
    const dt=Math.min((now-last)/1000,.09)
    last=now
    if(!loading&&night.value!==previousNight)changeLight()
    if(keys.size&&document.querySelector('dialog[open]'))keys.clear()
    let steps=dt*speed
    const moving=route.length>0||keys.size>0
    while(steps>0&&!loading){
      if(!route.length&&keys.size&&!onArrival)step()
      if(!route.length)break
      const du=col(route[0])-u,dv=row(route[0])-v
      const distance=Math.hypot(du*aspect,dv)
      if(distance>.001){
        const ahead=route[Math.min(3,route.length-1)]
        girl.userData.heading=Math.atan2((col(ahead)-u)*aspect,row(ahead)-v)
      }
      if(distance<=steps){
        current=route.shift()
        u=col(current)
        v=row(current)
        steps-=distance
      }else{
        u+=du*steps/distance
        v+=dv*steps/distance
        steps=0
      }
    }
    const pos=girl.position
    pos.copy(landmark(u,v,area.value,true))
    if(moving)follow()
    if(!route.length&&ring.visible){
      ring.visible=false
      const done=onArrival
      onArrival=null
      done?.()
    }
    pose(reduced?700:now,route.length>0,avatar)
    const width=canvas.clientWidth,height=canvas.clientHeight
    const footHeight=height*(1-(v-top)/h)
    canvas.classList.toggle('behind-dock',footHeight<height*.04+44&&Math.abs((u-cx)/w)*width<215)
    const occupied=[]
    for(const {user,el} of peers()){
      if(!el||!user.cells.length)continue
      // Interpolate in world space so the residents stay anchored when panning.
      const cell=user.cells.at(-1)
      let m=motion.get(el)
      if(!m||m.cell!==cell||m.area!==area.value){
        const to=landmark(col(cell),row(cell),area.value,true)
        const from=m?.area===area.value?m.position:to
        m={area:area.value,cell,from,to,position:from.clone(),start:now,duration:reduced?0:Math.min(1100,from.distanceTo(to)*1000/11)}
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
      const px=(at.u-left)/w,py=(at.v-top)/h
      el.hidden=py<.07||py>.98||px<0||px>1
      const margin=at.path?62:22
      const shift=at.game&&Math.hypot((u-at.u)*aspect,v-at.v)<6?(px>.5?-52:52):0
      el.style.left=clamp(px*width+shift,margin,width-margin)+'px'
      el.style.top=py*100+'%'
    }
    renderer.render(scene,cam)
  }
  reset()
  frame=requestAnimationFrame(draw)
  return {walk,go,jump:travel,home:reset,
    refresh(){dirty=true},
    setAvatar(id){if(avatar!==id){avatar=id;dirty=true}},
    track(){return [current]},
    dispose(){
      disposed=true
      cancelAnimationFrame(frame)
      observer.disconnect()
      events.abort()
      art.dispose()
      disposeActor()
      scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
      renderer.dispose()
    }
  }
}
