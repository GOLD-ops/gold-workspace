import { Craft } from './buildings/craft.js'
import { academy } from './buildings/academy.js'
import { library } from './buildings/observatory.js'
import { cottage } from './buildings/cottages.js'

// Ground level is the centre of the plot. Skirts hide the gap between
// stone plinths and the sloped terrain on the lanes behind the town.
export function createBuilding(id) {
  const model=new Craft()
  const doorX=id==='tang-poetry' ? academy(model)
    : id==='literature' ? library(model) : cottage(model,id)
  const [w,d]=id==='tang-poetry'?[7.911,5.658]:id==='literature'?[7.82,5.502]:[7.501,5.249]
  model.box(0,-.607,0,w,1.236,d,0xb59a8d,'stone')
  const group=model.finish(id)
  group.userData.doorX=doorX
  return group
}
