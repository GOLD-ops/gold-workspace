import * as T from 'three'
import {createFlora} from './flora.js'
import {elevation,bank,river,roadDistance,houses,stalls,obstacles} from './layout.js'
import {rng} from './terrain.js'

export const woodland=[
  [-24,-7,1.36,'sakura'],[-12.9,-10,.96,'tree'],[13.2,-11,1.13,'sakura'],[23.1,-6.1,.84,'tree'],
  [-24,3,1.16,'tree'],[-18,7,1.1,'sakura'],[-12,11,1.1,'tree'],[-9.3,15,.85,'sakura'],
  [17.4,7,.86,'tree'],[22.9,8.8,.77,'sakura'],[33.5,-12,.84,'tree'],
  [38.5,-12.4,.78,'sakura'],[20.4,27,.83,'tree'],[4,29,.89,'tree'],
  [47.3,17.5,1.1,'tree'],[38.8,29,.89,'sakura'],[14.3,30,1,'sakura'],
  [23,28.4,.96,'sakura'],[-24.8,15.2,.9,'sakura'],[-12.6,28.5,1.12,'tree']
]
export const trunks=woodland.map(([x,z,r])=>[x,z,r*.61])

export function makeGrove(scene,lite,sight){
  const random=rng(137),batch=new Map()
  const transform=new T.Object3D()
  const prototypes=new Map()
  // Share geometry, materials and transforms across entire drifts of flowers.
  function plant(id,x,z,s=1,angle=random()*6.28,y=elevation(x,z)){
    if(id==='pine'||id==='sakura'||id==='tree')sight.tree(id,x,y,z,s)
    const seed=Math.floor(random()*(id==='lily'?2:3))
    const key=id+seed
    if(!prototypes.has(key))prototypes.set(key,createFlora(id,seed))
    const model=prototypes.get(key)
    transform.position.set(x,y,z)
    transform.rotation.y=angle
    transform.scale.setScalar(s)
    transform.updateMatrix()
    model.updateMatrixWorld()
    model.traverse(child=>{
      if(!child.isMesh)return
      if(!batch.has(child))batch.set(child,[])
      batch.get(child).push({matrix:new T.Matrix4().multiplyMatrices(transform.matrix,child.matrixWorld),id})
    })
  }
  for(const [x,z,s,id] of woodland)plant(id,x,z,s)
  for(let i=0;i<(lite?158:242);i++){
    const a=random()*Math.PI*2,q=1.04+random()*.59
    let x=9+Math.cos(a)*39*q,z=8+Math.sin(a)*25.8*q
    if(bank(x,z)<.5||Math.abs(x-10)<40&&Math.abs(z-8)<25)continue
    // Leave room for the orbiting camera between the walkable boundary
    // and the decorative forest. Keep the same planting on both banks.
    if(Math.abs(x-10)-40>Math.abs(z-8)-25)x+=Math.sign(x-10)*7
    else z+=Math.sign(z-8)*7
    if(bank(x,z)<.5)continue
    plant(q>1.22||random()<.43?'pine':random()<.21?'sakura':'tree',x,z,.81+random()*.93)
  }
  for(let x=-26;x<48;x+=3.3){
    const z=-21.5-random()*2.5
    if(bank(x,z)>1)plant(random()<.24?'sakura':'tree',x,z,.81+random()*.58)
  }
  for(let z=-18;z<38;z+=.84){
    if(Math.abs(z)<1.83)continue
    for(const side of [-1,1]){
      const x=river(z)+side*(2.91+.33*Math.cos(z*.35)+random()*.38)
      if(random()<.7)plant('rock',x,z,.37+random()*.8,random()*6,-.23)
      if(random()<.15)plant('lily',x-side*(1+random()),z,.72+random()*.56,random()*6,-.143)
      if(random()<.48)plant('flower',x+side*.7,z,1+random()*.4)
    }
  }
  const {blocked}=obstacles()
  // Clusters of flowers flank the paths and foundations rather than the roads.
  for(let i=0;i<(lite?790:1420);i++){
    const x=random()*78-28,z=random()*49-16
    if(bank(x,z)<.77||blocked(x,z))continue
    const d=roadDistance(x,z)
    if(d<.29||d>1.1&&random()<.44)continue
    const nearWall=houses.concat(stalls).some(([,a,b])=>Math.hypot(a-x,b-z)<6)
    if(d>1.05&&nearWall&&random()<.18)plant('shrub',x,z,.56+random()*.26)
    else plant('flower',x,z,.5+random()*.8)
  }
  for(const [x,z,s] of woodland){
    for(let i=0;i<4;i++)plant('shrub',x+Math.cos(i*1.4)*s,z+Math.sin(i*1.4)*s,.78+random()*.2)
  }
  for(const [x,z] of [[-20,-4.7],[-6,-5.4],[5,-5.8],[9,-5.8],[20,-4.5],[23,14],[25.9,14],[21.5,14.6],[26,21.2],[-21.8,21.7],[-18.1,22.4],[22,21.2],[4.3,22.8]]){
    for(let i=0;i<3;i++)plant('shrub',x+i*.63-.63,z+random()*.33,.64+random()*.34)
  }
  for(const [example,items] of batch){
    const mesh=new T.InstancedMesh(example.geometry,example.material,items.length)
    items.forEach(({matrix},i)=>mesh.setMatrixAt(i,matrix))
    mesh.castShadow=!['lily','flower','rock'].includes(items[0].id)
    mesh.receiveShadow=true
    scene.add(mesh)
  }
  const elder=createFlora('elder')
  elder.position.set(9.3,0,16)
  sight.tree('elder',elder.position.x,elder.position.y,elder.position.z,1)
  elder.traverse(obj=>{if(obj.isMesh)obj.castShadow=obj.receiveShadow=true})
  scene.add(elder)
  return elder
}
