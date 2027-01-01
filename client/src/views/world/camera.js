import { Box3, MathUtils, Ray, Sphere, Vector3 } from 'three'

export const maxZoom=64
const townCenter=new Vector3(10,2,9)

// Keep close views locked to the traveler. Past the old zoom limit, frame the
// whole town, allowing for the screen shape, camera rotation and bottom dock.
export function frameTown(aim,cam,yaw,pitch,zoom){
  const wide=MathUtils.smoothstep(zoom,32,maxZoom)
  if(!wide)return {pitch,distance:zoom,wide}
  aim.lerp(townCenter,wide)
  pitch=MathUtils.lerp(pitch,.83+.22*pitch,wide)
  const sx=Math.sin(yaw),cz=Math.cos(yaw),up=Math.sin(pitch),forward=Math.cos(pitch)
  const tan=Math.tan(MathUtils.degToRad(cam.fov/2))
  let fit=maxZoom
  // Bounds relative to townCenter, from the river banks to the rooftops.
  for(const x of [-38,38])for(const z of [-25,22])for(const y of [-2,7]){
    const along=x*sx+z*cz
    const width=Math.abs(x*cz-z*sx)
    const height=y*forward-along*up
    const depth=along*forward+y*up
    const required=Math.max(width/(.94*cam.aspect),Math.abs(height)/(height<0 ? .79 : .91))
    fit=Math.max(fit,depth+required/tan)
  }
  return {pitch,distance:MathUtils.lerp(zoom,Math.min(fit,210),wide),wide}
}

// Static collision shapes are shared by the follow camera and the DOM overlays.
// In particular, test individual crowns, not the bounds of a whole forest batch.
export function createSightlines(){
  const boxes=[],spheres=[]
  const ray=new Ray(),point=new Vector3(),local=new Ray()
  function box(x,y,z,rx,h,rz,angle=0,id){
    boxes.push({
      x,z,c:Math.cos(angle),s:Math.sin(angle),id,
      bounds:new Box3(new Vector3(-rx,y,-rz),new Vector3(rx,y+h,rz))
    })
  }
  function tree(id,x,y,z,s){
    const crown=(h,r)=>spheres.push(new Sphere(new Vector3(x,y+h*s,z),r*s))
    if(id==='pine'){
      crown(1.9,1.84)
      crown(3.9,1.46)
      crown(5.55,1.11)
    }else{
      const elder=id==='elder',r=(elder ? .81 : .32)*s
      box(x,y,z,r,4*s,r)
      crown(elder?6.4:4.19,elder?4.75:2.82)
    }
  }
  // The endpoint is the actual camera, not an infinite ray. Nothing beyond
  // it (or behind the person) should affect the view.
  function blocked(from,to,ignore){
    const length=ray.direction.subVectors(to,from).length()
    if(!length)return false
    ray.origin.copy(from)
    ray.direction.multiplyScalar(1/length)
    for(const b of boxes){
      if(ignore&&b.id===ignore)continue
      const x=from.x-b.x,z=from.z-b.z,d=ray.direction
      local.origin.set(x*b.c-z*b.s,from.y,x*b.s+z*b.c)
      local.direction.set(d.x*b.c-d.z*b.s,d.y,d.x*b.s+d.z*b.c)
      if(b.bounds.containsPoint(local.origin))return true
      if(local.intersectBox(b.bounds,point)&&point.distanceToSquared(local.origin)<length*length)return true
    }
    for(const sphere of spheres){
      if(sphere.containsPoint(from))return true
      if(ray.intersectSphere(sphere,point)&&point.distanceToSquared(from)<length*length)return true
    }
    return false
  }
  // During a fast turn the smoothed orbit can briefly put the near plane
  // inside a roof, even when both ends of the turn are clear.
  function clearance(p){
    let top=0
    for(const b of boxes){
      const x=p.x-b.x,z=p.z-b.z
      const {max}=b.bounds
      const gap=Math.max(Math.abs(x*b.c-z*b.s)-max.x,Math.abs(x*b.s+z*b.c)-max.z)
      top=Math.max(top,max.y+.55-4*Math.max(0,gap-.35))
    }
    for(const {center,radius} of spheres){
      const d=(p.x-center.x)**2+(p.z-center.z)**2
      const r=radius+.55
      if(d<r*r)top=Math.max(top,center.y+Math.sqrt(r*r-d))
    }
    return top
  }
  function removePlace(id){
    for(let i=boxes.length-1;i>=0;i--)if(boxes[i].id===id)boxes.splice(i,1)
  }
  return {box,tree,blocked,clearance,removePlace}
}

// Keep the user's yaw, zoom and preferred elevation independent of avoidance.
// Look over solid scenery and settle back to the requested view once clear.
export function followCamera(sight){
  const foot=new Vector3(),eye=new Vector3(),candidate=new Vector3()
  const limit=1.21
  let lift=0,extraHeight=0
  return function position(out,actor,aim,yaw,pitch,distance,dt,wide=0){
    const x=Math.sin(yaw),z=Math.cos(yaw)
    function at(angle){
      const reach=distance*Math.cos(angle)
      return candidate.set(aim.x+x*reach,aim.y+distance*Math.sin(angle),aim.z+z*reach)
    }
    foot.copy(actor).y+=.16
    eye.copy(actor).y+=1.52
    const obstructed=angle=>sight.blocked(foot,at(angle))||sight.blocked(eye,candidate)
    let safe=pitch,covered=false
    if(wide<1&&obstructed(pitch)){
      // Stepping before refining also finds gaps below overhanging branches.
      do {safe=Math.min(safe+.10,limit)} while(safe<limit&&obstructed(safe))
      covered=obstructed(safe)
      if(!covered){
        let low=Math.max(pitch,safe-.10)
        for(let i=0;i<4;i++){
          const mid=(low+safe)/2
          if(obstructed(mid))low=mid
          else safe=mid
        }
        safe=Math.min(limit,safe+.065)
      }
    }
    const correction=(safe-pitch)*(1-wide)
    lift=MathUtils.damp(lift,correction,correction>lift?8:4,dt)
    out.copy(at(Math.min(limit,pitch+lift)))
    // At very close zoom under a canopy, keep the surrounding paths in view.
    const room=covered?Math.max(0,18-distance):0
    extraHeight=Math.max(sight.clearance(out)-out.y,MathUtils.damp(extraHeight,room,5,dt))
    out.y+=extraHeight
  }
}
