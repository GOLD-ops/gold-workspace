import * as T from 'three'
import { laneArt } from './landscape'

// The town has a low horizon. Looking uphill along the new lane takes a
// steeper camera so that its most distant doorstep is still walkable.
export const aspect=1672/941
const slope=Math.tan(20*Math.PI/180)
export const tilt=area=>area==='town' ? .32 : .55
export function landmark(u,v,area='town',floor=false){
  const a=tilt(area),sin=Math.sin(a),cos=Math.cos(a)
  const x=(u/50-1)*slope*aspect, y=(1-v/50)*slope
  const base=area==='town'?(u<27?67:u<48?64:u<76?64:69):19
  let depth=12/(sin-y*cos)
  if(!floor&&v<base){
    const wall=12/(sin+(base/50-1)*slope*cos)*(cos+(base/50-1)*slope*sin)
    const roof=Math.min(1,Math.max(0,(50-v)/18))
    const backdrop=Math.max(0,33-v)/33
    depth=(wall+1.2*roof+6*backdrop)/(cos-y*sin)
  }
  return new T.Vector3(depth*x,12+depth*(cos*y-sin),24-depth*(cos+y*sin))
}

export function scenery(scene) {
  const geometry=new T.PlaneGeometry(1,1,180,110)
  const {position,uv}=geometry.attributes
  const surface=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}))
  surface.visible=false
  scene.add(surface)
  const cache=new Map()
  let land,disposed=false
  function load(area,dark) {
    const url=laneArt(area,dark)
    if(!cache.has(url)){
      const task=new T.TextureLoader().loadAsync(url).then(tex=>{
        if(disposed){tex.dispose();return}
        tex.colorSpace=T.SRGBColorSpace
        tex.anisotropy=4
        return tex
      }).catch(error=>{cache.delete(url);throw error})
      cache.set(url,task)
    }else{
      const hit=cache.get(url)
      cache.delete(url)
      cache.set(url,hit)
    }
    return cache.get(url)
  }
  function show(area,tex){
    if(disposed||!tex)return
    if(land!==area){
      land=area
      for(let i=0;i<position.count;i++){
        const p=landmark(100*uv.getX(i),100*(1-uv.getY(i)),area)
        position.setXYZ(i,p.x,p.y,p.z)
      }
      position.needsUpdate=true
      geometry.computeBoundingSphere()
    }
    surface.material.map=tex
    surface.material.needsUpdate=true
    surface.visible=true
    // Limit residency on phones, keeping the current and adjacent scenes hot.
    while(cache.size>4){
      const [url,task]=cache.entries().next().value
      cache.delete(url)
      task.then(old=>old?.dispose()).catch(()=>{})
    }
  }
  return {surface,load,show,dispose(){
    disposed=true
    for(const task of cache.values())task.then(tex=>tex?.dispose()).catch(()=>{})
    cache.clear()
  }}
}
export function traveler(scene,refresh){
  const girl=new T.Group()
  const loader=new T.TextureLoader()
  function sprite(url,w,h,fallback){
    const map=loader.load(url,refresh,undefined,()=>{
      if(fallback)loader.load(fallback,texture=>{
        map.image=texture.image
        map.needsUpdate=true
        refresh()
      })
    })
    map.colorSpace=T.SRGBColorSpace
    map.minFilter=T.LinearFilter
    const s=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,alphaTest:.05}))
    s.scale.set(w,h,1)
    s.renderOrder=2
    girl.add(s)
    return s
  }
  const avatars={}
  for(const id of ['boy','girl']){
    const figure=sprite('/resident-'+id+'.svg',1.4,2.1)
    figure.center.set(.5,.06)
    figure.material.map.magFilter=T.NearestFilter
    figure.material.map.minFilter=T.NearestFilter
    avatars[id]=figure
  }
  const shadow=new T.Mesh(new T.CircleGeometry(.56,32),new T.MeshBasicMaterial({color:0x321434,transparent:true,opacity:.33,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2
  shadow.position.y=.017
  shadow.scale.y=.62
  girl.add(shadow)
  scene.add(girl)
  const frames=[[.006,.232],[.236,.488],[.497,.748],[.758,.993]]
  return {girl,pose(time,walking,avatar){
    if(avatar==='host'&&!avatars.host){
      avatars.host=sprite('/nanqi-traveler.webp',1.66,3.32,'/nanqi-traveler.png')
      avatars.host.center.set(.5,.038)
    }
    if (!Object.hasOwn(avatars, avatar)) avatar='girl'
    for(const id in avatars)avatars[id].visible=id===avatar&&!!avatars[id].material.map.image
    const figure=avatars[avatar]
    const angle=girl.userData.heading||0
    const side=Math.abs(Math.sin(angle))>.36
    const frame=!walking?0:side?1+Math.floor(time/168)%2:Math.cos(angle)<0?3:0
    const direction=walking&&side&&Math.sin(angle)<0?-1:1
    const [left,right]=avatar==="host"?frames[frame]:[frame/4,(frame+1)/4]
    const tex=figure.material.map
    if(avatar==='host')figure.scale.x=frame===0?1.52:1.66
    tex.offset.x=direction<0?right:left
    tex.repeat.x=(right-left)*direction
    figure.position.y=walking?Math.abs(Math.sin(time*.0187))*.087:0
  },disposeActor(){
    Object.values(avatars).forEach(a=>a.material.map.dispose())
  }}
}

// Some mobile browsers disable WebGL. Project the same camera, sprites and
// destination onto the 2D canvas so paths and exits keep working there too.
export function flatRenderer(canvas,surface,girl,ring){
  const ctx=canvas.getContext('2d')
  if(!ctx)throw Error('Canvas unavailable')
  let ratio=1
  return {
    setPixelRatio(value){ratio=value},
    setSize(width,height){
      canvas.width=Math.round(width*ratio)
      canvas.height=Math.round(height*ratio)
    },
    render(scene,camera){
      const {width,height}=canvas
      const view=camera.view
      const background=surface.material.map?.image
      ctx.clearRect(0,0,width,height)
      if(background){
        const dx=background.width/view.fullWidth,dy=background.height/view.fullHeight
        ctx.drawImage(background,view.offsetX*dx,view.offsetY*dy,view.width*dx,view.height*dy,0,0,width,height)
      }
      function project(pos){
        const screen=pos.clone().project(camera)
        return [(screen.x+1)*width/2,(1-screen.y)*height/2]
      }
      if(ring.visible){
        ctx.beginPath()
        ctx.ellipse(...project(ring.position),14*ratio,6*ratio,0,0,Math.PI*2)
        ctx.strokeStyle='#ffed91'
        ctx.lineWidth=2*ratio
        ctx.stroke()
      }
      const figure=girl.children.find(obj=>obj.isSprite&&obj.visible)
      if(!figure)return
      const {image,offset,repeat}=figure.material.map
      const [x,y]=project(girl.position)
      const high=girl.position.clone()
      high.y+=figure.scale.y
      const h=y-project(high)[1],w=h*figure.scale.x/figure.scale.y
      ctx.save()
      ctx.translate(x,y)
      ctx.fillStyle='#32143450'
      ctx.beginPath()
      ctx.ellipse(0,0,w*.4,h*.07,0,0,Math.PI*2)
      ctx.fill()
      if(repeat.x<0)ctx.scale(-1,1)
      const start=offset.x+Math.min(0,repeat.x)
      ctx.imageSmoothingEnabled=figure.material.map.magFilter!==T.NearestFilter
      ctx.drawImage(image,start*image.width,0,Math.abs(repeat.x)*image.width,image.height,
        -w/2,-h*(1-figure.center.y+figure.position.y/figure.scale.y),w,h)
      ctx.restore()
    },
    dispose(){}
  }
}
