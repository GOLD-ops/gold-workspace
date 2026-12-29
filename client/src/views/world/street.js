import { storefronts, stalls, vacancy } from './layout.js'

// Door numbers identify physical entrances. A shop is a separate destination
// and must never become part of a shared marker after a directory visit.
const doors = storefronts.map(([id,,,,title],i)=>({
  id, name:title.replace(/^\d+ · /,''), iconPath:'/bells.svg', area:'street', street:{door:String(i+1)}
}))
export const streetPlaces = [
  {id:vacancy[0], name:vacancy[4], iconPath:'/lanes/stall.svg', area:'street', street:{open:'1'}},
  ...doors,
  ...stalls.map(([id],i)=>({
    id, name:`${i+1} 号摊位`, iconPath:'/lanes/stall.svg', area:'market', street:{stall:String(i+1)}
  }))
]

export function directoryVisit({door,shop,tour}) {
  const place=doors.find(p=>p.street.door===door)
  if(!place)return
  const street={door}
  if(shop!==undefined){
    if(typeof shop!=='string' || !/^[1-9]\d*$/.test(shop))return
    street.shop=shop
  }
  if(tour!==undefined){
    if(!['visit','owner','off'].includes(tour))return
    street.tour=tour
  }
  return {...place,street}
}
