import * as T from 'three'

// Small repeating tiles for bark and foliage, plus cut-out pixel motifs. These
// are built once; all instances share the same textures, including at night.
export function random(seed) {
  let n = seed >>> 0
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n / 4294967296
  }
}

const motifs = {
  sprig: [
    '       bb       ',
    '      bccb      ',
    '  bb  bccb  cb  ',
    ' bccb bac  bccb ',
    '  bccb ab bbab  ',
    '   baaaba aa    ',
    ' cc   aba  bbcc ',
    'bccbba ababbccb ',
    ' baaaa aba  ba  ',
    '      aba       ',
    '    bbaabbbc    ',
    '   bcca abcc    ',
    '   abba  abb    ',
    '    aa   aa     ',
    '       a        ',
    '                ',
  ],
  bloom: [
    '     bcc    ',
    '    bccc    ',
    ' cc bcca bc ',
    'bccbabbabccc',
    ' bccbddabcc ',
    '  babddbaa  ',
    '  abbbbabcc ',
    ' bccaabbbcc ',
    ' bcca bbaa  ',
    ' aba  bca   ',
    '      aba   ',
    '            ',
  ],
}
function pixels(kind) {
  const rand = random(31)
  const sprite = motifs[kind]
  const size = sprite?.length || 64
  const data = new Uint8Array(size * size * 4)
  function put(x,y,v) {
    const i = 4 * (((y+size)%size) * size + (x+size)%size)
    data[i] = data[i+1] = data[i+2] = v
    data[i+3] = v ? 255 : 0
  }
  if (sprite) {
    for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
      const pixel = sprite[size-y-1][x]
      put(x,y,({a:177,b:223,c:255,d:255})[pixel] || 0)
      if (pixel === 'd') {
        const i = (y*size+x)*4
        data[i+1] = 182
        data[i+2] = 65
      }
    }
  } else if (kind === 'bark') {
    // Vertical grain, broken highlights and knots.
    for (let x=0;x<size;x++) for (let y=0;y<size;y++) {
      const s = Math.sin((x + Math.sin(y*.18+x*.15))*1.1)
      put(x,y,195+17*s+rand()*8)
    }
    for (let k=0;k<240;k++) {
      const x = Math.floor(rand()*size), y = Math.floor(rand()*size)
      const shade = rand()<.5 ? 125+rand()*34 : 215+rand()*36
      const len = rand()*13+2
      for (let j=0;j<len;j++) put(x+Math.round(Math.sin((y+j)*.18+x*.15)),y+j,shade)
    }
  } else {
    // Overlapping small leaf clusters. A cool underside and short bright
    // edge remain legible even when a clump only spans a few screen pixels.
    for (let i=0;i<size*size;i++) put(i%size,i>>6,173)
    for (let k=0;k<350;k++) {
      const x = Math.floor(rand()*size), y = Math.floor(rand()*size)
      const v = 182+rand()*54
      const flip = rand()<.5 ? -1 : 1
      const w = 2+Math.floor(rand()*3)
      for (let j=0;j<5;j++) {
        const len = w+(j===2?2:j===0||j===4?-1:1)
        for (let i=0;i<len;i++) {
          put(x+flip*(i+Math.floor(j/2)),y+j,Math.min(255,v+[-42,-12,0,10,24][j]))
        }
      }
    }
  }
  const tex = new T.DataTexture(data,size,size)
  tex.name = 'flora-'+kind
  tex.colorSpace = T.SRGBColorSpace
  if (!sprite) tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.NearestFilter
  tex.minFilter = T.NearestMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}

const materials = new Map()
function material(kind) {
  if (materials.has(kind)) return materials.get(kind)
  const m = new T.MeshLambertMaterial({vertexColors:true})
  m.name = 'flora-'+kind
  if (kind === 'light') {
    m.userData.lit = true
    m.emissive.setHex(0x47220b)
  } else if (kind === 'glass') {
    m.transparent = true
    m.opacity = .52
    m.depthWrite = false
  } else if (kind === 'petal') {
    m.side = T.DoubleSide
  } else if (kind !== 'plain') {
    m.map = pixels(kind)
    if (motifs[kind]) {
      m.alphaTest = .32
      m.side = T.DoubleSide
    }
  }
  materials.set(kind,m)
  return m
}

const uv = [[0,0],[1,0],[1,1],[0,1]]
const colors = new Map()
function color(c) {
  if (c.isColor) return c
  if (!colors.has(c)) colors.set(c,new T.Color(c))
  return colors.get(c)
}

// Indexed vertex batches, not one draw per twig or flower. Each polygon may
// specify either a single colour or individual corner tints.
export class Brush {
  parts = new Map()
  face(kind,verts,tints,coords=uv) {
    if (!this.parts.has(kind)) this.parts.set(kind,{position:[],color:[],uv:[],index:[]})
    const b = this.parts.get(kind), base = b.position.length/3
    for (let i=0;i<verts.length;i++) {
      const p = verts[i], c = color(Array.isArray(tints) ? tints[i] : tints)
      b.position.push(p.x,p.y,p.z)
      b.color.push(c.r,c.g,c.b)
      b.uv.push(...coords[i%coords.length])
      if (i>=2) b.index.push(base,base+i-1,base+i)
    }
  }
  group(name) {
    const group = new T.Group()
    group.name = name
    for (const [kind,b] of this.parts) {
      const g = new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(b.position,3))
      g.setAttribute('color',new T.Float32BufferAttribute(b.color,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2))
      g.setIndex(b.index)
      g.computeVertexNormals()
      g.computeBoundingSphere()
      const mesh = new T.Mesh(g,material(kind))
      mesh.castShadow = mesh.receiveShadow = kind !== 'glass' && kind !== 'light'
      group.add(mesh)
    }
    return group
  }
}
