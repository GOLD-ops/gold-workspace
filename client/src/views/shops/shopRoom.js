import { ink, walnut, oak, maple, honey, milk, rooms, fabrics, paintArt, leaf, plant, flower } from './shopPixels.js'
import { lamp } from './shopFacade.js'

// The central aisle, door, windows and fixed cash desk never overlap the eight furniture bays.
export const roomParts = {
  door:[137,24,46,68], counter:[130,136,60,50], curtain:[22,22,98,46], rightCurtain:[200,22,98,46],
}
export const slots = [124,181].flatMap(y=>[43,102,218,277].map(x=>[x-26,y-52,52,54]))

export function drawRoom(p,d,night) {
  const scheme=rooms[d.template] || rooms.garden
  interior(p,scheme,d,night)
  for(const [key,i] of Object.entries(d.furniture||{})){
    if(!slots[i]) continue
    const [u,v]=slots[i]
    furnishing(p,u+26,v+52,key,d)
  }
  counter(p,scheme)
  foreground(p,d)
  if(night) p.rect(0,0,320,200,'#18124552')
  for(const x of [15,128,192,305]) {
    p.rect(x-1,11,3,22,ink)
    lamp(p,x,32,true)
    p.light(x,50,night?67:46,night?'#ffb9366b':'#ffdf5831')
  }
  p.light(142,150,night?56:28,'#ffca5077')
}

function interior(p,scheme,d,night) {
  const {rect,panel,line,rand,oval,star}=p
  rect(0,0,320,200,scheme.wall)
  // Pine flooring with staggered joins, gloss and darker end grain.
  for(let y=85,row=0;y<200;y+=10,row++) {
    rect(0,y,320,10,walnut)
    for(let x=-row%3*15;x<320;x+=46){
      rect(x,y,45,9,['#dc874d','#d28147','#ce7846','#e89251'][rand(4)])
      rect(x,y,45,1,'#ffb563')
      rect(x,y+7,45,2,'#b5663c')
      for(let i=0;i<3;i++) rect(x+rand(34),y+2+rand(5),rand(10)+1,1,'#ffd77752')
      rect(x+1,y+4,1,1,oak)
    }
  }
  for(let x=0;x<320;x+=10){
    rect(x,8,1,79,'#b5683d5c')
    rect(x+1,8,1,79,'#fffdd473')
    rect(x+4,39,2,2,'#ae562630')
    rect(x,68,9,18,oak)
    rect(x+1,68,2,18,maple)
  }
  panel(-2,65,324,5,walnut)
  rect(0,66,320,1,maple)
  panel(-2,83,324,6,walnut)
  rect(0,84,320,1,maple)
  rect(0,89,320,6,'#6b2f354d')
  for(const x of [3,124,188,309]){
    panel(x,5,8,83,walnut)
    rect(x+1,8,2,76,oak)
    rect(x+3,8,1,76,maple)
    panel(x-1,81,10,7,walnut)
  }
  for(const x of [24,206]) windowBay(p,x,d,night)
  const [dark,deep,mid,lit]=scheme.door
  panel(137,24,46,66,walnut)
  panel(139,26,42,63,maple)
  panel(141,28,38,60,dark)
  for(let x=143;x<177;x+=5){
    rect(x,29,4,58,mid)
    rect(x,30,1,57,lit)
  }
  panel(145,32,30,31,walnut)
  panel(147,34,26,27,night?'#3d4482':'#88cde3')
  rect(148,36,22,2,night?'#292558':'#6daabd')
  if(night) star(153,42)
  else {
    rect(148,50,24,10,'#90bf5c')
    rect(148,58,24,2,milk)
  }
  rect(159,34,2,27,walnut)
  rect(147,46,26,2,walnut)
  for(const x of [145,161])panel(x,66,14,18,deep)
  oval(173,65,3,3,ink)
  oval(173,65,2,2,honey)
  panel(135,88,50,4,maple)

  // Fringed runner down the centre aisle leaves the counter and doorway clear.
  for(let x=136;x<185;x+=3) rect(x,96,1,99,milk)
  panel(134,98,52,94,deep)
  panel(136,100,48,90,mid,honey)
  panel(139,103,42,84,deep,lit)
  for(let i=0;i<4;i++){
    const y=107+i*21
    for(const s of [-1,1]) {
      line(160,y,160+14*s,y+8,honey)
      line(160,y+16,160+14*s,y+8,honey)
    }
    oval(160,y+8,5,3,mid)
    star(160,y+8,milk)
  }

  // Beams, vines and hanging garland.
  rect(0,0,320,14,ink)
  rect(0,2,320,8,walnut)
  rect(0,7,320,1,oak)
  rect(0,10,320,1,maple)
  for(let x=0;x<320;x+=30){
    panel(x,0,9,13,walnut)
    rect(x+1,1,2,10,oak)
    rect(x+2,8,2,2,honey)
  }
  for(let x=0;x<320;x++) {
    const y=12+Math.round(7*Math.abs(Math.sin(x*Math.PI/40)))
    rect(x,y,1,2,ink)
    if(x%10===5) {
      rect(x-1,y+2,3,4,'#c48139')
      rect(x-1,y+2,3,3,milk)
      p.light(x,y+3,9,'#fff0777d')
    }
  }
  if(d.template==='garden') {
    for (let x=1;x<320;x+=9) {
      const n=1+rand(5)
      for(let i=0;i<n;i++) {
        leaf(p,x,2+i*3,1,true)
        leaf(p,x,1+i*3,-1)
      }
      if(rand(3)) flower(p,x,2+n*3,rand(4))
    }
  }else if(d.template==='studio'){
    for(let x=6;x<320;x+=9){
      for(let i=0;i<5;i++) rect(x-4+i,1+i*2,9-i*2,2,[honey,'#ea7971','#74baba'][x%4%3])
    }
  }else {
    panel(151,6,18,18,oak)
    oval(160,15,7,7,milk)
    line(160,15,164,15,ink)
    line(160,15,158,10,ink)
  }
}

function windowBay(p,x,d,night) {
  const {rect,panel,line,oval,rand,star}=p
  panel(x,22,90,47,walnut)
  panel(x+3,24,84,41,maple)
  rect(x+6,26,78,38,night?'#403c78':'#8ddbeb')
  for(let i=0;i<6;i++){
    const u=x+10+rand(64),v=29+rand(17)
    if(night) star(u,v,honey)
    else rect(u,v,10,2,milk)
  }
  for(let u=x+12;u<x+81;u+=8){
    const v=52+rand(6)
    oval(u,v,9,9,night?'#2e3e60':'#9bce5c')
    oval(u,v+6,9,7,night?'#203355':'#6dae56')
    if(!night)flower(p,u,v+4,rand(4))
  }
  rect(x+5,61,80,6,walnut)
  rect(x+4,44,82,2,oak)
  for(let u=x+22;u<x+84;u+=22) {
    rect(u,24,3,38,walnut)
    rect(u,25,1,35,maple)
    line(u+6,34,u+3,37,'#fff2d28a',2)
  }
  panel(x-3,64,96,6,oak)
  rect(x-2,65,94,1,honey)
  const [dark,deep,mid,lit]=fabrics[d.curtain] || fabrics.rose
  for(const dir of [-1,1]){
    const u=dir===1?x:x+90
    for(let i=0;i<46;i++){
      const n=11+Math.floor(i<26?11*(1-i/26):.25*(i-26))
      const y=24+i
      rect(u,y,n*dir,1,dark)
      rect(u+dir,y,(n-3)*dir,1,deep)
      rect(u+dir*2,y,dir*Math.round(n/4),1,mid)
      rect(u+dir*3,y,dir,1,lit)
      rect(u+dir*(n-5),y,dir*2,1,mid)
    }
    rect(u-dir,49,13*dir,4,oak)
    rect(u-dir,49,13*dir,2,honey)
  }
  panel(x-3,22,96,4,walnut)
  rect(x-2,23,94,1,honey)
}

function desk(p,x,y,w,cloth) {
  const {rect,panel}=p
  const u=x-w/2
  for(const v of [u+3,u+w-9]) {
    panel(v,y-19,6,19,walnut)
    rect(v+1,y-17,2,14,maple)
    rect(v+1,y-4,4,1,oak)
  }
  panel(u+5,y-17,w-10,9,walnut)
  rect(u+7,y-14,w-14,1,oak)
  panel(u,y-22,w,11,oak)
  rect(u+1,y-21,w-2,7,maple)
  rect(u+1,y-16,w-2,2,honey)
  if(cloth){
    panel(x-11,y-21,22,15,cloth[1])
    rect(x-10,y-20,20,6,cloth[2])
    rect(x-10,y-10,20,1,honey)
    for(let i=-9;i<11;i+=3)rect(x+i,y-6,1,2,milk)
  }
}

function bookRow(p,x,y) {
  const {rand,rect,panel}=p
  const covers=['#578d82','#d8864c','#d7554b','#b27764','#e8cb88','#697396']
  for(let i=0;i<7;i++){
    const h=8+rand(6),u=x-17+i*5
    panel(u,y-h,6,h+1,covers[rand(6)])
    rect(u+1,y-h+3,4,1,honey)
    rect(u+1,y-h+1,1,h-1,'#ffffff40')
  }
}

function furnishing(p,x,y,key,d) {
  const {rect,panel,oval,star,line}=p
  const cloth=fabrics[d.curtain] || fabrics.rose
  oval(x,y-1,24,4,'#63233860')
  switch(key) {
    case 'display':
      desk(p,x,y,46,cloth)
      paintArt(p,d.art,x-16,y-49)
      star(x-18,y-39,milk)
      star(x+16,y-44,honey)
      break
    case 'board':
      for(const dir of [-1,1]) {
        line(x-1,y-50,x+dir*16-1,y-4,ink,4)
        line(x,y-49,x+dir*16,y-4,maple,2)
      }
      panel(x-20,y-44,41,32,oak)
      rect(x-19,y-43,39,1,honey)
      panel(x-17,y-41,35,26,'#34514c')
      for(const [u,v,c] of [[-14,-38,milk],[0,-35,'#ffac94'],[8,-39,honey],[-9,-29,honey]]){
        panel(x+u,y+v,8,10,c,walnut)
        rect(x+u+3,y+v,2,2,'#c43c37')
        rect(x+u+2,y+v+4,4,1,oak)
        rect(x+u+2,y+v+6,3,1,oak)
      }
      rect(x+5,y-16,7,2,milk)
      panel(x-22,y-13,45,4,maple)
      break
    case 'bell':
      desk(p,x,y,40,cloth)
      panel(x-13,y-23,27,7,walnut)
      panel(x-11,y-24,23,5,maple)
      oval(x,y-29,10,9,ink)
      oval(x,y-29,9,8,'#d87a22')
      oval(x-1,y-30,7,7,'#ffbb25')
      rect(x-6,y-33,2,7,honey)
      rect(x-4,y-35,3,3,milk)
      panel(x-11,y-26,23,4,honey)
      panel(x-3,y-41,7,5,maple)
      rect(x-2,y-40,4,1,milk)
      star(x+11,y-38,milk)
      break
    case 'guestbook':
      desk(p,x,y,44)
      paintArt(p,'book',x-17,y-40)
      panel(x+12,y-29,7,11,'#456584')
      line(x+16,y-29,x+20,y-46,ink)
      for(let i=0;i<10;i++) {
        rect(x+15+Math.floor(i/2),y-32-i,4,1,i===5?honey:milk)
      }
      break
    case 'shelf':
      panel(x-22,y-47,45,47,walnut)
      panel(x-19,y-45,39,43,ink)
      for(let j=0;j<3;j++) {
        const v=y-34+j*15
        bookRow(p,x,v)
        panel(x-21,v,43,4,oak)
        rect(x-20,v+1,41,1,maple)
      }
      panel(x-24,y-49,49,5,oak)
      rect(x-23,y-48,47,1,honey)
      break
    case 'plant':
      for(const [u,v] of [[-10,-19],[10,-21],[-3,-28],[0,-17]]){
        line(x,y-12,x+u,y+v,'#37523e',2)
        plant(p,x+u,y+v,v===-17?'fern':d.plant,11)
      }
      panel(x-11,y-15,23,15,oak)
      rect(x-9,y-13,16,11,'#d67546')
      rect(x-8,y-12,4,10,'#ff9755')
      rect(x-10,y-6,21,2,honey)
      panel(x-14,y-17,29,6,'#ee8753')
      rect(x-13,y-16,27,1,honey)
      break
  }
}

function counter(p,scheme){
  const {panel,oval,rect}=p
  oval(160,181,32,6,'#49244175')
  panel(133,156,54,28,walnut)
  for(let x=135;x<185;x+=5){
    rect(x,160,4,21,oak)
    rect(x,161,1,19,maple)
  }
  panel(131,179,58,5,oak)
  rect(132,180,56,1,maple)
  panel(130,154,60,11,oak)
  rect(131,155,58,6,maple)
  rect(131,160,58,2,honey)
  panel(151,165,18,14,scheme.door[0],walnut)
  flower(p,160,171,3)
  // Brass register, key rows and till drawer.
  panel(151,145,30,15,'#326364')
  panel(154,136,24,15,'#498277')
  panel(158,134,16,8,walnut)
  rect(159,135,14,5,milk)
  for(let i=0;i<3;i++) rect(161+i*4,136,2,3,walnut)
  rect(155,143,21,1,'#77a583')
  rect(153,148,25,6,'#376062')
  for(let i=0;i<5;i++)for(let j=0;j<2;j++) rect(155+i*5,148+j*3,3,2,i===4?honey:milk)
  panel(150,154,32,6,oak)
  rect(151,155,30,1,honey)
  rect(162,156,8,2,walnut)
  panel(136,155,12,5,walnut)
  panel(137,141,10,15,honey)
  rect(139,142,5,10,milk)
  rect(141,137,2,6,ink)
  oval(142,136,2,4,'#f98029')
  oval(142,137,1,2,milk)
}

// Two near-camera planters frame the bottom edge, clear of all placement slots.
function foreground(p,d) {
  const {oval,rand,rect}=p
  for(const side of [-1,1]) {
    const x=side===1?319:0
    rect(x-13,99,28,81,'#58233729')
    oval(x,196,20,18,'#213941')
    for(let i=0;i<5;i++) {
      const u=x+(i-1)*5
      const v=194+rand(12)
      plant(p,u,v,d.template==='garden'?'daisy':'fern',19+rand(12))
      plant(p,u,v+5,'fern',11)
      if(i%2===1) flower(p,u,v-9,rand(3))
    }
    for(let i=0;i<5;i++) leaf(p,x+rand(23)-12,197-rand(4),-side,true)
  }
}
