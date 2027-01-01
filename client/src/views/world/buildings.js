import { Craft } from './buildings/craft.js'
import { academy } from './buildings/academy.js'
import { library } from './buildings/observatory.js'
import { cottage } from './buildings/cottages.js'
import { signboard, paintSign } from './buildings/sign.js'

// Ground level is the centre of the plot. Skirts hide the gap between
// stone plinths and the sloped terrain on the lanes behind the town.
export function createBuilding(id,shop) {
  const model=new Craft()
  const d=shop?.design
  const style=!d?id:d.template==='garden'?'florist':d.template==='library'?'bookshop':
    d.art==='cat'?'tailor':'studio'
  const doorX=id==='tang-poetry' ? academy(model)
    : id==='literature' ? library(model) : cottage(model,style,shop)
  const [w,depth]=id==='tang-poetry'?[7.911,5.658]:id==='literature'?[7.82,5.502]:[7.501,5.249]
  model.box(0,-.607,0,w,1.236,depth,0xb59a8d,'stone')
  const x=style==='studio'?0:-1.02
  if(d)signboard(model,x,4.111,3.423)
  const group=model.finish(id)
  if(d)paintSign(group,x,4.111,3.423,d.name,d.sign)
  group.userData.doorX=doorX
  return group
}
