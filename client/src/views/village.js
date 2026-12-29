import * as T from 'three'
import { height } from './world/layout.js'
import { hostAtlas, sideSoles, sole } from './hostWalk.js'

// Three's default billboard tilts backwards into the wall behind the feet.
// Keep its screen size and UVs, but use the depth of the vertical plane
// through the feet. Foreground geometry still wins the normal depth test.
export function uprightDepth(shader){
  shader.vertexShader=shader.vertexShader.replace('#include <logdepthbuf_vertex>',`
    vec2 foot = modelViewMatrix[3].yz;
    vec2 up = viewMatrix[1].yz;
    float forward = foot.x * up.y - foot.y * up.x;
    // Bound the correction when looking almost straight down.
    float reach = max(forward, max(0.01, -foot.y * 0.25));
    gl_Position.z += projectionMatrix[3].z * rotatedPosition.y * up.y / reach;
    #include <logdepthbuf_vertex>
  `)
}

// One full stride is two steps. Both local movement and presence interpolation
// use distance, so stopping or hitting a wall cannot advance the walk cycle.
const stepLength=1.08
export function walkFrame(distance,angle,host){
  const phase=Math.floor(distance/stepLength*4)%8
  const side=distance>0&&Math.abs(Math.sin(angle))>.36
  const back=distance>0&&Math.cos(angle)<0
  const direction=side&&Math.sin(angle)<0?-1:1
  let frame
  if(host)frame=side?8+phase:(back?4:0)+Math.floor(phase/2)
  else frame=side?1+Math.floor(phase/4):back?3:0
  return {frame,direction}
}

function shoeBounds(host,frame){
  if(!host)return frame===1?[-.56,.49]:[-.35,.35]
  if(frame<4)return [-.08,.23]
  if(frame<8)return [-.15,.18]
  return sideSoles[frame%4]
}

export function traveler(scene,refresh){
  const girl=new T.Group()
  const loader=new T.TextureLoader()
  function sprite(map,w,h,bottom){
    map.colorSpace=T.SRGBColorSpace
    map.minFilter=T.LinearFilter
    map.generateMipmaps=false
    const s=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,alphaTest:.05}))
    s.material.onBeforeCompile=uprightDepth
    s.scale.set(w,h,1)
    s.center.set(.5,bottom)
    s.renderOrder=2
    girl.add(s)
    return s
  }
  const avatars={}
  for(const id of ['boy','girl']){
    const figure=sprite(loader.load('/resident-'+id+'.svg',refresh),1.4,2.1,4/120)
    figure.material.map.magFilter=T.NearestFilter
    figure.material.map.minFilter=T.NearestFilter
    avatars[id]=figure
  }
  const ground=new T.CircleGeometry(.56,32).rotateX(-Math.PI/2).scale(1,1,.62)
  const shadow=new T.Mesh(ground,new T.MeshBasicMaterial({color:0x321434,transparent:true,opacity:.33,depthWrite:false}))
  const shadowAt=new T.Vector3(Infinity,0,0)
  girl.add(shadow)
  scene.add(girl)
  return {girl,pose(distance,avatar,yaw=0,reduced=false){
    if(avatar==='host'&&!avatars.host){
      const map=new T.Texture()
      avatars.host=sprite(map,1.66,3.32,sole)
      hostAtlas().then(atlas=>{
        if(!atlas)return
        map.image=atlas
        map.needsUpdate=true
        refresh()
      })
    }
    if(!Object.hasOwn(avatars,avatar))avatar='girl'
    for(const id in avatars)avatars[id].visible=id===avatar&&!!avatars[id].material.map.image
    const figure=avatars[avatar]
    const host=avatar==='host'
    const {frame,direction}=walkFrame(distance,girl.userData.heading||0,host)
    const tex=figure.material.map
    const columns=host?8:4
    tex.offset.set((frame%columns+(direction<0?1:0))/columns,host&&frame<8 ? .5 : 0)
    tex.repeat.set(direction/columns,host ? .5 : 1)

    // The billboard spans the camera's right axis. Support both shoes on the
    // uphill side, leaving normal depth testing in place for walls and trees.
    const pos=girl.position,scale=girl.scale.x
    const [left,right]=shoeBounds(host,frame)
    const dx=Math.cos(yaw)*direction*scale,dz=-Math.sin(yaw)*direction*scale
    const floor=Math.max(pos.y,height(pos.x+dx*left,pos.z+dz*left),height(pos.x+dx*right,pos.z+dz*right))
    const bob=host||reduced?0:Math.abs(Math.sin(distance*Math.PI/stepLength))*.087
    figure.position.y=(floor-pos.y+.017)/scale+bob
    if(!shadowAt.equals(pos)){
      shadowAt.copy(pos)
      const vertices=ground.attributes.position
      for(let i=0;i<vertices.count;i++){
        const y=height(pos.x+vertices.getX(i)*scale,pos.z+vertices.getZ(i)*scale)
        vertices.setY(i,(y-pos.y+.017)/scale)
      }
      vertices.needsUpdate=true
    }
  },disposeActor(){
    Object.values(avatars).forEach(a=>a.material.map.dispose())
  }}
}
