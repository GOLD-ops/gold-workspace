import {arch,both,bookIcon,door,gold,pot,vine,windowFrame} from './details.js'

const granite=0xc4adbb, marble=0xffe7d5, purple=0x604979, plum=0x453657
const violet=0x8972b1,slate=0x464471,brass=0xce842f

function pilaster(p) {
  p.box(0,2.017,.082,.307,3.91,.208,granite,'stone')
  p.box(0,1.961,.189,.173,3.11,.097,marble)
  for (const y of [.294,3.723]){
    p.box(0,y,.151,.492,.249,.319,marble)
    p.box(0,y+.132,.176,.525,.066,.357,gold)
    p.box(0,y-.126,.132,.453,.106,.235,granite)
  }
}
function dormer(p) {
  p.box(0,.564,-.45,1.072,1.127,1.028,granite,'stone')
  windowFrame(p.at(0,.106,.049),.664,.826,{round:true,frame:purple})
  p.box(0,.023,.115,1.274,.119,.41,marble)
  for (const s of both) {
    p.box(s*.493,.508,.113,.138,1.088,.238,marble)
    p.beam([s*.702,1.026,.101],[0,1.562,.101],.169,.27,marble)
    p.beam([s*.68,1.126,.096],[0,1.647,.096],.108,.31,purple)
  }
  p.face([[-.584,1.125,.059],[.584,1.125,.059],[0,1.569,.059]],marble)
  for(const s of both) {
    const slope=p.at(0,1.627,.028,s*Math.PI/2)
    const left=s<0?-.899:-.046,right=s<0?.046:.899
    slope.face([[left,-.525,.714],[right,-.525,.714],[right,0,0],[left,0,0]],slate,'shingle')
  }
  p.at(0,1.498,.287,0,0,Math.PI/4).box(0,0,0,.214,.214,.105,gold)
}
function mansard(p) {
  p.box(0,4.065,0,8.038,.243,5.916,granite,'stone')
  p.box(0,4.225,0,8.276,.134,6.151,marble)
  const top=6.217,bottom=4.281
  for(let i=0;i<4;i++) {
    const q=p.at(0,0,0,i*Math.PI/2)
    const x=i%2?3.032:4.106,z=i%2?4.106:3.032
    const a=x-.813,b=z-.813
    const tiles=i%2?3:4
    q.face([[-x,bottom,z],[x,bottom,z],[a,top,b],[-a,top,b]],violet,'shingle',[[0,0],[tiles,0],[tiles-.32,1.246],[.32,1.246]])
    q.beam([-x,bottom,z],[-a,top,b],.143,.14,slate)
    for(const s of both) dormer(q.at(s*x*.541,4.425,z-.033))
    if(i%2===0) {
      dormer(q.at(0,4.66,z-.018))
      for(const s of both) {
        q.box(s*.774,4.78,z-.5,.154,.931,1.141,marble)
        q.beam([s*.914,5.177,z+.055],[0,6.033,z+.055],.149,.173,granite)
      }
    }
    // Delicate railing crowning the roof terrace.
    q.box(0,top+.473,b-.094,2*a-.154,.062,.078,gold)
    const count=i%2?8:11
    for(let j=0;j<count;j++) {
      const pos=(a-.103)*(j*2/count-1)
      q.box(pos,top+.279,b-.095,.066,.429,.062,marble)
      if(j%3===0) q.cylinder(pos,top+.546,b-.095,.103,.042,.123,gold,6)
    }
  }
  p.box(0,top,0,6.707,.143,4.562,marble)
  p.box(0,top+.075,0,6.523,.077,4.391,slate)
}

// Articulated brass telescope over a segmented hemispherical copper dome.
function observatory(p) {
  p.cylinder(0,.48,0,1.323,1.323,1.041,marble,16)
  p.cylinder(0,.116,0,1.395,1.395,.151,granite,16)
  p.cylinder(0,1.026,0,1.434,1.434,.174,slate,16)
  p.cylinder(0,1.087,0,1.457,1.457,.076,gold,16)
  for(let i=0;i<8;i++){
    const q=p.at(0,.282,0,i*Math.PI/4)
    q.box(0,.218,1.314,.435,.478,.08,purple)
    q.box(0,.216,1.361,.322,.433,.06,0xffdb89,'glass')
    q.box(0,.218,1.402,.043,.488,.038,slate)
    q.box(0,.326,1.411,.367,.041,.036,slate)
    q.box(0,-.031,1.346,.52,.061,.182,marble)
    q.box(.441,.303,1.246,.081,.757,.105,granite)
  }
  const sphere=p.at(0,1.12,0,.699),r=1.232
  const surface=(i,j,extra=0)=>{
    const a=i*Math.PI/12,b=j*Math.PI/12
    const rho=(r+extra)*Math.cos(b)
    return [Math.sin(a)*rho,(r+extra)*Math.sin(b),Math.cos(a)*rho]
  }
  for(let i=-12;i<12;i++) {
    const slot=i===-1 || i===0
    for(let j=0;j<6;j++) {
      const tint=slot?plum:i%3===0?0xd3cbe1:0xffe8dd
      const pts=[surface(i,j),surface(i+1,j),surface(i+1,j+1)]
      if(j<5) pts.push(surface(i,j+1))
      sphere.face(pts,tint)
      if(i%3===0&&!slot || i===-1 || i===1) {
        sphere.beam(surface(i,j,.028),surface(i,j+1,.028),.047,.055,purple)
      }
    }
  }
  const scope=sphere.at(0,.201,0,0,Math.PI/2-.321)
  scope.cylinder(0,1.592,0,.147,.197,1.576,plum,12)
  scope.cylinder(0,2.434,0,.219,.279,1.319,0xfaab36,12)
  for(const [y,r] of [[1.209,.234],[1.738,.273],[2.017,.257],[2.837,.319],[3.111,.323]]){
    scope.cylinder(0,y,0,r,r,.124,y===2.837?brass:gold,12)
  }
  scope.cylinder(0,3.191,0,.273,.273,.047,plum,12)
  scope.cylinder(0,3.224,0,.201,.197,.025,0x3b7391,12)
  scope.cylinder(.054,3.242,.031,.071,.07,.02,0xbeeaf1,8)
}

function laurels(p) {
  for(const s of both) {
    const pt=t=>[s*(.604+.817*Math.sin(t)),.064-.669*Math.cos(t),.039]
    for(let j=0;j<5;j++) {
      const a=.274*j,[x,y]=pt(a+.138)
      p.beam(pt(a),pt(a+.274),.046,.063,brass)
      for(const k of both) {
        p.at(x,y,.098,0,0,s*(a+.666*k)).box(.086*s,.003,0,.206,.107,.087,gold)
      }
    }
  }
}

export function library(p) {
  p.box(0,2,0,7.677,4,5.417,0xffead4,'stone')
  p.box(0,.244,0,7.907,.484,5.586,granite,'stone')
  p.box(0,.531,0,7.984,.124,5.681,marble)
  for(let i=0;i<4;i++) {
    const q=p.at(0,0,0,i*Math.PI/2)
    const z=i%2?3.838:2.71,w=i%2?2.71:3.838
    const wall=q.at(0,0,z)
    for(const s of both) {
      pilaster(wall.at(s*(w-.197),0,0))
      if(i%2===0) pilaster(wall.at(s*1.33,0,0))
      const x=i%2?1.276:2.452
      const shelf=wall.at(s*x,.832,.074)
      windowFrame(shelf,1.56,1.826,{round:true,books:true,frame:plum})
      arch(shelf,0,1.826,.16,.897,.148,.213,marble)
      shelf.box(0,2.716,.24,.176,.284,.219,granite)
      shelf.box(0,2.824,.264,.229,.103,.184,gold)
      if(i%2===0) vine(wall.at(s*3.373,3.868,.352),8,3)
    }
    if(i%2) pilaster(wall)
    else if(i===0) {
      door(wall,{wide:true,frame:plum,color:0xa86534})
      arch(wall,0,2.399,.124,1.139,.169,.275,granite)
      wall.box(0,4.028,.339,1.917,1.053,.215,plum)
      wall.box(0,4.049,.458,1.806,.966,.063,brass)
      wall.box(0,4.058,.498,1.715,.885,.065,slate)
      bookIcon(wall.at(0,4.073,.574),1.106)
      laurels(wall.at(0,3.987,.495))
      for(const s of both) {
        wall.box(s*1.406,.258,.392,.694,.518,.702,granite,'stone')
        wall.box(s*1.406,.538,.392,.811,.112,.791,marble)
        pot(wall.at(s*1.406,.589,.392),1)
      }
    } else {
      windowFrame(wall.at(0,.837,0),1.568,1.876,{frame:plum,round:true})
    }
  }
  mansard(p)
  observatory(p.at(1.311,6.23,-.486))
  return 0
}
