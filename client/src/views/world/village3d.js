import * as T from 'three'
import {createBuilding} from './buildings.js'
import {gardenPlot, homesSign, fountain} from './square.js'
import {createProp} from './props.js'
import {makeGrove} from './grove.js'
import {makeTerrain} from './terrain.js'
import {createSightlines} from './camera.js'
import {elevation,houses,storefronts,shopScale,plaza,stalls,poles,lamps,fences,localToWorld} from './layout.js'

export function populate(scene,lite,shops=[]){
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
    return m
  }
  function put(obj,row,raise=0){
    const [,x,z,a]=row
    obj.position.set(x,elevation(x,z)+raise,z)
    obj.rotation.y=a
    obj.traverse(p=>{if(p.isMesh)p.castShadow=p.receiveShadow=true})
    scene.add(obj)
    return obj
  }
  function mark(obj,info){
    anchors[info.id]=info
    obj.traverse(p=>{if(p.isMesh){p.userData.place=info;clickable.push(p)}})
  }
  for(const row of [...houses,...stalls,...poles]){
    if(storefronts.includes(row))continue
    const [id,x,z,a,title]=row
    const house=houses.includes(row)
    const obj=put(house?createBuilding(id):id==='homes'?homesSign():createProp(id),row)
    if(id==='bench')continue
    const isStall=stalls.includes(row)
    const door=localToWorld(row,obj.userData.doorX||0,isStall||id==='vacancy'||id==='homes'?2:4)
    const roof=id==='literature'?8.85:id==='tang-poetry'?7.75:7.35
    const y=obj.position.y
    if(house){
      sight.box(x,y,z,4.18,4.8,3.13,a,id)
      sight.box(x,y+4.8,z,3.48,roof-5,2.56,a,id)
    }else if(isStall)sight.box(x,y,z,1.79,3.28,1.19,a,id)
    else if(id==='homes')sight.box(x,y,z,1.48,2.92,.32,a,id)
    else if(id==='vacancy')sight.box(x,y,z,1.38,2.75,.54,a,id)
    else if(id==='arch'){
      sight.box(x,y+3.12,z,2.86,.94,.48,a,id)
      for(const side of [-1,1]){
        const [u,v]=localToWorld(row,side*2.52,0)
        sight.box(u,y,v,.22,3.2,.22,a,id)
      }
    }else if(id==='sign')sight.box(x+.88,y,z,1.12,2.64,.17,a,id)
    const anchor=new T.Vector3(x,y+(house?roof:isStall?3.55:3.2),z)
    mark(obj,{id,title,door,anchor})
    if(house||isStall)lampGlow(...door,house?7:4)
  }
  const [cx,cz]=plaza
  put(fountain(),['fountain',cx,cz,0])
  sight.box(cx,0,cz,1.81,.69,1.81)
  sight.box(cx,.69,cz,.93,.92,.93)
  sight.box(cx,1.61,cz,.33,1.08,.33)
  lampGlow(cx,cz,6)
  const plots=new Map()
  function release(id,plot){
    scene.remove(plot.obj)
    lights.remove(plot.light)
    sight.removePlace(id)
    for(let i=clickable.length-1;i>=0;i--){
      if(clickable[i].userData.place.id===id)clickable.splice(i,1)
    }
    plot.obj.traverse(p=>{
      if(!p.isMesh)return
      p.geometry.dispose()
      // Architectural and glass materials are shared by all cottages.
      if(p.name==='shop-inscription'){
        p.material.map.dispose()
        p.material.dispose()
      }
    })
  }
  function setShops(list){
    let changed=false
    storefronts.forEach((row,index)=>{
      const [id,x,z,yaw]=row
      const shop=list.find(s=>s.door===index+1)
      const d=shop?.design
      const key=d?JSON.stringify([shop.id,shop.official,d.name,d.template,d.art,d.awning,d.sign,d.pattern,d.plant,d.category]):null
      const before=plots.get(id)
      if(before?.key===key)return
      if(before)release(id,before)
      const obj=put(shop?createBuilding(id,shop):gardenPlot(id,index),row)
      obj.scale.setScalar(shopScale)
      const door=localToWorld(row,(obj.userData.doorX||0)*shopScale,4*shopScale)
      const y=obj.position.y
      // Clear the custom camera, moon and letter mounted above the signs.
      const anchor=new T.Vector3(door[0],y+(shop?.official?6.07:5.3),door[1])
      const info={id,title:d?.name||row[4],door,yaw,anchor,garden:!shop}
      if(shop){
        sight.box(x,y,z,4.18*shopScale,4.8*shopScale,3.13*shopScale,yaw,id)
        // The observatory finial and roof ornaments project past the gable.
        const top=shop.official==='star'?2.73:2.55
        const depth=shop.official?3.56:2.56
        sight.box(x,y+4.8*shopScale,z,3.48*shopScale,top*shopScale,depth*shopScale,yaw,id)
        mark(obj,info)
      }else{
        sight.box(x,y,z,3.8*shopScale,1.27*shopScale,2.76*shopScale,yaw,id)
        anchors[id]=info
      }
      const light=shop?lampGlow(...door,6):lampGlow(x,z,4,.91)
      plots.set(id,{obj,key,light})
      changed=true
    })
    return changed
  }
  setShops(shops)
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
    clickable,anchors,sight,setShops,land:terrain.land,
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
