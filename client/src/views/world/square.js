import {Craft} from './buildings/craft.js'
import {both,edge,gold,wood,ivory,stone,lantern,planter} from './buildings/details.js'
import {signboard,paintSign} from './buildings/sign.js'

// The plot never needs a navigation-grid change when a shop opens. The low
// retaining walls trace the same footprint as a shop foundation.
export function gardenPlot(id,index){
  const p=new Craft()
  p.box(0,-.327,0,7.52,1.14,5.41,stone,'stone')
  p.box(0,.285,0,7.6,.19,5.47,0xebe7bc)
  p.box(0,.38,0,7.32,.17,5.19,0x8bb640)
  for(const side of both){
    planter(p.at(0,.548,side*2.24,side<0?Math.PI:0),6.72,(index+1)%5)
    for(const s of both){
      p.box(s*3.47,.673,side*2.355,.336,.831,.336,wood,'timber')
      p.box(s*3.47,1.132,side*2.355,.386,.126,.386,ivory)
    }
    for(let n=-2;n<=2;n++){
      p.box(side*3.1,.709,n*.703,.91,.583,.84,0x558943)
      p.box(side*3.1,.993,n*.703,.764,.296,.709,n%2?0x70ae37:0x82bf44)
    }
  }
  // Eight-petal ornamental parterre around a lantern.
  for(let n=0;n<8;n++){
    const petal=p.at(0,0,0,Math.PI*n/4)
    const color=[0xff8786,0xffcd48,0xffaad9,0xf2edcd,0x90c6ff][(index+n%2)%5]
    for(let j=0;j<3;j++){
      const pos=.879+j*.37
      petal.box(0,.625,pos,.49,.347,.493,0x3c9362)
      petal.box(0,.854,pos,.37,.212,.383,color)
    }
  }
  p.cylinder(0,.591,0,.772,.673,.301,stone)
  p.cylinder(0,1.09,0,.158,.113,.888,edge,8)
  p.box(0,1.48,0,.463,.166,.465,gold)
  lantern(p.at(0,1.825,0))
  p.cylinder(0,2.144,0,.419,.077,.221,0x386d65,8)
  return p.finish(id)
}

export function homesSign(){
  const p=new Craft()
  p.box(0,2.075,0,1.108,.78,.31,ivory)
  for(const s of both){
    p.box(s*.985,.938,0,.199,1.875,.21,wood,'timber')
    p.box(s*.985,.242,0,.426,.482,.421,stone,'stone')
  }
  for(const s of both){
    const q=p.at(0,0,0,s<0?Math.PI:0)
    signboard(q,0,1.301,.151,2.73)
    q.box(0,1.928,.244,.319,.393,.09,wood)
    for(const t of both){
      q.beam([t*.81,2.221,.188],[0,2.883,.188],.19,.288,0xb54340)
    }
    q.face([[0,2.784,.184],[-.633,2.299,.184],[.633,2.299,.184]],ivory)
  }
  const group=p.finish('homes')
  paintSign(group,0,1.301,.151,'住宅预留地','cream',2.73)
  // The camera faces the rear of the sign when walking south from the town.
  paintSign(group,0,1.301,.151,'住宅预留地','cream',2.73,true)
  return group
}

// Two tiers of carved stone, falling streams and a brass wind bell finial.
// This is scenery only. There is no active wishing interface in this release.
export function fountain(){
  const p=new Craft()
  const ring=(h,r,tint)=>{
    for(let n=0;n<16;n++){
      const q=p.at(0,0,0,Math.PI*n/8)
      q.box(0,h,r,.396*r,.18,.249,n%2?tint:ivory)
    }
  }
  p.cylinder(0,.102,0,1.96,1.91,.205,stone,16,'stone')
  p.cylinder(0,.351,0,1.722,1.805,.412,0xb69e9a,16,'stone')
  ring(.578,1.764,0xffdbab)
  p.cylinder(0,.544,0,1.67,1.67,.087,0x26bfc6,16)
  p.cylinder(0,.927,0,.547,.277,.778,ivory)
  p.cylinder(0,1.29,0,.274,.952,.416,stone,16,'stone')
  ring(1.496,.89,0xffcf98)
  p.cylinder(0,1.503,0,.798,.798,.089,0x26c5d0,16)
  p.cylinder(0,1.815,0,.17,.15,.7,ivory)
  p.cylinder(0,2.342,0,.416,.178,.578,gold)
  p.cylinder(0,2.055,0,.477,.467,.12,0xf1922a)
  p.cylinder(0,2.68,0,.114,.081,.13,0xffee89)
  for(let n=0;n<8;n++){
    const stream=p.at(0,0,0,Math.PI*n/4)
    const blue=n%2?0x66edff:0xb6f8ff
    stream.beam([0,1.532,.71],[0,1.641,1.053],.09,.154,blue)
    stream.beam([0,1.641,1.053],[0,1.421,1.213],.1,.152,blue)
    stream.beam([0,1.421,1.213],[0,.589,1.337],.111,.126,blue)
    stream.cylinder(0,.591,1.337,.24,.196,.048,0xd4ffff,8)
    stream.box(.207,.669,1.388,.081,.118,.081,ivory)
  }
  return p.finish('fountain')
}
