import { bank, roadDistance, obstacles } from './layout.js'

const width=153, length=width*95
const coords=cell=>[cell%width/2-28,Math.floor(cell/width)/2-16]
function cellAt(x,z){
  const u=Math.round((x+28)*2),v=Math.round((z+16)*2)
  return u>=0&&u<width&&v>=0&&v<95 ? v*width+u : -1
}
export function createRoutes(trees=[]){
  const {box,blocked}=obstacles()
  for(const [x,z,r] of trees)box(x,z,r)
  const grid=new Uint8Array(length)
  for(let k=0;k<length;k++){
    const [x,z]=coords(k)
    if(Math.abs(x)<4.65&&Math.abs(z)<=1.23){grid[k]=10;continue}
    if(bank(x,z)<.82||blocked(x,z))continue
    grid[k]=roadDistance(x,z)<0?10:14
    // Prefer open paths around dense crowns, while keeping the shade walkable.
    if(Math.hypot(x-9.3,z-16)<5.2||trees.some(([u,v,r])=>(x-u)**2+(z-v)**2<(r*4.75)**2))grid[k]+=19
  }
  function free(x,z){
    return !!grid[cellAt(x,z)] && !blocked(x,z)
  }
  function nearest(x,z){
    const k=cellAt(x,z)
    if(grid[k])return k
    let best=0,dist=Infinity
    for(let i=0;i<length;i++)if(grid[i]){
      const [u,v]=coords(i)
      const d=(u-x)**2+(v-z)**2
      if(d<dist){dist=d;best=i}
    }
    return best
  }
  const clear=([x,z],[u,v])=>{
    // Sample every grid boundary as well as the actual obstacle shapes.
    // Segments at a shallow angle can otherwise clip a blocked cell corner.
    const dx=u-x,dz=v-z
    for(const [a,b] of [[x,u],[z,v]]){
      const lo=Math.min(a,b),hi=Math.max(a,b)
      for(let edge=Math.floor(lo*2+.5)/2+.25;edge<hi;edge+=.5){
        const t=(edge-a)/(b-a)
        for(const dt of [-1e-7,0,1e-7]){
          if(!grid[cellAt(x+dx*(t+dt),z+dz*(t+dt))])return false
        }
      }
    }
    const steps=Math.ceil(Math.hypot(dx,dz)*32)
    for(let j=1;j<=steps;j++){
      if(!free(x+(u-x)*j/steps,z+(v-z)*j/steps))return false
    }
    return true
  }
  function path(from,end){
    const start=nearest(...from),goal=nearest(...end)
    if(start===goal)return [coords(goal)]
    const [gx,gz]=coords(goal)
    const open=new Map([[start,0]]), prev=new Int32Array(length).fill(-1)
    const score=new Float32Array(length).fill(Infinity)
    score[start]=0
    while(open.size){
      let best=Infinity,k
      for(const [candidate,cost] of open){
        if(cost<best){best=cost;k=candidate}
      }
      if(k===goal){
        const points=[]
        for(let p=k;p!==start;p=prev[p])points.push(coords(p))
        points.reverse()
        const smooth=[]
        for(let i=0;i<points.length;i++){
          const prevPoint=smooth.at(-1)||from
          const until=Math.min(points.length-1,i+9)
          while(i<until&&clear(prevPoint,points[i+1]))i++
          smooth.push(points[i])
        }
        return smooth
      }
      open.delete(k)
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
        const nx=k%width+dx,n=k+dx+width*dz
        if(nx<0||nx>=width||!grid[n]||(!dx&&!dz))continue
        if(dx&&dz&&(!grid[k+dx]||!grid[k+width*dz]))continue
        const cost=score[k]+(dx&&dz?Math.round(grid[n]*1.414):grid[n])
        if(score[n]<=cost)continue
        prev[n]=k
        score[n]=cost
        const [x,z]=coords(n)
        open.set(n,cost+Math.hypot(gx-x,gz-z)*19.75)
      }
    }
    return []
  }
  return {free,nearest,path,coords,clear}
}
