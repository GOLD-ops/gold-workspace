import * as T from 'three'

// Small, repeatable pixel patterns. The same neutral patterns are tinted by
// the vertices on all eight buildings. No canvas, font or external asset.
function tile(kind) {
  const n = 64, data = new Uint8Array(n*n*4)
  const noise = (x,y) => ((x*173 ^ y*919 ^ (x+13)*(y+29)*79) & 255) / 255
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    let value = 255
    if (kind === 'glass') {
      // Step the reflection to a 32px grid so glints stay put as the
      // player walks past. The same pattern filters warm light at dusk.
      const band=(x>>1)-(y>>1)
      value=151+Math.floor(y/8)*9
      if ((band>-18 && band<-14) || band===-12 || (band>9&&band<13)) value+=40
      if(y<5 || y>58 || x<4 || x>60) value-=27
      if(y<17 && noise(x>>3,3)>.58) value+=17
    } else if (kind === 'plaster') {
      const speck = noise(x>>1,y>>1)
      value = (speck < .05 ? 229 : speck > .87 ? 255 : 247) - noise(x,y)*5
    } else if (kind === 'timber') {
      const band = y + Math.round(Math.sin(x*Math.PI/16+y*.3))
      value = 246 - noise(x>>4,band)*26 - (noise(x>>3,band) < .12 ? 28 : 0)
    } else if (kind === 'stone') {
      const row = y>>4, u = (x + 16*(row%2))%32, v = y%16
      value = 248 - noise((x+16*(row%2))>>5,row)*24 - noise(x>>1,y>>1)*7
      if (u===0 || v===0 || (u<2 && v<2)) value = 161
      else if (v===15 || u===1) value = 255
      else if (v<3 || u===31) value -= 28
    } else if (kind === 'shingle') {
      // Rounded ceramic lower lips and recessed seams.
      const row = y>>4, u = (x+8*(row%2))%16, v = y%16
      const edge = Math.min(u,15-u), lip = edge === 0 ? 3 : edge < 3 ? 1 : 0
      value = 236 - noise(((x+8*(row%2))%64)>>4,row)*24 - v*2
      if (v<lip || v>13 || u===0) value=134
      else if (v===lip || u===15) value=166
      else if (v===lip+1 || u===2) value=255
      else if (u===1 || u>12) value -= 22
      else if (u<6 && v<9) value += 13
    }
    const i=(y*n+x)*4
    data[i]=data[i+1]=data[i+2]=Math.min(255,value)
    data[i+3]=255
  }
  const tex = new T.DataTexture(data,n,n)
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.NearestFilter
  tex.minFilter=T.NearestMipmapLinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}

const materials = new Map(), colors=new Map()
function material(kind) {
  if (!materials.has(kind)) {
    const m = new T.MeshLambertMaterial({ vertexColors:true })
    m.name='architecture-'+kind
    if (kind==='glass') {
      m.map=m.emissiveMap=tile('glass')
      m.userData.lit=true
    } else if (kind!=='plain') m.map=tile(kind)
    materials.set(kind,m)
  }
  return materials.get(kind)
}
function color(c) {
  if (!colors.has(c)) colors.set(c,new T.Color(c))
  return colors.get(c)
}

const up=new T.Vector3(0,1,0), right=new T.Vector3(1,0,0)
const uvRect=(w,h) => [[0,0],[w,0],[w,h],[0,h]]
const scale={plaster:3,stone:1.44,timber:2.32,shingle:2.2}

// Coordinates in metres. Local +Z is always the outside of a façade.
// Build into a handful of indexed material batches, not a mesh per brick.
export class Craft {
  constructor(parts=new Map(),matrix=new T.Matrix4()) {
    this.parts=parts
    this.matrix=matrix
  }
  at(x,y,z,ry=0,rx=0,rz=0) {
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ'))
    m.setPosition(x,y,z)
    return new Craft(this.parts,this.matrix.clone().multiply(m))
  }
  face(points,tint,kind='plain',uv) {
    if (!this.parts.has(kind)) this.parts.set(kind,{position:[],normal:[],color:[],uv:[],index:[]})
    const all=this.parts.get(kind), start=all.position.length/3, c=color(tint)
    const p=points.map(v=>new T.Vector3(...v).applyMatrix4(this.matrix))
    const e1=new T.Vector3().subVectors(p[1],p[0]),e2=new T.Vector3().subVectors(p[2],p[0])
    const normal=e1.cross(e2).normalize()
    if (normal.lengthSq()===0) return
    const repeat=scale[kind]||1
    uv ??= kind==='glass'?uvRect(1,1):uvRect(p[0].distanceTo(p[1])/repeat,p[0].distanceTo(p.at(-1))/repeat)
    for (let i=0;i<p.length;i++) {
      all.position.push(p[i].x,p[i].y,p[i].z)
      all.normal.push(normal.x,normal.y,normal.z)
      all.color.push(c.r,c.g,c.b)
      all.uv.push(...uv[i])
      if (i>=2) all.index.push(start,start+i-1,start+i)
    }
  }
  // Flat inlays on signs and fascia are quads, not a cuboid per pixel.
  inlay(x,y,z,w,h,tint) {
    const a=w/2,b=h/2
    this.face([[x-a,y-b,z],[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z]],tint)
  }
  box(x,y,z,w,h,d,tint,kind='plain') {
    const l=x-w/2, r=x+w/2, b=y-h/2, t=y+h/2, n=z-d/2, f=z+d/2
    const a=[l,b,f],c=[r,b,f],e=[r,t,f],g=[l,t,f]
    const A=[l,b,n],C=[r,b,n],E=[r,t,n],G=[l,t,n]
    const vertical=kind==='timber' && h>Math.max(w,d)
    this.face(vertical?[c,e,g,a]:[a,c,e,g],tint,kind)
    this.face(vertical?[A,G,E,C]:[C,A,G,E],tint,kind)
    this.face(vertical?[C,E,e,c]:[c,C,E,e],tint,kind)
    this.face(vertical?[a,g,G,A]:[A,a,g,G],tint,kind)
    this.face([g,e,E,G],tint,kind)
    this.face([A,C,c,a],tint,kind)
  }
  beam(a,b,w,d,tint,kind='plain') {
    const u=new T.Vector3(...a),v=new T.Vector3(...b)
    const x=v.clone().sub(u).normalize()
    const z=new T.Vector3().crossVectors(x,Math.abs(x.y)>.99 ? right : up).normalize()
    const y=new T.Vector3().crossVectors(z,x)
    const m=new T.Matrix4().makeBasis(x,y,z).setPosition(u.clone().lerp(v,.5))
    new Craft(this.parts,this.matrix.clone().multiply(m)).box(0,0,0,u.distanceTo(v),w,d,tint,kind)
  }
  cylinder(x,y,z,bottom,top,height,tint,n=10,kind='plain') {
    const lower=[],upper=[]
    for(let i=0;i<n;i++){
      const a=(i+.5)*Math.PI*2/n, s=Math.sin(a), c=Math.cos(a)
      lower.push([x+bottom*s,y-height/2,z+bottom*c])
      upper.push([x+top*s,y+height/2,z+top*c])
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      if (!bottom) this.face([lower[i],upper[j],upper[i]],tint,kind)
      else this.face(top?[lower[i],lower[j],upper[j],upper[i]]:[lower[i],lower[j],upper[i]],tint,kind)
    }
    if (bottom) this.face(lower.reverse(),tint,'plain',lower.map(()=>[0,0]))
    if (top) this.face(upper,tint,'plain',upper.map(()=>[0,0]))
  }
  finish(id) {
    const group=new T.Group()
    group.name=id
    for (const [kind,part] of this.parts) {
      const geometry=new T.BufferGeometry()
      for (const key of ['position','color','normal','uv']) {
        geometry.setAttribute(key,new T.Float32BufferAttribute(part[key],key==='uv'?2:3))
      }
      geometry.setIndex(part.index)
      const mesh=new T.Mesh(geometry,material(kind))
      mesh.name=id+'-'+kind
      mesh.castShadow=mesh.receiveShadow=true
      group.add(mesh)
    }
    return group
  }
}
