import { storefronts, stalls, vacancy } from './layout.js'

// Door numbers identify physical entrances. A shop is a separate destination
// and must never become part of a shared marker after a directory visit.
const doors = storefronts.map(([id],i)=>({
  id, name:`风铃街 0${i+1} 号`, iconPath:'/bells.svg', area:'street', street:{door:String(i+1)}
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

// A shop link identifies the shop across moves. A walk also names the plot
// so a handover never sends a visitor to a new tenant at the same address.
export function shopLocation(s, tour='off', walk=false) {
  return {path:'/',query:{door:String(s.door),shop:String(s.id),tour,...(walk?{}:{locate:'1'})}}
}
export function streetFor(shops,tour='off') {
  const occupied = new Map(shops.map(s=>[s.door,s]))
  return streetPlaces.flatMap(place=>{
    if(place.street.open)return [place]
    const {door}=place.street
    if(!door)return [{...place,street:{...place.street,tour}}]
    const s=occupied.get(Number(door))
    if(!s)return []
    return [{...place, name:door.padStart(2,'0')+' · '+s.design.name,
      street:{door,shop:String(s.id),tour}, shop:s}]
  })
}

export function matchesPlot(shops, target) {
  const {door,shop}=target.street
  return shops.find(s=>String(s.door)===door&&(!shop||String(s.id)===shop))
}
