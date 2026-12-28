import * as T from 'three'
import {Brush, random} from './flora/pixels.js'

const tau = Math.PI*2
const pt = (x,y,z) => new T.Vector3(x,y,z)
const radial = (a,r,y=0) => pt(Math.sin(a)*r,y,Math.cos(a)*r)
const offset = (p,a,r,y) => p.clone().add(radial(a,r,y))
const yAxis = pt(0,1,0), xAxis = pt(1,0,0)
const berry = [0xff94bb,0xfcc7ec,0xfff5dc,0x99aaff,0xce99ff]
const leafPalettes = [
  [0x104042,0x207f47,0x75cd39,0xdafa40],
  [0x124546,0x1e825d,0x5fc14b,0xb1f158],
  [0x124d42,0x43923a,0x96d52d,0xffef54],
]
const cherry = [0x9b306a,0xe94d93,0xff9bc7,0xffecf2]

// A tapering sweep along the branch centreline, with shared ring positions
// at the bends so forks still read correctly from below the canopy.
function twig(b,pts,radii,tint,n=5,kind='bark') {
  let prev, ref = xAxis, length = 0
  for (let i=0;i<pts.length;i++) {
    const p = pts[i]
    const dir = pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(0,i-1)]).normalize()
    if (Math.abs(dir.dot(ref))>.98) ref = yAxis
    const z = ref.clone().cross(dir).normalize()
    ref = dir.clone().cross(z)
    const ring = []
    for (let j=0;j<n;j++) {
      const a = tau*j/n
      const corner = p.clone().addScaledVector(z,radii[i]*Math.cos(a)).addScaledVector(ref,radii[i]*Math.sin(a))
      if (!i && p.y<=.01) corner.y = 0
      ring.push(corner)
    }
    if (prev) {
      const end = length+p.distanceTo(pts[i-1])*.7
      for (let j=0;j<n;j++) {
        const k = (j+1)%n, u=j/n, w=(j+1)/n
        b.face(kind,[prev[j],prev[k],ring[k],ring[j]],tint,[[u,length],[w,length],[w,end],[u,end]])
      }
      length = end
    }
    prev = ring
  }
}

// A radial solid, defined by [height, radius, tint] rings. The top and
// bottom may end in a single point. The slope of the upper ring catches sun.
function bulb(b,p,rows,n,kind='plain',rand) {
  let prev
  const phase = rand ? rand()*tau : 0
  const stretch = Array.from({length:n},()=>rand ? .86+rand()*.27 : 1)
  const layers = []
  for (let i=0;i<rows.length;i++) {
    const [y,r,c] = rows[i]
    const ring = stretch.map((s,j) => offset(p,phase+tau*j/n,s*r,y+(rand&&r&&p.y+y>.03 ? (rand()-.5)*r*.21 : 0)))
    layers.push(ring)
    if (prev) {
      const [h,r0,c0] = rows[i-1]
      const wraps = kind==='leaf' ? Math.max(1,Math.round(2.3*Math.max(r,r0))) : 1
      for (let j=0;j<n;j++) {
        const k = (j+1)%n, u=j*wraps/n, v=(j+1)*wraps/n
        if (!r) b.face(kind,[prev[j],prev[k],ring[j]],[c0,c0,c],[[u,h],[v,h],[(u+v)/2,y]])
        else if (!r0) b.face(kind,[prev[j],ring[k],ring[j]],[c0,c,c],[[(u+v)/2,h],[v,y],[u,y]])
        else b.face(kind,[prev[j],prev[k],ring[k],ring[j]],[c0,c0,c,c],[[u,h],[v,h],[v,y],[u,y]])
      }
    }
    prev = ring
  }
  return layers
}

// A cut-out sprig in world space. The normal tilts towards the sky, so the
// foliage is visible both from the walking camera and in the map overview.
function sprig(b,p,a,tilt,w,h,c,kind='sprig') {
  const x = radial(a+tau/4,w/2)
  const y = radial(a,-Math.sin(tilt)*h/2,Math.cos(tilt)*h/2)
  const bottom = p.clone().sub(y), top = p.clone().add(y)
  b.face(kind,[bottom.clone().sub(x),bottom.add(x),top.clone().add(x),top.sub(x)],c)
}

function clump(b,p,r,h,palette,rand,cherryTree=false) {
  const [shade,low,high,tip] = palette
  const n = r<.85 ? 5 : 7
  const layers = bulb(b,p,[[-h*.78,0,shade],[-h*.29,r,low],[h*.44,r*.89,high],[h*.94,r*.42,tip],[h*1.08,0,tip]],n,'leaf',rand)
  for (let j=0;j<n;j++) for (let k=1;k<=3;k++) {
    // Anchor to the actual irregular crown so no leaf floats in midair.
    const center = layers[k][j].clone().lerp(layers[k][(j+1)%n],rand()*.4)
    const a = Math.atan2(center.x-p.x,center.z-p.z)+rand()*.55-.27
    const bloom = cherryTree && (k+j)%2===0
    const c = bloom ? 0xffecf1 : [shade,low,high,tip][k]
    const w = r*(bloom ? .29+rand()*.18 : .49+rand()*.34)
    sprig(b,center,a,k*.38-.61+rand()*.28,w,w,c,bloom ? 'bloom':'sprig')
  }
}

function broadleaf(b,rand,seed,id) {
  const elder = id==='elder', sakura = id==='sakura'
  const palette = sakura ? cherry : leafPalettes[seed%3]
  const bark = sakura ? 0x944b52 : 0xc37846
  const r = elder ? .77 : .32
  const bend = rand()*tau, fork = radial(bend,r*.46,elder?2.33:1.56)
  const crown = elder ? 6.96 : 4.66
  const hangers = []
  twig(b,[pt(0,0,0),radial(bend+2,r*.17,r*.9),fork,radial(bend+3,r*.64,crown*.65),pt(.1,crown,0)],
    [r*1.22,r,r*.89,r*.68,r*.27],bark,elder?10:7)
  const arms = elder ? 9 : 6
  for (let i=0;i<arms;i++) {
    const a = bend+tau*i/arms + rand()*.18
    twig(b,[radial(a,r*(elder ? .96 : 1.19),.01),radial(a,r*.77,r*.62),radial(a,r*.32,r*1.5)],
      [r*.27,r*.32,r*.27],bark,4)
    const lift = rand()*.58
    const d = (elder ? 3.29 : 1.7) * (.91+rand()*.14)
    const y = (elder ? 5.62 : 3.46) + lift + (i%2)*.41
    const start = fork.clone().lerp(radial(bend+3,r*.62,crown*.65),rand()*.42)
    const elbow = radial(a-.27,d*.48,y*.72)
    const end = radial(a,d,y)
    const joint = radial(a+.09,d*.87,y*.79)
    twig(b,[start,elbow,joint,end],
      [r*.54,r*.37,r*.26,r*.09],bark)
    const lower = radial(a+.41,d*1.17,y-(elder ? .71 : .49))
    if (elder) hangers.push(lower)
    twig(b,[elbow,radial(a+.27,d*.92,lower.y-.52),lower],[r*.28,r*.17,r*.08],bark,4)
    const size = (elder ? 1.58 : 1.04)*(.94+rand()*.14)
    clump(b,end,size,size*.83,palette,rand,sakura)
    clump(b,lower,size*.69,size*.45,palette,rand,sakura)
    if (i%2===0) clump(b,radial(a+.62,d*.57,y+(elder?1.04:.68)),size*.96,size*.79,palette,rand,sakura)
  }
  clump(b,pt(.1,crown,0),elder?1.95:1.28,elder?1.58:1.06,palette,rand,sakura)
  if (elder) chimes(b,hangers)
}

function pine(b,rand) {
  twig(b,[pt(0,0,0),pt(.06,3,0)],[.26,.12],0x935b42)
  for (let i=0;i<4;i++) {
    const r = 1.71-i*.27, p = pt(0,1.23+i*1.18,0)
    const [,edge] = bulb(b,p,[[-.34,0,0x163f45],[0,r,0x166351],[.52,r*.79,0x2b916a],[i===3?1.95:2.25,0,0x9edc61]],9,'leaf',rand)
    for (let j=0;j<9;j++) {
      const a = Math.atan2(edge[j].x,edge[j].z)
      sprig(b,edge[j],a,.19,.72,.71,0x30875c)
    }
  }
}

function chimes(b,hangers) {
  const brass = 0xffbc43
  hangers.forEach((joint,i) => {
    const a = Math.atan2(joint.x,joint.z)
    const tint = [0x7febef,0xff7da2,0xffdf4c,0xad9bff][i%4]
    // Keep paper tails clear of people walking below the outer twigs.
    const p = joint.clone().setY(3.15+(i%3)*.22)
    twig(b,[joint,p],[.019,.018],brass,4,'plain')
    // Tinted glass, faceted core and two gold collars.
    bulb(b,p,[[-.18,0,tint],[-.17,.245,tint],[.025,.294,tint],[.205,.211,0xd7faff],[.286,0,0xffffff]],10,'glass')
    bulb(b,p,[[-.222,0,brass],[-.198,.241,brass],[-.155,.241,0xffeda6],[-.151,0,brass]],10)
    bulb(b,p,[[-.179,0,tint],[-.07,.18,tint],[.07,.14,tint],[.176,0,0xfff4d1]],7,'light')
    bulb(b,p,[[.219,0,brass],[.263,.099,brass],[.346,0,0xffef9b]],7)
    for (let j=0;j<4;j++) {
      const star = offset(p,a+j*tau/4,.26,.117)
      bulb(b,star,[[-.06,0,0xffffff],[0,.034,0xffffff],[.059,0,0xffffff]],4,'light')
    }
    const tail = p.clone().add(pt(0,-.356,0))
    twig(b,[p,tail],[.015,.015],brass,4,'plain')
    const side = radial(a+tau/4,.088)
    const mid = offset(tail,a+.61,.069,-.31)
    const end = offset(mid,a+.81,.172,-.32)
    for (const [top,bot] of [[tail,mid],[mid,end]]) {
      b.face('petal',[bot.clone().sub(side),bot.clone().add(side),top.clone().add(side),top.clone().sub(side)],
        [tint,tint,0xffefcf,tint])
    }
    // A gently sagging festoon strung between real branch attachment points.
    const cable = [p.clone().setY(4.19)]
    for (let j=1;j<=5;j++) {
      const q = joint.clone().lerp(hangers[(i+1)%hangers.length],j/5)
      q.y = 4.19-Math.sin(Math.PI*j/5)*.48
      cable.push(q)
      if (j<5) bulb(b,q,[[-.13,0,0xffbc42],[-.066,.066,0xffd453],[0,0,0xfffee6]],5,'light')
    }
    twig(b,cable,Array(6).fill(.012),0xa3642d,3,'plain')
  })
}

function shrub(b,rand,seed) {
  const tint = berry[seed%berry.length]
  bulb(b,pt(0,.35,0),[[-.35,0,0x114c41],[-.18,.68,0x21684b],[.18,.67,0x499446],[.46,0,0x95cf43]],9,'leaf',rand)
  for (let j=0;j<15;j++) {
    const a = j*tau/15
    const r = .51+rand()*.11
    sprig(b,radial(a,r,.28+rand()*.26),a,.37,.53,.54,j%2 ? 0xabd93c:0x7fb841)
  }
  for (let i=0;i<6;i++) {
    const a = i*tau/5
    const p = radial(a,i===5 ? 0 : .48,(i===5 ? .88 : .59)+rand()*.1)
    const c = new T.Color(tint)
    bulb(b,p,[[-.19,0,c.clone().multiplyScalar(.26)],[-.028,.238,c.clone().multiplyScalar(.7)],[.18,0,c]],6,'plain',rand)
    for (let j=0;j<6;j++) {
      const angle = a+tau*j/5
      const center = offset(p,angle,j===5 ? 0:.17,j===5 ? .18:.061)
      const color = c.clone().lerp(new T.Color(0xffffff),rand()*.57)
      sprig(b,center,angle,j===5 ? 1.5:.59,.267,.26,color,'bloom')
    }
  }
}

function flowers(b,rand,seed) {
  const tint = [0xfffdef,0xffacba,0xffe33c,0x9fc8ff,0xff82a1][seed%5]
  for (let i=0;i<10;i++) {
    const a = i*tau/10+rand()*.34
    const foot = radial(a,rand()*.19)
    const side = radial(a+tau/4,.03+rand()*.02)
    const tip = offset(foot,a,.06+rand()*.1,.1+rand()*.16)
    b.face('petal',[foot.clone().sub(side),foot.add(side),tip],[0x27754a,0x549e27,0xe6ef49])
  }
  for (let i=0;i<3;i++) {
    const a = tau*i/3+rand()
    const p = radial(a,rand()*.07+.11,.23+rand()*.23)
    const foot = radial(a,.075)
    const side = radial(a+tau/4,.017)
    b.face('petal',[foot.clone().sub(side),foot.add(side),p],0x4f8c2b)
    sprig(b,p,a,.9,.216,.205,tint,'bloom')
    sprig(b,p,a+Math.PI,.76,.216,.19,tint,'bloom')
  }
}

function lily(b,rand) {
  for (let i=0;i<11;i++) {
    const a = i*tau/12
    const edge = radial(a,.48,.031)
    const next = radial(a+tau/12,.48,.031)
    b.face('petal',[pt(0,0,0),edge,next],[0x2c8153,i%2 ? 0x76b231:0x95cb42,0xcfed56])
  }
  for (let i=0;i<12;i++) {
    const a = i*tau/12, w = radial(a+tau/4,.067)
    const lift = rand()*.045+(i%2 ? .11 : .24)
    const p = radial(a,i%2 ? .105:.071,lift*.6)
    b.face('petal',[pt(0,.023,0),p.clone().sub(w),radial(a,i%2 ? .226 : .154,lift),p.clone().add(w)],
      [0xc63c76,0xff93c2,0xfff3ed,0xffb1d7])
  }
  bulb(b,pt(0,.145,0),[[-.045,.072,0xff8a24],[.064,0,0xffea5a]],7)
}

function rock(b,rand) {
  const height = .36+rand()*.34
  bulb(b,pt(0,0,0),[[0,.51,0x4b505e],[.1,.632,0x6b7281],[height*.83,.46,0xad9e97],[height,0,0xe2d5be]],7,'plain',rand)
  for (let i=0;i<3;i++) {
    const a = rand()*tau
    const p = radial(a,.52+rand()*.086,.01)
    bulb(b,p,[[0,.115,0x75697a],[.124,0,0xc7b8aa]],5,'plain',rand)
  }
}

const variants = {tree:6,sakura:4,pine:3,elder:1,shrub:5,flower:5,rock:5,lily:2}
const cache = new Map()

// Bounded variants keep instance batches small even when the caller passes
// a new procedural seed for every planting. The returned transforms are local.
export function createFlora(id,seed=1) {
  if (!Object.hasOwn(variants,id)) throw new RangeError('Unknown flora: '+id)
  const variant = Math.abs(seed|0)%variants[id]
  const key = id+'-'+variant
  if (!cache.has(key)) {
    const b = new Brush(), rand = random(3951+variant*91367)
    switch (id) {
      case 'pine': pine(b,rand); break
      case 'shrub': shrub(b,rand,variant); break
      case 'flower': flowers(b,rand,variant); break
      case 'rock': rock(b,rand); break
      case 'lily': lily(b,rand); break
      default: broadleaf(b,rand,variant,id)
    }
    cache.set(key,b.group(key))
  }
  return cache.get(key).clone()
}
