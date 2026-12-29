import * as T from 'three'
import {createBuilding} from './buildings.js'
import {createProp} from './props.js'
import {makeGrove} from './grove.js'
import {makeTerrain} from './terrain.js'
import {createSightlines} from './camera.js'
import {elevation,houses,storefronts,stalls,poles,lamps,fences,localToWorld} from './layout.js'

export function populate(scene,lite){
  const terrain=makeTerrain(scene,lite)
  const clickable=[],anchors={},windows=new Set(),sight=createSightlines()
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
    const [id,x,z,a,title]=row
    const house=houses.includes(row)
    const obj=put(house?createBuilding(id):createProp(id),row)
    if(id==='bench')continue
    const isStall=stalls.includes(row)
    const door=localToWorld(row,obj.userData.doorX||0,isStall||id==='vacancy'?2:4)
    const roof=id==='literature'?8.85:id==='tang-poetry'?7.75:7.35
    const y=obj.position.y
    if(house){
      sight.box(x,y,z,4.18,4.8,3.13,a,id)
      sight.box(x,y+4.8,z,3.48,roof-5,2.56,a,id)
    }else if(isStall)sight.box(x,y,z,1.79,3.28,1.19,a,id)
    else if(id==='vacancy')sight.box(x,y,z,1.38,2.75,.54,a,id)
    else if(id==='arch'){
      sight.box(x,y+3.12,z,2.86,.94,.48,a,id)
      for(const side of [-1,1]){
        const [u,v]=localToWorld(row,side*2.52,0)
        sight.box(u,y,v,.22,3.2,.22,a,id)
      }
    }else if(id==='sign')sight.box(x+.88,y,z,1.12,2.64,.17,a,id)
    // Windchime Lane is narrow. Put shop labels over the door instead of
    // the ridge, which is often out of view at the street waypoint.
    const anchor=storefronts.includes(row)
      ? new T.Vector3(door[0],y+3.6,door[1])
      : new T.Vector3(x,y+(house?roof:isStall?3.55:3.2),z)
    const info={id,title,door,anchor}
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
  makeGrove(scene,lite,sight)
  for(const [x,z] of [[6,17.8],[12.1,17.8],[9.4,19.8],[22.2,18.1]])lampGlow(x,z,6.2)
  scene.add(lights)
  scene.traverse(obj=>{
    if(obj.isMesh&&obj.material.userData.lit)windows.add(obj.material)
  })
  return {
    clickable,anchors,sight,land:terrain.land,
    update(time,camera,range){
      terrain.tick(time,camera,range)
      boat.position.y=-.16+Math.sin(time*.0018)*.045
      boat.rotation.x=Math.sin(time*.0013)*.035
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
    }
  }
}
