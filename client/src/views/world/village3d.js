import * as T from 'three'
import {createBuilding} from './buildings.js'
import {createProp} from './props.js'
import {makeGrove} from './grove.js'
import {makeTerrain} from './terrain.js'
import {elevation,houses,stalls,poles,lamps,fences,localToWorld} from './layout.js'

export function populate(scene,lite){
  const terrain=makeTerrain(scene,lite)
  const clickable=[],anchors={},windows=new Set(),cutaway=new Set()
  const hero={value:new T.Vector4(0,0,0,0)}
  const lights=new T.Group()
  const pool=new T.PlaneGeometry(1,1)
  const glow=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 p; void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 p; void main(){float falloff=max(0.,1.-2.*length(p));gl_FragColor=vec4(1.,.52,.1,falloff*falloff*.68);}'
  })
  function lampGlow(x,z,size,h=.04){
    const m=new T.Mesh(pool,glow)
    m.scale.setScalar(size)
    m.position.set(x,elevation(x,z)+h,z)
    m.rotation.x=-Math.PI/2
    lights.add(m)
  }
  function put(obj,row,raise=0){
    const [,x,z,a]=row
    obj.position.set(x,elevation(x,z)+raise,z)
    obj.rotation.y=a
    obj.traverse(p=>{if(p.isMesh)p.castShadow=p.receiveShadow=true})
    scene.add(obj)
    return obj
  }
  for(const row of [...houses,...stalls,...poles]){
    const [id,x,z,,title]=row
    const house=houses.includes(row)
    const obj=put(house?createBuilding(id):createProp(id),row)
    if(id==='bench')continue
    const isStall=stalls.includes(row)
    const door=localToWorld(row,obj.userData.doorX||0,isStall?2:4)
    const roof=id==='literature'?8.85:id==='tang-poetry'?7.75:7.35
    const info={id,title,door,anchor:new T.Vector3(x,obj.position.y+(house?roof:isStall?3.55:3.2),z)}
    anchors[id]=info
    obj.traverse(p=>{if(p.isMesh){p.userData.place=info;clickable.push(p)}})
    if(house||isStall)lampGlow(...door,house?7:4)
  }
  const bridge=createProp('bridge')
  bridge.traverse(p=>{if(p.isMesh)p.castShadow=p.receiveShadow=true})
  scene.add(bridge)
  for(const [x,z] of lamps){
    put(createProp('lamp'),['lamp',x,z,0])
    lampGlow(x+.78,z,5.8)
  }
  for(const [x,z] of fences)put(createProp('fence'),['fence',x,z,0])
  const boat=createProp('boat')
  boat.position.set(-4.2,-.16,19)
  boat.rotation.y=1.2
  scene.add(boat)
  makeGrove(scene,lite)
  for(const [x,z] of [[6,17.8],[12.1,17.8],[9.4,19.8],[22.2,18.1]])lampGlow(x,z,6.2)
  scene.add(lights)
  // A small screened cutaway keeps the avatar visible when a tree canopy,
  // facade or roof falls between the character and the orbiting camera.
  scene.traverse(obj=>{
    if(!obj.isMesh||obj===terrain.land)return
    const mat=obj.material
    if(mat.userData.lit)windows.add(mat)
    if(!mat.isMeshLambertMaterial||cutaway.has(mat)||obj.geometry.attributes.position.count<4)return
    cutaway.add(mat)
    mat.onBeforeCompile=shader=>{
      shader.uniforms.focusPoint=hero
      shader.fragmentShader='uniform vec4 focusPoint;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        float front = focusPoint.z - 1.0/gl_FragCoord.w;
        if(front>1.45){
          float r = length((gl_FragCoord.xy-focusPoint.xy)/focusPoint.w);
          float amount = max(1.-smoothstep(.075,.155,r),smoothstep(.65,.83,front/focusPoint.z));
          if(amount>fract(dot(floor(gl_FragCoord.xy),vec2(.552,.326)))) discard;
        }`)
    }
    mat.needsUpdate=true
  })
  return {
    clickable,anchors,land:terrain.land,
    update(time,camera,focus,width,height){
      terrain.tick(time,camera)
      boat.position.y=-.16+Math.sin(time*.0018)*.045
      boat.rotation.x=Math.sin(time*.0013)*.035
      hero.value.set(focus.x,focus.y+1.06,focus.z,1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)
      const v=hero.value,d=v.w
      v.set((v.x/d+1)*width/2,(v.y/d+1)*height/2,d,height*Math.max(1,17/d))
    },
    illuminate(dark){
      terrain.illuminate(dark)
      lights.visible=dark
      for(const m of windows){
        if(m.emissive)m.emissive.setHex(dark?0xff9c32:0x000000)
      }
    },
    dispose(){
      terrain.dispose()
      for(const m of cutaway)m.onBeforeCompile=()=>{}
    }
  }
}
