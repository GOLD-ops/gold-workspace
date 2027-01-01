import * as T from 'three'
import {both,edge,gold,wood} from './details.js'

// Each nameplate has one opaque painted face. Keep its texture local to the
// tenant so moving out does not affect any of the shared building materials.
export function signboard(p,x,y,z,w=4.5){
  p.box(x,y,z,w+.16,.93,.17,edge)
  p.box(x,y,z+.092,w,.8,.105,0xffce84,'timber')
  for(const s of both){
    if(z>.46)p.box(x+s*w*.35,y-.13,z-.29,.097,.71,.46,wood)
    p.box(x+s*(w/2-.124),y,z+.153,.069,.077,.023,gold)
  }
}

export function paintSign(group,x,y,z,name,style,w=4.5,back=false){
  if(typeof document==='undefined')return
  const canvas=document.createElement('canvas')
  canvas.width=Math.round(384*(w-.43)/4.07)
  canvas.height=64
  const ctx=canvas.getContext('2d')
  const dark=style==='dark'
  ctx.fillStyle=dark?'#482c37':style==='cream'?'#fff4c8':'#ffce84'
  ctx.fillRect(0,0,canvas.width,64)
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillStyle=dark?'#fff4bb':'#3c1f2e'
  ctx.font='bold 48px "Microsoft YaHei", sans-serif'
  ctx.fillText(name,canvas.width/2,34,canvas.width-14)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.magFilter=T.NearestFilter
  const material=new T.MeshBasicMaterial({map})
  const face=new T.Mesh(new T.PlaneGeometry(w-.43,.696),material)
  face.name='shop-inscription'
  face.position.set(x,y,back?-z-.151:z+.151)
  if(back)face.rotation.y=Math.PI
  group.add(face)
}
