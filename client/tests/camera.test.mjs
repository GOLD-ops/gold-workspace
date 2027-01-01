import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Raycaster, Scene, ShaderLib, Texture, TextureLoader, Vector3 } from 'three'
import { traveler, uprightDepth, walkFrame } from '../src/views/village.js'
import { createSightlines, followCamera, frameTown, maxZoom } from '../src/views/world/camera.js'
import { populate } from '../src/views/world/village3d.js'
import { height, houses, stalls, storefronts, vacancy, waypoints } from '../src/views/world/layout.js'
import { createRoutes } from '../src/views/world/routes.js'
import { trunks } from '../src/views/world/grove.js'

const point=(x,y,z)=>new Vector3(x,y,z)

test('居民在坡道和拱桥上转动镜头时，两只鞋都在地面以上，影子跟随坡度',t=>{
  t.mock.method(TextureLoader.prototype,'load',()=>new Texture({}))
  const actor=traveler(new Scene(),()=>{})
  const scale=.96
  actor.girl.scale.setScalar(scale)
  for(const avatar of ['girl','boy']){
    for(const [x,z] of [[10,0],[25.4,.15],[-3.6,0],[3.6,0]]){
      actor.girl.position.set(x,height(x,z),z)
      for(const yaw of [0,.8,Math.PI/2,Math.PI]){
        actor.pose(0,avatar,yaw)
        const figure=actor.girl.children.find(node=>node.isSprite&&node.visible)
        const bottom=(4/120-figure.center.y)*figure.scale.y
        const sole=height(x,z)+(figure.position.y+bottom)*scale
        assert.ok(figure.material.depthTest)
        assert.ok(sole-height(x,z)<.16)
        for(const offset of [-.35,.35]){
          const end=height(x+offset*scale*Math.cos(yaw),z-offset*scale*Math.sin(yaw))
          assert.ok(sole>=end)
        }
      }
      const shadow=actor.girl.children.find(node=>node.isMesh).geometry.attributes.position
      for(let i=0;i<shadow.count;i++){
        const floor=height(x+shadow.getX(i)*scale,z+shadow.getZ(i)*scale)
        const gap=height(x,z)+shadow.getY(i)*scale-floor
        assert.ok(gap>0&&gap<.025)
      }
    }
  }
  actor.disposeActor()
})

test('小楠左右行走依次经过两次迈步和交错，前后行走也会换脚，停下归位',()=>{
  const cycle=angle=>Array.from({length:8},(_,i)=>walkFrame(.27*i+.01,angle,true))
  const right=cycle(Math.PI/2)
  assert.deepEqual(right.map(p=>p.frame),[8,9,10,11,12,13,14,15])
  assert.deepEqual(cycle(-Math.PI/2),right.map(p=>({...p,direction:-1})))
  assert.deepEqual(cycle(0).map(p=>p.frame),[0,0,1,1,2,2,3,3])
  assert.deepEqual(cycle(Math.PI).map(p=>p.frame),[4,4,5,5,6,6,7,7])
  assert.deepEqual(walkFrame(2.17,Math.PI/2,true),right[0])
  assert.deepEqual(walkFrame(0,-Math.PI/2,true),{frame:0,direction:1})
})

test('人物只校正深度，头顶和脚底都落在门外的同一竖直平面上',()=>{
  const shader={vertexShader:ShaderLib.sprite.vertexShader}
  uprightDepth(shader)
  assert.match(shader.vertexShader,/gl_Position\.z \+= projectionMatrix\[3\]\.z \* rotatedPosition\.y \* up\.y \/ reach/)
  assert.doesNotMatch(shader.vertexShader,/gl_Position\.[xyw]\s*[+\-*/]?=/)
  for(const pitch of [.296,.52,1.12]){
    const cam=new PerspectiveCamera(44,1.6,.22,420)
    const foot=point(33,height(33,-1),-1),aim=foot.clone()
    aim.y+=2.02
    cam.position.copy(aim).add(point(0,7*Math.sin(pitch),7*Math.cos(pitch)))
    cam.lookAt(aim)
    cam.updateMatrixWorld()
    const base=foot.clone().applyMatrix4(cam.matrixWorldInverse)
    const up=point(0,1,0).transformDirection(cam.matrixWorldInverse)
    const reach=base.y*up.z-base.z*up.y
    for(const offset of [0,2,3.19]){
      const vertex=base.clone()
      vertex.y+=offset
      vertex.applyMatrix4(cam.projectionMatrix)
      vertex.z+=cam.projectionMatrix.elements[14]*offset*up.z/(reach*-base.z)
      assert.ok(Math.abs(vertex.unproject(cam).z-foot.z)<1e-6)
    }
  }
})

test('近景仍跟随人物，最远处能同时看到三片街区、所有建筑和摊位',()=>{
  const points=[
    ...Object.values(waypoints).map(([x,z])=>point(x,height(x,z),z)),
    ...houses.map(([,x,z])=>point(x,height(x,z)+8,z)),
    ...[...stalls,vacancy].map(([,x,z])=>point(x,height(x,z)+3,z))
  ]
  const actor=point(33,height(33,-1),-1)
  for(const [aspect,fov] of [[16/9,44],[1,50],[390/844,58]]){
    const cam=new PerspectiveCamera(fov,aspect,.22,420)
    const place=followCamera(createSightlines())
    const close=actor.clone()
    assert.deepEqual(frameTown(close,cam,0,.52,29),{pitch:.52,distance:29,wide:0})
    assert.deepEqual(close,actor)
    for(let i=0;i<24;i++){
      const yaw=i*Math.PI/12,aim=actor.clone()
      const view=frameTown(aim,cam,yaw,.52,maxZoom)
      place(cam.position,actor,aim,yaw,view.pitch,view.distance,1,view.wide)
      cam.lookAt(aim)
      cam.updateMatrixWorld()
      for(const p of points){
        const {x,y,z}=p.clone().project(cam)
        assert.ok(Math.abs(x)<.95 && y>-.8 && y<.92 && z>0 && z<1,
          '超出可见区域 '+[aspect,yaw,...p.toArray()])
      }
    }
  }
})

test('风铃街默认视角下，窄屏和桌面都看得见空铺标签且能点中木牌',t=>{
  const scene=new Scene(),world=populate(scene,true,storefronts.map((_,n)=>({ door:n+1,id:101+n,design:{name:'门面'+n,template:'garden'} })))
  t.after(()=>world.dispose())
  scene.updateMatrixWorld(true)
  const [x,z]=waypoints.street
  const actor=point(x,height(x,z),z),aim=actor.clone()
  aim.y+=2.02
  const {anchor}=world.anchors.vacancy
  const plaque=anchor.clone()
  plaque.y=height(vacancy[1],vacancy[2])+1.38
  for(const [width,h,fov] of [[390,844,58],[1440,900,44]]){
    const cam=new PerspectiveCamera(fov,width/h,.22,420)
    followCamera(world.sight)(cam.position,actor,aim,0,.52,19.8,1)
    cam.lookAt(aim)
    cam.updateMatrixWorld()
    for(const target of [anchor,plaque]){
      const p=target.clone().project(cam)
      assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<.8&&p.z>0&&p.z<1)
      assert.ok(!world.sight.blocked(target,cam.position,'vacancy'))
    }
    const ray=new Raycaster()
    ray.setFromCamera(plaque.clone().project(cam),cam)
    assert.equal(ray.intersectObjects(world.clickable,false)[0]?.object.userData.place.id,'vacancy')
  }
})

test('八处门牌的普通店和三种自营店均可在手机及桌面定位、点击',t=>{
  // Keep the real nameplate geometry, and inspect the text painted onto it.
  const previous=globalThis.document
  globalThis.document={createElement(){
    const canvas={getContext:()=>({fillRect(){},fillText(text){canvas.text=text}})}
    return canvas
  }}
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
  const scene=new Scene(),world=populate(scene,true)
  const nav=createRoutes(trunks),ray=new Raycaster()
  t.after(()=>world.dispose())
  for(const [template,official] of [['garden'],['library'],['studio'],['garden','print'],['library','star'],['studio','photo']]){
    world.setShops(storefronts.map((_,i)=>({door:i+1,id:101+i,official,design:{name:'门面'+i,template}})))
    scene.updateMatrixWorld(true)
    for(const [i,[id]] of storefronts.entries()){
      const {anchor,door,yaw}=world.anchors[id]
      const [x,z]=nav.coords(nav.nearest(...door))
      const actor=point(x,height(x,z),z),aim=actor.clone()
      aim.y+=2.02
      const sign=scene.getObjectByName(id).getObjectByName('shop-inscription')
      assert.equal(sign.material.map.image.text,'门面'+i)
      const plaque=sign.getWorldPosition(new Vector3())
      for(const [aspect,fov,distance] of [[390/844,58,18],[1.6,44,15]]){
        const cam=new PerspectiveCamera(fov,aspect,.22,420)
        followCamera(world.sight)(cam.position,actor,aim,yaw,.58,distance,1)
        cam.lookAt(aim)
        cam.updateMatrixWorld()
        const label=anchor.clone().project(cam)
        assert.ok(Math.abs(label.x)<.8&&Math.abs(label.y)<.8&&label.z>0&&label.z<1,id)
        assert.ok(!world.sight.blocked(anchor,cam.position,id),id)
        ray.setFromCamera(plaque.clone().project(cam),cam)
        const hit=ray.intersectObjects(world.clickable,false)[0]?.object
        assert.equal(hit?.userData.place.id,id)
        assert.equal(hit?.name,'shop-inscription')
      }
    }
  }
})

test('视线只检查人物到镜头之间的物体，招牌可以排除自己的屋顶',()=>{
  const sight=createSightlines()
  sight.box(0,0,4,3,5,1,Math.PI/2,'house')
  const eye=point(0,1,0),cam=point(0,2,8)
  assert.ok(sight.blocked(eye,cam))
  assert.ok(!sight.blocked(eye,cam,'house'))
  assert.ok(!sight.blocked(eye,point(0,2,.8)))
  assert.ok(!sight.blocked(eye,point(0,2,-8)))
  assert.ok(!sight.blocked(point(2,1,0),point(2,2,8)))
  sight.tree('pine',0,0,-4,1)
  assert.ok(sight.blocked(eye,point(0,2,-8)))
  assert.ok(!sight.blocked(eye,point(0,2,-1)))
})

test('绕过遮挡后平滑恢复原来的俯角和缩放，不改变朝向',()=>{
  const sight=createSightlines()
  sight.tree('pine',0,0,8,1)
  const place=followCamera(sight)
  const pos=point(0,0,0),aim=point(0,2,0),cam=new Vector3()
  const turn=(yaw,t)=>place(cam,pos,aim,yaw,.4,20,t)
  turn(0,2)
  const high=cam.y
  assert.ok(!sight.blocked(pos,cam))
  turn(Math.PI/2,.04)
  assert.ok(cam.y<high&&cam.y>2+20*Math.sin(.4))
  assert.ok(Math.abs(cam.z)<1e-6)
  for(let i=0;i<150;i++)turn(Math.PI/2,1/30)
  assert.ok(cam.distanceTo(point(20*Math.cos(.4),2+20*Math.sin(.4),0))<1e-5)
})

test('实景中的树冠与屋顶保持完整，主桥保留原构图，贴近缩放不会进入模型',t=>{
  const scene=new Scene()
  const world=populate(scene,false)
  t.after(()=>world.dispose())
  const materials=new Set()
  scene.traverse(node=>{
    if(node.material?.isMeshLambertMaterial)materials.add(node.material)
  })
  assert.ok(materials.size>0)
  for(const material of materials){
    const shader={uniforms:{},vertexShader:ShaderLib.lambert.vertexShader,fragmentShader:ShaderLib.lambert.fragmentShader}
    material.onBeforeCompile(shader)
    assert.doesNotMatch(shader.fragmentShader,/focusPoint|\bdiscard\s*;/)
  }
  const {sight}=world
  const place=followCamera(sight),cam=new Vector3()
  function look(x,z,pitch,distance,yaw=0,dt=3,offset=2.02){
    const actor=point(x,height(x,z),z)
    const aim=actor.clone()
    aim.y+=offset
    place(cam,actor,aim,yaw,pitch,distance,dt)
    assert.ok(cam.y>=sight.clearance(cam)-1e-6)
    return actor
  }
  const bridge=look(0,0,.296,29,0,3,4.28)
  assert.ok(cam.distanceTo(point(0,bridge.y+4.28+29*Math.sin(.296),29*Math.cos(.296)))<1e-5)
  for(const [x,z,p,d] of [
    [-12,4.5,.52,19.8], // 主桥西侧的绿树
    [29.5,17,.52,19.8], // 花店门前的樱花树
    [26,30,.4,33],[27,4,.45,24]
  ]){
    const actor=look(x,z,p,d)
    actor.y+=1.06
    assert.ok(!sight.blocked(actor,cam),x+','+z)
  }
  const underTree=look(9,12,.52,7)
  assert.ok(cam.y>underTree.y+16,'树冠遮挡时仍可看见周围道路')
  const open=look(0,0,.52,7)
  assert.ok(Math.abs(cam.y-open.y-2.02-7*Math.sin(.52))<.01,'移出树荫后恢复用户缩放')
  for(const [x,z] of [[9,12],[26,30],[27,4],[29.5,17],[22.3,18]]){
    for(let i=0;i<36;i++){
      look(x,z,.23,7,i*Math.PI/18,1/30)
      assert.ok(!sight.blocked(cam,cam.clone().addScalar(.01)))
    }
  }
})
