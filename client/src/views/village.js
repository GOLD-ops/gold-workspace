import * as T from 'three'
import { landscape } from './landscape'

// The two paintings share a camera. Project each landmark onto the same
// perspective set, with a sloping roof, upright facade and walkable floor.
const a=.32, sin=Math.sin(a), cos=Math.cos(a)
export const slope=Math.tan(20*Math.PI/180)
export const aspect=1672/941
const floorDepth=v=>12/(sin+(v/50-1)*slope*cos)
export function landmark(u,v,floor=false){
  const x=(u/50-1)*slope*aspect, y=(1-v/50)*slope
  const base=u<27?67:u<48?64:u<76?64:69
  let depth=floorDepth(v)
  if(!floor&&v<base){
    const wall=floorDepth(base)*(cos+(base/50-1)*slope*sin)
    const roof=Math.min(1,Math.max(0,(50-v)/18))
    const backdrop=Math.max(0,33-v)/33
    depth=(wall+1.2*roof+6*backdrop)/(cos-y*sin)
  }
  return new T.Vector3(depth*x,12+depth*(cos*y-sin),24-depth*(cos+y*sin))
}
export function scenery(scene,refresh){
  const geometry=new T.PlaneGeometry(1,1,180,110)
  const {position,uv}=geometry.attributes
  for(let i=0;i<position.count;i++){
    const p=landmark(100*uv.getX(i),100*(1-uv.getY(i)))
    position.setXYZ(i,p.x,p.y,p.z)
  }
  const textures=new Map()
  const surface=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}))
  surface.visible=false
  scene.add(surface)
  let active,disposed=false
  function show(tex){
    surface.visible=!!tex
    if(tex){
      surface.material.map=tex
      surface.material.needsUpdate=true
    }
    refresh()
  }
  function light(night){
    const {preview,path}=landscape(night)
    active=path
    show(textures.get(path))
    if(textures.has(path))return
    textures.set(path,null)
    // Keep the canvas transparent until an image can actually be drawn.
    function load(src,full){
      const img=new Image()
      img.onload=()=>{
        const previous=textures.get(path)
        if(disposed||(!full&&previous))return
        const tex=new T.Texture(img)
        tex.colorSpace=T.SRGBColorSpace
        tex.anisotropy=4
        tex.needsUpdate=true
        textures.set(path,tex)
        if(active===path)show(tex)
        previous?.dispose()
      }
      if(src===path+'.webp')img.onerror=()=>{if(!disposed)load(path+'.png',true)}
      img.src=src
    }
    load(preview,false)
    load(path+'.webp',true)
  }
  return {surface,light,dispose(){
    disposed=true
    textures.forEach(t=>t?.dispose())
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
    const direction=walking&&side&&angle<0?-1:1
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
