// Run with node --test client/tests/world.test.mjs. No canvas or WebGL required.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { builtinTools } from '../src/tools/index.js'
import { games as arcade } from '../src/views/arcade.js'
import { bank, district, fences, games, height, homes, houses, storefronts, plaza, lamps, obstacles, poles, river, roads, roadDistance, stalls, vacancy, waypoints } from '../src/views/world/layout.js'
import { directoryVisit, streetPlaces } from '../src/views/world/street.js'
import { trunks } from '../src/views/world/grove.js'
import { createRoutes } from '../src/views/world/routes.js'
import { populate } from '../src/views/world/village3d.js'
import { guideView, createGuide } from '../src/views/world/guide.js'

const nav = createRoutes(trunks)
const collision = obstacles()
for (const [x,z,r] of trunks) collision.box(x,z,r)
const { town, market, street } = waypoints
const snap = point => nav.coords(nav.nearest(...point))
const bridge = (x,z) => Math.abs(x) <= 4.5 && Math.abs(z) <= 1.25

test('指南与实景同向，地名指向行走终点，全部门面和摊位在画面内', () => {
  const { camera, pins, plots } = guideView()
  const project = (x,y,z) => new Vector3(x,y,z).project(camera)
  assert.ok(project(1,0,0).x > project(0,0,0).x)
  assert.ok(project(0,0,1).y < project(0,0,0).y)
  for (const [id,[x,z]] of Object.entries(waypoints)) {
    const p = project(x,height(x,z),z)
    assert.equal(parseFloat(pins[id].left), (1+p.x)*50)
    assert.equal(parseFloat(pins[id].top), (1-p.y)*50)
  }
  assert.equal(Object.keys(plots).length,8)
  for(const [id,x,z] of storefronts){
    const p=project(x,height(x,z),z)
    assert.equal(parseFloat(plots[id].left), (1+p.x)*50)
    assert.equal(parseFloat(plots[id].top), (1-p.y)*50)
  }
  for (const [id,x,z] of [...houses,...stalls,vacancy,homes]) {
    for (const y of [height(x,z),height(x,z)+9]) {
      const p = project(x,y,z)
      assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<1 && Math.abs(p.z)<1,id)
    }
  }
})

test('指南按昼夜复用，截取失败后可重试并恢复主画面', async () => {
  const scene = { fog:{near:34} }, player = {visible:true}, ring = {visible:true}
  let dark=false, target=null, renders=0, disposed=0
  const renderer = {
    getRenderTarget:()=>target,
    setRenderTarget:t=>{target=t},
    render(){
      assert.equal(player.visible,false)
      assert.equal(ring.visible,false)
      target.addEventListener('dispose',()=>disposed++)
      if (++renders===1) throw Error('render failed')
    },
    async readRenderTargetPixelsAsync(){
      assert.equal(target,null)
      assert.ok(player.visible && ring.visible)
      assert.equal(scene.fog.near,34)
    }
  }
  const guide = createGuide(renderer,scene,player,ring,true,()=>dark)
  await assert.rejects(guide.picture(),/render failed/)
  assert.equal(target,null)
  assert.ok(player.visible && ring.visible)
  assert.equal(scene.fog.near,34)
  const day = guide.picture()
  assert.equal(guide.picture(),day)
  await day
  dark=true
  assert.notEqual(await guide.picture(),await day)
  dark=false
  assert.equal(guide.picture(),day)
  guide.invalidate()
  assert.notEqual(await guide.picture(),await day)
  assert.equal(renders,4)
  assert.equal(disposed,4)
})

function walk(start, goal, label) {
  assert.ok(nav.free(...start),label+' 起点')
  assert.ok(nav.free(...goal),label+' 终点')
  const path = nav.path(start,goal)
  assert.deepEqual(path.at(-1),snap(goal),label)
  // Inspect the lines the character actually walks after path smoothing.
  // Testing grid nodes alone would miss corners cut between two legal cells.
  let [x,z] = start
  for (const [u,v] of path) {
    const steps = Math.ceil(Math.hypot(u-x,v-z)*20)
    for (let i=1;i<=steps;i++) {
      const a=x+(u-x)*i/steps, b=z+(v-z)*i/steps
      const pos = () => `${label} · [${x},${z}] → [${u},${v}] at ${a.toFixed(3)},${b.toFixed(3)}`
      if (!bridge(a,b) && bank(a,b)<0) assert.fail('进入河道 '+pos())
      if (collision.blocked(a,b)) assert.fail('穿过障碍 '+pos())
      if (!nav.free(a,b)) assert.fail('穿过禁行格 '+pos())
      assert.ok(Number.isFinite(height(a,b)))
    }
    x=u
    z=v
  }
  return path
}

test('名录按八个独立门牌到店，店铺和体验模式不串号', () => {
  for(const [i,[id]] of storefronts.entries()){
    const door=String(i+1), shop=String(105+i)
    const destination=directoryVisit({door,shop,tour:'visit'})
    assert.equal(destination.id,id)
    assert.deepEqual(destination.street,{door,shop,tour:'visit'})
    assert.deepEqual(directoryVisit({door,shop}).street,{door,shop})
    assert.deepEqual(directoryVisit({door}).street,{door})
    assert.deepEqual(streetPlaces.find(p=>p.id===id).street,{door})
  }
  for(const query of [{},{door:'0'},{door:'9'},{door:['1','2']},{door:'1',shop:['1','2']},
    {door:'2',shop:''},{door:'2',tour:'unknown'}])assert.equal(directoryVisit(query),undefined)
  for(let i=0;i<5;i++)assert.deepEqual(streetPlaces.find(p=>p.id==='stall'+i).street,{stall:String(i+1)})
  assert.deepEqual(streetPlaces.find(p=>p.id==='vacancy').street,{open:'1'})
})

const shops=storefronts.map((_,i)=>({door:i+1,id:1000+i,design:{
  name:'小店'+i,template:['garden','library','studio'][i%3],art:i===2?'cat':'sunset'
}}))

test('主镇四座建筑、街道八家店、空铺和集市五摊位的真实门口均可往返', t => {
  const world = populate(new Scene(),true,shops)
  t.after(() => world.dispose())
  for (const id of ['sign','arch']) {
    assert.ok(world.clickable.some(m=>m.userData.place.id===id),id)
  }
  const buildings = builtinTools.map(t=>t.id)
  assert.equal(buildings.length,4)
  assert.deepEqual(houses.map(([id])=>id).sort(),[...buildings,...storefronts.map(([id])=>id)].sort())
  assert.equal(stalls.length,5)
  for (const row of [...houses,...stalls,vacancy]) {
    const [id] = row
    const { door } = world.anchors[id]
    const area = stalls.includes(row) ? 'market' : buildings.includes(id) ? 'town' : 'street'
    assert.ok(world.clickable.some(m=>m.userData.place.id===id),id)
    assert.equal(district(...door),area,id)
    assert.ok(nav.free(...door),id)
    walk(town,door,id)
    walk(snap(door),town,id+' 返回主桥')
    if(area==='street'){
      walk(street,door,id+' 从风铃街前往')
      for(const [stall] of stalls)walk(snap(world.anchors[stall].door),door,stall+' → '+id)
    }
  }
  walk(town,world.anchors.homes.door,'住宅预留地')
  assert.equal(district(...world.anchors.homes.door),'town')
  assert.ok(!nav.free(...plaza),'喷泉不可穿行')
  const [,x,z]=vacancy
  assert.ok(roadDistance(x,z)>1)
  assert.ok(nav.clear([23,18],[29.5,17]),'空铺木牌不阻挡主路')
  assert.ok(roadDistance(...world.anchors.vacancy.door)<0,'空铺门前落脚点在小路上')
})

test('店铺独享门牌且支持开张、变更和下架，花园没有店铺点击入口', t=>{
  const world=populate(new Scene(),true)
  t.after(()=>world.dispose())
  const modelIds=()=>new Set(world.clickable.map(obj=>obj.userData.place.id))
  for(const [id] of storefronts){
    assert.ok(world.anchors[id].garden)
    assert.ok(!modelIds().has(id))
  }
  assert.ok(world.setShops(shops))
  const doors=new Set()
  for(const [i,[id]] of storefronts.entries()){
    const {title,door}=world.anchors[id]
    assert.equal(title,shops[i].design.name)
    assert.ok(modelIds().has(id))
    doors.add(nav.nearest(...door))
  }
  assert.equal(doors.size,8)
  assert.ok(!world.setShops([...shops].reverse()))
  const saved=world.anchors.florist
  assert.ok(world.setShops([{...shops[0],design:{name:'店铺改名',template:'studio'}}]))
  assert.equal(world.anchors.florist.title,'店铺改名')
  assert.ok(!world.clickable.some(obj=>obj.userData.place===saved))
  assert.ok(!modelIds().has('bookshop'))
  for(const template of ['garden','library','studio']){
    world.setShops(shops.map(s=>({...s,design:{name:s.design.name,template}})))
    for(const [id] of storefronts){
      const door=world.anchors[id].door
      assert.ok(roadDistance(...door)<0,id+' 的门口应在铺装路面上 '+door)
      walk(street,door,id+' · '+template)
    }
  }
})

test('自营门面由公开标识决定，搬动或还原后旧入口不残留',t=>{
  const scene=new Scene(),world=populate(scene,true,shops)
  t.after(()=>world.dispose())
  const [id]=storefronts[0]
  // Keep every other field identical to catch a stale map after a role change.
  const profiles=new Set()
  for(const official of ['photo','print','star',undefined]){
    const former=world.anchors[id]
    const next=shops.map(s=>({...s,official}))
    assert.ok(world.setShops(next))
    assert.ok(!world.setShops(next))
    assert.ok(!world.clickable.some(mesh=>mesh.userData.place===former))
    const meshes=scene.getObjectByName(id).children
    assert.ok(meshes.length<=6,'新建筑继续按材质合批')
    profiles.add(meshes.reduce((n,m)=>n+m.geometry.index.count,0))
    for(const [key] of storefronts){
      const {door}=world.anchors[key]
      assert.ok(roadDistance(...door)<0)
      walk(street,door,key+' · '+official)
    }
  }
  assert.equal(profiles.size,4)
})

test('游艺阁六个挑战的地图坐标可步行到达', () => {
  assert.equal(arcade.length,6)
  assert.deepEqual(Object.keys(games).sort(),arcade.map(g=>g.id).sort())
  for (const [id,point] of Object.entries(games)) {
    assert.ok(nav.free(...point),id)
    walk(town,point,id)
    walk(snap(point),town,id+' 返回主桥')
  }
})

test('主桥、集市、风铃街之间可以双向通行，风铃门中间留有通道', () => {
  for (const [id,point] of Object.entries({town,market,street})) {
    assert.equal(district(...point),id)
    assert.deepEqual(snap(point),point)
    for (const goal of [town,market,street]) walk(point,goal,id+' → '+district(...goal))
  }
  assert.ok(nav.clear([20,18],[24,18]))
  const [,crossing]=roads[0]
  for(let i=1;i<crossing.length;i++)assert.ok(nav.clear(crossing[i-1],crossing[i]),'主路被阻挡 '+crossing[i])
})

test('从两侧草地自由选点，跨溪只能经过木桥，水面点击会移到岸上', () => {
  const west=[-16,8], east=[18,8]
  assert.ok(!nav.clear(west,east))
  for (const [from,to] of [[west,east],[east,west]]) {
    const path = walk(from,to,'跨溪')
    assert.ok(path.some(([x,z])=>bridge(x,z) && bank(x,z)<0))
  }
  for (let z=-16;z<=31;z+=.5) {
    const x=river(z)
    assert.equal(nav.free(x,z),bridge(x,z))
    assert.ok(nav.free(...snap([x,z])))
  }
  assert.ok(height(...town)>height(4.5,0))
})

test('房屋、摊位、灯柱、围栏、树干、路牌、花架立柱均不可穿行', () => {
  const centers = houses.concat(stalls).map(([,x,z])=>[x,z])
  const fixtures = poles.filter(([id])=>id!=='arch').map(([,x,z])=>[x,z])
  for (const [x,z] of [...centers,...trunks,...lamps,...fences,...fixtures,[22.3,15.3],[22.3,20.5]]) {
    assert.ok(!nav.free(x,z),`障碍 ${x},${z}`)
    assert.ok(nav.free(...snap([x,z])))
  }
  for (const [from,to] of [[[18.5,-13],[18.5,-4]],[[6.5,16],[12,16]],[[-25.5,3],[-22.5,3]]]) {
    assert.ok(!nav.clear(from,to))
    walk(from,to,'绕过障碍')
  }
})

test('行走中点击水面、墙内、地图边缘外，落点仍在可达地面上', () => {
  const start = [-8.11,.34]
  assert.ok(nav.free(...start))
  for (const point of [[river(12),12],[-18,-9],[9.3,16],storefronts[2].slice(1,3),[-90,9],[60,38]]) {
    assert.ok(!nav.free(...point))
    const end = nav.path(start,point).at(-1)
    assert.deepEqual(end,snap(point))
    assert.ok(nav.free(...end))
    assert.ok(!collision.blocked(...end))
  }
})

test('半米网格中可走的地面均与出生点连通，没有孤立格或穿河捷径', () => {
  const visited = new Set([nav.nearest(...town)])
  for (const cell of visited) {
    const [x,z]=nav.coords(cell)
    for (const [u,v] of [[x+.5,z],[x-.5,z],[x,z+.5],[x,z-.5]]) {
      if (nav.free(u,v)) visited.add(nav.nearest(u,v))
    }
  }
  for (let k=0;k<153*95;k++) {
    const [x,z]=nav.coords(k)
    assert.equal(nav.free(x,z),visited.has(k),`地面 ${x},${z}`)
    if (visited.has(k)) {
      assert.equal(nav.nearest(x,z),k)
      assert.ok(bridge(x,z) || bank(x,z)>0)
      assert.ok(!collision.blocked(x,z))
    }
  }
})
