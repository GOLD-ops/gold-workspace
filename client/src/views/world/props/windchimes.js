import * as T from 'three'
import { box, chime, drum, gem, group, lantern, part, rod, solid, beam, ink, wood, gold, brass, leaf, sides, cream } from './parts.js'

// Paint the three characters on the timber as pixel strokes. They use the
// same opaque batching path as the rest of the woodwork, without a font atlas.
const glyphs = [
  [
    '..###########..',
    '..##.......##..',
    '..##.......##..',
    '..##....##.##..',
    '..###...##.##..',
    '..##.#.##..##..',
    '..##..##...##..',
    '..##..##...##..',
    '..##.####..##..',
    '..####..##.##..',
    '..###....####..',
    '.####.....###.#',
    '.##.........###',
    '##...........##',
  ],[
    '..##.....##....',
    '.##.....####...',
    '.#####..#..##..',
    '##.....#....##.',
    '#.....#..#...##',
    '.####...###...#',
    '..##......##...',
    '..##..########.',
    '######......##.',
    '..##.......##..',
    '..##...##.##...',
    '..####..###....',
    '..##.....###...',
    '..#........##..',
  ],[
    '..##...#.......',
    '.##..#####.####',
    '##.....#.......',
    '#..#...#.......',
    '..#.######.....',
    '.##....#..#####',
    '###....#....##.',
    '#.#..#####..##.',
    '..#....#....##.',
    '..#....#....##.',
    '..#....####.##.',
    '..#######...##.',
    '..###.......##.',
    '..#.......###..',
  ],
]
let letters
function inscription(g,x,y,z,width) {
  if (!letters) {
    const vertices = []
    glyphs.forEach((glyph,i)=>glyph.forEach((line,r)=>{
      for (const run of line.matchAll(/#+/g)) {
        const left = i*17+run.index-24.5, right = left+run[0].length
        const bottom = 6-r, top = bottom+1
        vertices.push(left,bottom,0, right,bottom,0, right,top,0,
          left,bottom,0, right,top,0, left,top,0)
      }
    }))
    letters = new T.BufferGeometry()
    letters.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    letters.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(vertices.length*2/3),2))
    letters.computeVertexNormals()
  }
  const scale = width/49
  part(g,letters,0x431f29,x,y,z,scale,scale,1)
}

const lavender = [0x7544bc,0x9963e7,0xc087ff,0xe7baff,0xffdeff]
function raceme(g,x,y,z,length,seed) {
  const n = Math.ceil(length/.15)
  for (let j=0;j<n;j++) {
    const t = j/n, a = seed+j*2.4, r = .14-.084*t
    const u = x+.05*Math.cos(a), v = y-j*length/n
    const petal = gem(g,lavender[(j+seed)%3],u,v,z,r,r*1.28,r)
    petal.rotation.z = a
    gem(g,lavender[3+(j+seed)%2],u+r*.52,v+.04,z+Math.sign(z)*.55*r,r*.68,r*.85,r*.59)
  }
}

function canopy(g) {
  for (let i=0;i<19;i++) {
    const x = (i-9)*.288
    const y = 3.865+.026*Math.sin(i*2.11)
    gem(g,leaf[i%3],x,y-.06,0,.358,.17,.56)
    for (const s of sides) {
      const clump = gem(g,leaf[1+(i+(s+1)/2)%3],x,y,s*.36,.264,.124,.21)
      clump.rotation.z = .24*Math.cos(i*5.1)
      if (Math.abs(x)>1.6) {
        raceme(g,x,y-.019,s*.485,.29+(i*7%5)*.127+Math.abs(x-1.6*Math.sign(x))*.74,i)
      } else if (i%2===0) {
        gem(g,lavender[2],x,y-.012,s*.45,.108,.085,.094)
        gem(g,lavender[4],x+.087,y+.016,s*.512,.068)
      }
    }
  }
  for (const s of sides) {
    for (const side of sides) raceme(g,s*2.746,3.72,side*.14,1.465,5)
    for (let j=0;j<14;j++) {
      const a = j*.73
      const sprig = gem(g,leaf[1+j%3],s*(2.54+.18*Math.cos(a)),1.18+j*.164,.28*Math.sin(a),.154,.068,.104)
      sprig.rotation.z = Math.sin(a)*.86
    }
  }
}

export function arch(g) {
  for (const z of sides) {
    box(g,wood[0],0,3.263,z*.235,5.59,.18,.164)
    box(g,ink,0,3.672,z*.235,5.716,.211,.216)
  }
  for (const s of sides) {
    const x = s*2.515
    box(g,beam,x,2.2,0,.367,3.14,.368)
    for (const z of sides) {
      box(g,wood[1],x-.03,2.065,.184*z,.16,2.709,.015)
      rod(g,wood[0],[x,2.705,z*.133],[s*1.79,3.39,z*.133],.159,.146)
    }
    for (let i=0;i<3;i++) {
      const w = i===1?.45:.524
      box(g,0x997e77,x,.12+i*.237,0,w,.244,w+.08)
      box(g,[0xc5a18c,0xe6c7a2,0xffddb3][i],x,.127+i*.237,0,w+.009,.212,w+.091)
      for (const z of sides) box(g,0xab8984,x+(i%2?.052:-.073),.125+i*.237,z*(w+.096)/2,.018,.213,.008)
    }
    box(g,ink,x,.78,0,.401,.125,.407)
    box(g,brass,x,.792,0,.418,.048,.419)
    for (const h of [3.255,3.674]) for (const z of sides) {
      gem(g,gold,x,h,z*.349,.059)
    }
  }
  for (let i=-4;i<=4;i++) {
    box(g,wood[0],.655*i,3.766,0,.15,.155,.95)
  }
  for (const s of sides) {
    const plaque = group(g,0,3.46,s*.343)
    if (s<0) plaque.rotation.y = Math.PI
    box(plaque,ink,0,0,0,2.64,.71,.119)
    box(plaque,ink,0,0,0,2.88,.475,.12)
    box(plaque,wood[3],0,0,.067,2.53,.609,.063)
    box(plaque,wood[3],0,0,.065,2.78,.38,.058)
    for (const t of sides) {
      box(plaque,wood[2],t*1.098,.091,.1,.295,.019,.006)
      gem(plaque,brass,t*1.214,0,.112,.044)
    }
    inscription(plaque,0,0,.115,1.732)
  }
  for (let i=-1;i<=1;i++) chime(g,i*1.125,3.204,0,.923,.139+i*.056)
  canopy(g)
}

// The path and the camera face opposite sides of this little shop sign.
export function vacancy(g) {
  box(g,ink,0,1.38,0,1.85,1.35,.19)
  box(g,wood[3],0,1.38,0,1.69,1.19,.24)
  box(g,beam,0,2.33,0,2.68,.17,.45)
  box(g,0x145d60,0,2.69,0,2.8,.15,.16)
  for (const s of sides) {
    const x=s*1.02
    box(g,0xb59986,x,.2,0,.44,.4,.53)
    box(g,wood[0],x,1.34,0,.21,2.1,.24)
    box(g,brass,x,.48,0,.25,.12,.28)
    lantern(g,x,2.26,s*.35,.79)
    for(let i=-3;i<=3;i++) {
      box(g,i%2 ? 0x21918b : 0x57c6aa,i*.39,2.52,s*.29,.39,.13,.69).rotation.x=s*.42
    }
    // A split awning and a bright plus on the hanging double-sided plaque.
    box(g,0x225d54,0,1.35,s*.13,1.14,.84,.04)
    for(let i=-2;i<=2;i++)box(g,i%2 ? cream : 0xe4694d,i*.25,1.77,s*.19,.25,.24,.14)
    box(g,cream,0,1.29,s*.16,.46,.14,.04)
    box(g,cream,0,1.29,s*.16,.14,.46,.04)
  }
}

export function sign(g) {
  box(g,beam,0,1.55,0,.216,3.1,.217)
  box(g,wood[1],-.034,1.53,.11,.093,2.92,.018)
  drum(g,0xb59986,0,.142,0,.231,.28,.94)
  for (const h of [.34,2.976]) {
    box(g,ink,0,h,0,.251,.123,.253)
    box(g,gold,0,h,0,.259,.041,.261)
  }
  gem(g,gold,0,3.168,0,.173,.202,.166)
  rod(g,wood[1],[0,2.79,0],[.808,3.052,0],.135)
  rod(g,wood[1],[.75,3.044,0],[1.145,2.93,0],.135)
  rod(g,beam,[0,2.216,0],[.571,2.972,0],.091)
  gem(g,brass,1.112,2.916,0,.11)
  chime(g,1.112,2.894,0,.954,.118)
  const shape = (color,x,y,w,h,d) => {
    const side = z=>[[x,y-h/2,z],[x+w-.238,y-h/2,z],[x+w,y,z],[x+w-.238,y+h/2,z],[x,y+h/2,z]]
    solid(g,color,side(-d),side(d))
  }
  shape(ink,.041,1.21,1.835,.603,.081)
  shape(wood[3],.118,1.21,1.676,.502,.089)
  inscription(g,.843,1.21,.1,1.166)
  for (let i=0;i<3;i++) {
    const x = .396+i*.434
    const point = z=>[[x-.194,.841,z],[x,.551+(i%2?-.066:0),z],[x+.194,.841,z]]
    solid(g,[0xfe768a,0xffcc3e,0xfa927a][i],point(-.019),point(.019))
  }
  box(g,beam,.84,.878,0,1.46,.055,.048)
  for (let i=0;i<13;i++) {
    const a = i*.871
    gem(g,leaf[i%3],.121*Math.cos(a),.475+.192*i,.137*Math.sin(a),.148,.074,.091).rotation.z = a
  }
  for (let i=0;i<3;i++) raceme(g,-.213+i*.13,2.789+.071*i,.13,1.016-.217*i,i)
}
