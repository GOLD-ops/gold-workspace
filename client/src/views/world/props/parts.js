import * as T from 'three'

// All models use the same stock geometry and finishes. Keep the primitives
// unmodified so that batching one installation cannot deform another.
export const wood = [0xaa5a30, 0xc77a3e, 0xde9451, 0xf2b969]
export const ink = 0x542d2b, beam = 0x86402a, cream = 0xffedbd
export const brass = 0xc4711f, gold = 0xffbc36, glint = 0xffec87, light = 0xffe285
export const leaf = [0x216649, 0x559334, 0x9bc83a, 0xcfdf47]
export const sides = [-1, 1]
const materials = new Map()
const cube = new T.BoxGeometry()
const globe = new T.IcosahedronGeometry(1)
const drums = new Map()
const up = new T.Vector3(0,1,0)

export function part(g, shape, color, x, y, z, w = 1, h = 1, d = 1) {
  if (!materials.has(color)) {
    const material = new T.MeshLambertMaterial({ color, flatShading:true })
    if (color === light) material.userData.lit = true
    materials.set(color, material)
  }
  const mesh = new T.Mesh(shape, materials.get(color))
  mesh.position.set(x,y,z)
  mesh.scale.set(w,h,d)
  mesh.castShadow = mesh.receiveShadow = true
  g.add(mesh)
  return mesh
}

export function group(parent,x = 0,y = 0,z = 0) {
  const g = new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}

export function box(g,c,x,y,z,w,h,d) {
  return part(g,cube,c,x,y,z,w,h,d)
}

export function gem(g,c,x,y,z,r,h = r,d = r) {
  return part(g,globe,c,x,y,z,r,h,d)
}

// Hexagonal and octagonal sections give the metalwork and pottery facets.
export function drum(g,c,x,y,z,r,h,taper = 1,n = 8) {
  const key = n + '/' + taper
  if (!drums.has(key)) drums.set(key,new T.CylinderGeometry(taper,1,1,n))
  return part(g,drums.get(key),c,x,y,z,r,h,r)
}

export function rod(g,c,[x,y,z],[a,b,d],w,depth = w) {
  const axis = new T.Vector3(a-x,b-y,d-z)
  const mesh = box(g,c,(x+a)/2,(y+b)/2,(z+d)/2,w,axis.length(),depth)
  mesh.quaternion.setFromUnitVectors(up,axis.normalize())
  return mesh
}

// The bridge, seat slats, pennants and hull each need their own prism shape.
// The two rings below have matching corner order. Orient the faces outward.
export function solid(g,c,lower,upper) {
  const points = [...lower,...upper].map(p=>new T.Vector3(...p))
  const center = new T.Vector3()
  for (const p of points) center.add(p)
  center.divideScalar(points.length)
  const vertices = []
  function triangle(a,b,d) {
    const normal = b.clone().sub(a).cross(d.clone().sub(a))
    if (normal.dot(a.clone().sub(center)) < 0) [b,d] = [d,b]
    vertices.push(...a,...b,...d)
  }
  const n = lower.length
  for (let i=0; i<n; i++) {
    const j = (i+1)%n
    triangle(points[i],points[j],points[j+n])
    triangle(points[i],points[j+n],points[i+n])
    if (i>0 && i<n-1) {
      triangle(points[0],points[i],points[i+1])
      triangle(points[n],points[n+i],points[n+i+1])
    }
  }
  const shape = new T.BufferGeometry()
  shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  shape.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(vertices.length*2/3),2))
  shape.computeVertexNormals()
  return part(g,shape,c,0,0,0)
}

// Centered at the top eye of the lantern.
export function lantern(parent,x,y,z,scale = 1) {
  const g = group(parent,x,y,z)
  g.scale.setScalar(scale)
  drum(g,brass,0,-.06,0,.04,.12)
  drum(g,gold,0,-.15,0,.24,.13,.32)
  drum(g,ink,0,-.22,0,.25,.04)
  drum(g,light,0,-.47,0,.19,.47)
  for (const a of sides) for (const b of sides) {
    box(g,brass,a*.14,-.47,b*.14,.034,.48,.034)
  }
  drum(g,gold,0,-.71,0,.21,.065)
  drum(g,beam,0,-.77,0,.08,.06,2)
  gem(g,gold,0,-.834,0,.067)
}

export function chime(parent,x,y,z,scale = 1,angle = .14) {
  const g = group(parent,x,y,z)
  g.scale.setScalar(scale)
  drum(g,ink,0,-.085,0,.021,.17)
  gem(g,gold,0,-.155,0,.069)
  drum(g,gold,0,-.24,0,.242,.14,.41,10)
  drum(g,gold,0,-.37,0,.26,.14,.92,10)
  drum(g,brass,0,-.455,0,.325,.07,.8,10)
  drum(g,gold,0,-.5,0,.336,.065,1,10)
  drum(g,ink,0,-.537,0,.29,.018,1,10)
  for (const side of sides) box(g,glint,-.09,-.36,.222*side,.05,.105,.025)
  gem(g,brass,0,-.577,0,.074)
  const paper = group(g,0,-.61,0)
  paper.rotation.z = angle
  drum(paper,ink,0,-.066,0,.014,.13)
  box(paper,0x157c88,0,-.394,0,.215,.559,.03)
  box(paper,0x4fe1d6,0,-.386,0,.2,.54,.036)
  box(paper,0xfff4cb,0,-.421,0,.136,.043,.04)
  box(paper,0xfff4cb,0,-.421,0,.039,.136,.042)
  gem(paper,gold,0,-.162,0,.03)
}
