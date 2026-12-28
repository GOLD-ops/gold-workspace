import { box, drum, gem, group, rod, solid, lantern, wood, ink, beam, brass, gold, cream, sides } from './parts.js'

export function bridge(g) {
  const top = x => .62*(1-(x/4.5)**2)
  // The end cuts are vertical, so adjoining slats meet on the same arc.
  for (let i=0; i<24; i++) {
    const a = -4.5+i*.375, b = a+.375
    const deck = (x,h) => [[x,top(x)+h,-1.75],[x,top(x)+h,1.75]]
    const layer = h => [...deck(a,h),...deck(b,h).reverse()]
    solid(g,[wood[2],wood[3],0xf0b35d,0xe4a157][i%4],layer(-.155),layer(0))
    box(g,beam,a,top(a)+.002,0,.013,.008,3.5)
    const x = a+.1875
    for (const side of sides) {
      box(g,beam,x,top(x)+.003,side*1.33,.048,.01,.048)
      if ((i+side)%3===0) box(g,wood[1],x+.045,top(x+.045)+.003,side*.55,.025,.007,.63)
    }
  }
  for (const s of sides) {
    const z = s*1.58
    for (let i=0;i<12;i++) {
      const a = -4.5+i*.75, b = a+.75
      for (const [h,w,d,c] of [[-.23,.24,.21,beam],[.56,.092,.1,wood[0]],[.92,.14,.16,wood[1]],[.983,.034,.16,wood[3]]]) {
        rod(g,c,[a,top(a)+h,z],[b,top(b)+h,z],w,d)
      }
      if (i%3!==0) box(g,wood[0],a,top(a)+.27,z,.078,.57,.084)
    }
    for (const x of [-4.34,-2.25,0,2.25,4.34]) {
      const y = top(x)
      box(g,wood[0],x,y+.455,z,.225,1.19,.23)
      box(g,wood[2],x-.045,y+.45,z+.117*s,.06,.83,.007)
      box(g,ink,x,y+.04,z,.254,.105,.254)
      box(g,beam,x,y+1.063,z,.278,.078,.28)
      box(g,brass,x,y+1.123,z,.265,.06,.265)
      gem(g,gold,x,y+1.236,z,.175,.152,.175)
    }
    for (const x of [-2.25,2.25]) {
      const seat = top(x)-.17
      box(g,beam,x,(seat-1.25)/2,z,.295,seat+1.25,.29)
      box(g,ink,x,-.39,z,.33,.11,.33)
      for (const dx of sides) {
        rod(g,wood[0],[x,-.25,z],[x+dx*.72,top(x+dx*.72)-.24,z],.135,.145)
      }
    }
  }
  for (const x of [-2.25,2.25]) box(g,beam,x,top(x)-.27,0,.31,.24,3.48)
}

export function bench(g) {
  // Each wooden seat is a wedge; the empty center leaves 2.2m for the tree.
  const count = 24, arc = Math.PI*2/count
  for (let i=0; i<count; i++) {
    const theta = i*arc
    const segment = group(g)
    segment.rotation.y = theta
    const plank = (color,r1,r2,base,height) => {
      const side = (r,sign,h) => [r*Math.sin(arc/2-.004)*sign,h,r*Math.cos(arc/2-.004)]
      const rim = h=>[side(r1,-1,h),side(r1,1,h),side(r2,1,h),side(r2,-1,h)]
      solid(segment,color,rim(base),rim(base+height))
    }
    plank(i%2?wood[1]:wood[0],1.125,2.06,.345,.083)
    plank([wood[3],0xeaa961,0xd88945,0xf0ad58][i%4],1.13,2.1,.428,.107)
    plank(i%2?wood[0]:wood[1],1.115,1.26,.53,.32)
    plank(wood[2],1.1,1.29,.85,.055)
    box(segment,beam,0,.54,1.96,.033,.011,.033)
    if (i%2===0) {
      for (const r of [1.29,1.88]) box(segment,beam,0,.183,r,.159,.366,.176)
      box(segment,wood[0],0,.295,1.57,.163,.115,.83)
    }
  }
}

export function fence(g) {
  for (const y of [.27,.68]) {
    box(g,wood[0],0,y,-.035,3,.15,.11)
    box(g,wood[2],0,y+.074,-.035,3,.019,.119)
  }
  for (const x of [-1.37,0,1.37]) {
    const h = x===0 ? 1.04 : .98
    box(g,beam,x,h/2,.018,.175,h,.19)
    box(g,wood[1],x,.47,.114,.149,.88,.015)
    box(g,wood[3],x,h,.018,.18,.045,.2)
    for (const y of [.27,.68]) box(g,ink,x,y,.132,.045,.045,.026)
  }
}

export function lamp(g) {
  drum(g,0x847177,0,.1,0,.285,.2,.96)
  drum(g,0xd7b898,0,.26,0,.26,.15,.86)
  box(g,beam,0,1.55,0,.186,2.57,.186)
  box(g,wood[1],-.022,1.54,.091,.078,2.38,.016)
  for (const y of [.39,2.66]) {
    box(g,ink,0,y,0,.23,.14,.23)
    box(g,gold,0,y+.03,0,.234,.032,.234)
  }
  rod(g,wood[0],[0,2.07,0],[.636,2.68,0],.11)
  box(g,wood[1],.38,2.732,0,1.3,.115,.15)
  box(g,brass,.99,2.732,0,.09,.135,.17)
  drum(g,brass,0,2.89,0,.172,.14,.45)
  gem(g,gold,0,3.013,0,.084)
  lantern(g,.827,2.686,0,.935)
}

export function boat(g) {
  // Cross sections run from the flat transom to the upturned bow. Keep
  // both sides of the hull solid so the inside stays visible from above.
  const hull = [[-1.66,.34,.517],[-1.2,.556,.455],[-.36,.67,.434],
    [.56,.63,.457],[1.19,.452,.526],[1.52,.258,.609],[1.79,.049,.71]]
  for (let i=1;i<hull.length;i++) {
    const a = hull[i-1], b = hull[i]
    function cut([x,r,h],s,level,t) {
      const width = r*(.727+level*.273)
      return [x,h*level,s*(width+t)]
    }
    for (const s of sides) {
      for (const [level,next,inside,outside,c] of [
        [0,.37,-.055,0,beam],[.37,.68,-.057,.01,wood[1]],[.68,1,-.06,.018,wood[0]],
        [.95,1.089,-.066,.038,wood[3]],
      ]) {
        const frame = section => [
          cut(section,s,level,inside),cut(section,s,level,outside),
          cut(section,s,next,outside),cut(section,s,next,inside),
        ]
        solid(g,c,frame(a),frame(b))
      }
    }
    const floor = y => [cut(a,-1,y,0),cut(a,1,y,0),cut(b,1,y,0),cut(b,-1,y,0)]
    solid(g,i%2?0x844332:0x9f5637,floor(0),floor(.23))
  }
  box(g,beam,-1.64,.25,0,.067,.5,.55)
  box(g,wood[2],-1.64,.523,0,.089,.07,.697)
  box(g,wood[0],1.76,.363,0,.094,.72,.112)
  for (const [x,w] of [[-1.11,.98],[-.145,1.205],[.91,.96]]) {
    box(g,wood[2],x,.358,0,.294,.07,w)
    for (const s of sides) box(g,ink,x,.397,s*(w/2-.083),.032,.01,.032)
  }
  const oar = group(g,0,.46,0)
  oar.rotation.y = -.248
  box(oar,cream,-.047,0,0,2.27,.056,.055)
  box(oar,wood[1],1.06,0,0,.592,.058,.21)
  box(oar,brass,.817,0,0,.061,.07,.21)
}
