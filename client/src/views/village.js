import * as T from 'three'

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
  const loader=new T.TextureLoader()
  const textures=['goldvale','moonlight'].map(name=>{
    const tex=loader.load('/'+name+'.png',refresh)
    tex.colorSpace=T.SRGBColorSpace
    tex.anisotropy=4
    return tex
  })
  const surface=new T.Mesh(geometry,new T.MeshBasicMaterial({map:textures[0],side:T.DoubleSide}))
  scene.add(surface)
  return {surface,light(night){surface.material.map=textures[Number(night)]},dispose(){textures.forEach(t=>t.dispose())}}
}

export function traveler(scene,refresh){
  const girl=new T.Group()
  const loader=new T.TextureLoader()
  function sprite(url,w,h){
    const map=loader.load(url,refresh)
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
  const actor=sprite('/nanqi-traveler.png',1.66,3.32)
  avatars.host=actor
  actor.center.set(.5,.038)
  const shadow=new T.Mesh(new T.CircleGeometry(.56,32),new T.MeshBasicMaterial({color:0x321434,transparent:true,opacity:.33,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2
  shadow.position.y=.017
  shadow.scale.y=.62
  girl.add(shadow)
  scene.add(girl)
  const frames=[[.006,.232],[.236,.488],[.497,.748],[.758,.993]]
  return {girl,pose(time,walking,avatar){
    if (!Object.hasOwn(avatars, avatar)) avatar='girl'
    for(const id in avatars)avatars[id].visible=id===avatar
    const figure=avatars[avatar]
    const angle=girl.userData.heading||0
    const side=Math.abs(Math.sin(angle))>.36
    const frame=!walking?0:side?1+Math.floor(time/168)%2:Math.cos(angle)<0?3:0
    const direction=walking&&side&&angle<0?-1:1
    const [left,right]=avatar==="host"?frames[frame]:[frame/4,(frame+1)/4]
    const tex=figure.material.map
    actor.scale.x=frame===0?1.52:1.66
    tex.offset.x=direction<0?right:left
    tex.repeat.x=(right-left)*direction
    figure.position.y=walking?Math.abs(Math.sin(time*.0187))*.087:0
  },disposeActor(){
    Object.values(avatars).forEach(a=>a.material.map.dispose())
  }}
}
