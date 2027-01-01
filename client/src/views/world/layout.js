// Metres. +X goes towards Windchime Lane, +Z follows the stream south.
// Everything from picking and collision to the terrain mesh uses this atlas.
// Stable door numbers. Only the public directory determines the tenants.
// Both a flower garden and its replacement shop fit the same fenced plot.
export const shopScale=.85
export const storefronts=[
  ['florist',27.75,10.4,.41],
  ['bookshop',27,-.5,1.39],
  ['tailor',28.5,-10.75,.16],
  ['studio',42.5,-10.25,-.26],
  ['workshop',44,0,-1.37],
  ['arcade',43.75,10.65,-1.25],
  ['parlor',43,24,-2.12],
  ['atelier',27.5,26.5,2.22]
].map((plot,i)=>[...plot,'0'+(i+1)+' 号花园'])
export const plaza=[35.5,10]
export const homes=['homes',-17,22,Math.PI,'住宅区 · 预留地']
export const houses=[
  ['tang-poetry',-18,-9,0,'听雨书院'],
  ['recruitment',-7.5,-9.6,0,'求职事务所'],
  ['literature',7.7,-9.8,0,'星灯文献馆'],
  ['roomie',18.5,-8.6,0,'暖灯合租屋'],
  ...storefronts
]
export const stalls=[
  ['stall0',3.8,14,.63,'刚出炉的面包'],
  ['stall1',1.8,20,1.28,'手作果酱'],
  ['stall2',14.7,13,-.48,'绒兔小铺'],
  ['stall3',18.2,21,-1.18,'今日鲜果'],
  ['stall4',12.9,26,Math.PI,'画里的小镇']
]
export const waypoints={town:[0,0],market:[9,21],street:[33.5,17]}
export const areas={town:'楠栖镇',market:'溪畔集市',street:'风铃街'}
export function district(x,z){
  if(x>23.1)return 'street'
  return z>10.7&&x>river(z)?'market':'town'
}
export const games={boat:[-4.3,1.75],tea:[18.7,-1.4],windows:[14,-4],bells:[-21.5,-3.1],flowers:[-10,2.15],fire:[5.15,5.4]}
export const vacancy=['vacancy',31,20.4,Math.PI,'我也想开店']
export const poles=[['sign',6.35,2.15,0],['arch',22.3,17.9,Math.PI/2],['bench',9.3,16,0],vacancy,homes]
export const lamps=[[-23,-1],[-12.6,-3.5],[-5,-3.1],[4.8,-3],[19.2,1.8],[6,8.3],[15,8.9],[2,24.5],[17.5,25.6],[25.2,20.3],[30.1,5.3],[33,-4.25],[40.8,5.65],[40.3,15.4],[36.4,25.8],[-13.8,22.45]]
export const fences=[[-20,2.8],[-17,2.8],[-14,2.8],[-5,4.9],[16,3.2],[19,3.2],[4.8,27.7],[7.8,27.7],[10.8,27.7],[25.9,21.45],[-20.8,22],[-24,22]]
export const roads=[
  [1.53,[[-27,.5],[-20,-.4],[-14,.45],[-8,.3],[-4,0],[4,0],[10,-.24],[16,.5],[20.7,-.2],[22.2,1],[22.9,3.8],[25.2,4.85],[28.7,5],[34.7,3.2]]],
  [1.15,[[-18,-6],[-16.9,-4],[-17.8,-1.9],[-17.4,0]]],
  [1.2,[[-7,-6.8],[-7.9,-4.9],[-9.3,-2.7],[-8,.2]]],
  [1.2,[[7.7,-7],[6.7,-4],[7,-2],[8,0]]],
  [1.2,[[18,-6],[17.2,-4],[16,-2.3],[17,0]]],
  [1.68,[[12,0],[12.7,3.5],[10.1,6.8],[9,9.3],[10.3,12.4]]],
  [1.14,[[5,0],[4.5,4],[3.4,7.7],[1.6,10.2],[.1,13.5],[.2,16.2],[2.4,17.2]]],
  [1.83,[[17,18.1],[22.3,18],[27.5,17.5],[33.5,17],[35.6,15],[35.5,10]]],
  [1.73,[[35.5,10],[35,4],[36,.4],[34.5,-5.7],[35.5,-10.1]]],
  [1.31,[[31.6,14.7],[29.6,13.6],[29.1,13.3]]],
  [1.5,[[35.8,.5],[33.2,-1],[30.7,-1.6],[30.5,.45]]],
  [1.46,[[29,-7.2],[31,-7.6],[34.6,-5.8],[38,-6.85],[43.4,-6.5]]],
  [1.54,[[35.9,.6],[38.6,1.8],[41,2],[40.5,.3]]],
  [1.5,[[38.7,11],[40.5,11.7],[41.1,13.3]]],
  [1.64,[[33.5,17],[35.4,20.5],[34.4,23.9],[36.1,27.8]]],
  [1.42,[[34.8,22.3],[39.8,22.3],[39.2,24.1]]],
  [1.35,[[34.4,24],[31.7,24],[30.6,24.5],[29.6,22.9]]],
  [1.03,[[-22.6,-.4],[-22.6,4],[-20.4,5.2],[-21,12],[-18.8,17.4],[-17,20.2]]]
]
const segments=roads.flatMap(([r,points])=>points.slice(1).map(([x1,z1],i)=>{
  const [x,z]=points[i], dx=x1-x,dz=z1-z
  return {r,x,z,dx,dz,d:1/(dx*dx+dz*dz)}
}))
export function roadDistance(x,z){
  let min=Math.min(Math.hypot(x-9.5,z-19)-9.6,Math.hypot(x-plaza[0],z-plaza[1])-5)
  for(const s of segments){
    const a=x-s.x,b=z-s.z
    const t=Math.max(0,Math.min(1,(a*s.dx+b*s.dz)*s.d))
    const dist=Math.sqrt((a-t*s.dx)**2+(b-t*s.dz)**2)-s.r
    if(dist<min)min=dist
  }
  return min
}
export function river(z){
  return (z>0?-5.65:2.3)*Math.sin(Math.min(Math.abs(z)/17,1)*Math.PI*.5)**2+Math.sin(z*.29)*.55
}
export const bank=(x,z)=>Math.abs(x-river(z))-(2.65+.33*Math.cos(z*.35))
function ramp(a,b,t){
  const p=Math.max(0,Math.min(1,(t-a)/(b-a)))
  return p*p*(3-2*p)
}
export function elevation(x,z){
  const away=Math.max(0,Math.abs(x-9)-41,Math.abs(z-9)-25)
  return -.55*ramp(0,1,-bank(x,z)+.54)+1.35*ramp(23,26,x)*(1-ramp(2,7,z))
    +Math.min(7,away*.27)*(1+.25*Math.sin(x*.32)+.18*Math.cos(z*.55)) * ramp(0,4,bank(x,z))
}
export const height=(x,z)=>Math.abs(z)<=1.76&&Math.abs(x)<=4.5 ? .62*(1-x*x/20.25) : elevation(x,z)
export function localToWorld([,x,z,angle],dx,dz){
  return [x+dx*Math.cos(angle)+dz*Math.sin(angle),z-dx*Math.sin(angle)+dz*Math.cos(angle)]
}
// Indoor solids, posts and tree trunks are inaccessible. The interiors are
// separate from their thresholds so visitors can line up at the front door.
export function obstacles(){
  const list=[]
  function box(x,z,rx,rz=rx,a=0){
    const c=Math.cos(a),s=Math.sin(a)
    list.push((u,v)=>Math.abs((u-x)*c-(v-z)*s)<rx&&Math.abs((u-x)*s+(v-z)*c)<rz)
  }
  for(const row of houses){
    const [,x,z,a]=row,s=storefronts.includes(row)?shopScale:1
    box(x,z,4.48*s,3.44*s,a)
  }
  box(homes[1],homes[2],1.69,.72)
  list.push((x,z)=>Math.hypot(x-plaza[0],z-plaza[1])<2.06)
  for(const [,x,z,a] of stalls)box(x,z,2,1.54,a)
  box(vacancy[1],vacancy[2],1.56,.73,vacancy[3])
  for(const [x,z] of lamps)box(x,z,.44)
  for(const [x,z] of fences)box(x,z,1.72,.41)
  box(22.3,15.3,.55);box(22.3,20.5,.55);box(poles[0][1]+.9,poles[0][2],1.28,.42)
  list.push((x,z)=>Math.hypot(x-9.3,z-16)<2.43)
  return {box,blocked:(x,z)=>list.some(check=>check(x,z))}
}
