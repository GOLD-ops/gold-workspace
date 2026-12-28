import {both,door,disc,lantern,ivory,gold,edge,wood} from './details.js'

const red=0xb12d2a, vermilion=0xe24a2d, lacquer=0x771f29
const jade=0x286c69, blue=0x145368, tile=0x3d9390, ink=0x23384b
const marble=0xe7d6c7
const half=Math.PI/2

// A curved hip roof. Each slope is sampled between a slightly concave
// skirt and a rectangular upper edge (a ridge for the top roof).
function sweepingRoof(p,width,depth,topW,topD,y,rise,turn) {
  for(let side=0;side<4;side++) {
    const q=p.at(0,0,0,side*Math.PI/2)
    const w=side%2?depth:width, d=side%2?width:depth
    const a=side%2?topD:topW, b=side%2?topW:topD
    const cols=Math.ceil(w/.24),rows=4
    function point(i,j,offset=0){
      const s=i*2/cols-1,t=j/rows
      const lift=turn*Math.pow(s,6)*Math.pow(1-t,1.6)
      return [s*(w+(a-w)*t),y+rise*(t*.286+t*t*.714)+lift+offset,d+(b-d)*t]
    }
    for(let i=0;i<cols;i++){
      for(let j=0;j<rows;j++){
        const l=point(i,j),r=point(i+1,j),L=point(i,j+1),R=point(i+1,j+1)
        const u=i/4,v=j/4
        q.face([l,r,R,L],i%3===0?tile:0x398a85,'shingle',[[u,v],[u+.25,v],[u+.25,v+.25],[u,v+.25]])
        q.face([point(i,j,-.135),point(i,j+1,-.135),point(i+1,j+1,-.135),point(i+1,j,-.135)],ink)
        if(i%2===0) q.beam(point(i,j,.042),point(i,j+1,.042),i===0?.129:.074,i===0?.132:.089,i===0?gold:jade)
      }
      const l=point(i,0),r=point(i+1,0)
      q.beam(point(i,0,-.11),point(i+1,0,-.11),.213,.194,ink)
      q.beam(point(i,0,-.196),point(i+1,0,-.196),.038,.205,red)
      q.beam(l,r,.052,.113,0x68a895)
      q.at(l[0],l[1]-.048,d+.117,0,0,Math.PI/4).inlay(0,0,0,.149,.149,blue)
      q.inlay(l[0],l[1]-.047,d+.128,.064,.064,i%4===0?gold:tile)
    }
    // Turn the corner rib upwards at the end, like the hooked profile
    // of a glazed roof finial. Each corner belongs to just one slope.
    const tip=point(0,0,.056)
    q.beam(tip,[-w-.113,tip[1]+.191,d+.107],.122,.114,gold)
    q.cylinder(-w-.113,tip[1]+.246,d+.107,.113,.026,.185,gold,8)
  }
}

function column(p) {
  p.box(0,.498,0,.476,.23,.476,marble)
  p.cylinder(0,.713,0,.249,.186,.21,ivory)
  p.cylinder(0,2.068,0,.176,.16,2.678,red,12)
  for(const y of [.814,.934,3.056,3.174]) p.cylinder(0,y,0,.187,.187,.059,gold,12)
  for(let i=0;i<3;i++) {
    p.box(0,3.288+i*.146,0,.479+i*.269,.144,.397+i*.128,[blue,red,jade][i])
    for(const s of both) p.box(s*(.151+i*.125),3.286+i*.149,.218+i*.055,.083,.11,.076,gold)
  }
}
function lattice(p,w) {
  p.box(0,1.892,.062,w+.223,1.96,.131,lacquer)
  p.box(0,1.967,.156,w,1.648,.066,0xffdead,'glass')
  p.box(0,1.005,.206,w+.236,.157,.194,gold)
  p.box(0,2.869,.181,w+.257,.153,.198,vermilion)
  const n=Math.max(4,Math.round(w/.272))
  for(let j=0;j<=n;j++) p.box(w*(j/n-.5),1.972,.216,.065,1.661,.087,edge)
  for(const y of [1.184,1.417,2.536,2.784]) p.box(0,y,.218,w+.123,.057,.091,edge)
  p.at(0,1.977,.262,0,0,Math.PI*.25).box(0,0,0,.489,.489,.09,red)
  disc(p,0,1.977,.333,.147,gold,.079,8)
  disc(p,0,1.977,.378,.071,jade,.042,8)
}
function stoneRail(p,start,end,spans) {
  const x=(start+end)/2,w=end-start
  for(const y of [.589,.943]) p.box(x,y,0,w,.09,.123,marble)
  for(let j=0;j<=spans;j++) {
    const x=start+w*j/spans
    p.box(x,.794,0,.168,.808,.165,marble)
    p.box(x,1.151,0,.224,.083,.214,ivory)
    p.cylinder(x,1.242,0,.092,.06,.114,marble,6)
  }
}
function scroll(p) {
  p.box(0,0,0,2.796,.811,.144,edge)
  p.box(0,0,.077,2.674,.704,.083,gold)
  p.box(0,0,.123,2.541,.596,.086,blue)
  for(const s of both) {
    p.at(s*.92,0,.176,0,0,Math.PI/4).box(0,0,0,.197,.197,.055,gold)
    p.cylinder(s*.487,0,.197,.081,.081,.799,0xe19f42,8)
  }
  p.box(0,0,.19,.957,.565,.073,ivory)
  for(const x of [-.256,-.139,.006,.193]) p.box(x,.079,.24,.043,.252,.032,wood)
  p.beam([.103,-.266,.267],[.669,.384,.267],.086,.071,0x432336)
  p.beam([.058,-.323,.267],[.217,-.14,.267],.101,.076,gold)
}

export function academy(p) {
  p.box(0,.193,0,7.958,.393,5.712,marble,'stone')
  p.box(0,.364,0,8.062,.106,5.84,0xffdfbb)
  p.box(0,2.016,0,6.371,3.209,4.472,red,'timber')
  p.box(0,3.563,0,7.414,.602,5.175,lacquer)
  p.box(0,4.023,0,6.326,.525,4.013,ink)
  for(let side=0;side<4;side++) {
    const q=p.at(0,0,0,side*Math.PI/2)
    const w=side%2?2.236:3.186,d=side%2?3.186:2.236
    const wall=q.at(0,0,d)
    for(const s of both) lattice(wall.at(s*w*.669,0,0),side%2?.899:1.357)
    if(side===0) {
      door(wall,{color:vermilion,frame:edge,wide:true,round:false})
      wall.box(0,.245,.929,2.545,.193,.429,marble,'stone')
      wall.box(0,.076,1.052,2.818,.149,.41,marble,'stone')
    } else lattice(wall,side%2?1.044:1.59)
    wall.box(0,.658,.095,2*w,.128,.184,lacquer)
    wall.box(0,.817,.098,2*w,.067,.195,gold)
    q.box(0,3.107,d+.097,w*2+.173,.231,.262,wood,'timber')
    q.box(0,3.118,d+.228,w*2+.19,.077,.045,gold)
    const x=side%2?2.49:3.47,z=side%2?3.47:2.49
    column(q.at(-x,0,z))
    for(const s of both) column(q.at(s*x*.388,0,z))
    if(side===0) {
      for(const s of both) stoneRail(q.at(0,0,2.807),s*2.52-1.358,s*2.52+1.358,2)
      scroll(q.at(0,3.212,2.872))
    } else stoneRail(q.at(0,0,side%2?3.91:2.807),side%2?-2.77:-3.77,side%2?2.77:3.77,5)
    // Suspended lanterns under the upturned end rafters.
    if(side%2===0) for(const s of both) {
      lantern(q.at(s*2.606,3.026,3.048),true)
      q.box(s*2.606,3.642,3.048,.043,.413,.043,gold)
    }
  }
  sweepingRoof(p,4.268,3.278,2.51,1.635,3.822,1.216,.548)
  p.box(0,5.243,0,5.224,1.382,3.462,red,'timber')
  p.box(0,5.54,0,5.595,.51,3.799,jade)
  for(let j=0;j<4;j++) {
    const q=p.at(0,0,0,j*half)
    const w=j%2?1.943:2.831,d=j%2?2.831:1.943
    for(const y of [5.152,5.79]) q.box(0,y,d,w*2,.106,.176,gold)
    q.box(0,5.487,d-.027,w*2,.553,.156,blue)
    for(let i=-2;i<=2;i++) {
      const x=i*w*.393
      q.box(x-.173*w,5.476,d+.064,.112,.61,.147,red)
      q.at(x,5.488,d+.075,0,0,Math.PI/4).box(0,0,0,.204,.204,.08,gold)
      disc(q,x,5.488,d+.134,.075,0x208d82)
    }
  }
  sweepingRoof(p,3.505,2.443,1.568,.031,6.007,1.362,.591)
  p.box(0,7.421,0,3.176,.169,.256,gold)
  for(const s of both) {
    p.beam([s*1.522,7.411,0],[s*1.796,7.74,0],.166,.155,gold)
    disc(p,s*1.747,7.704,0,.191,gold,.19,8)
    disc(p,s*1.747,7.704,.115,.09,wood,.051,8)
  }
  return 0
}
