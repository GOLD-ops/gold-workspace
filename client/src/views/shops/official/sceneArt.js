import { drawFacade } from '../shopFacade.js'
import { drawRoom } from '../shopRoom.js'
import { floorPlan } from '../catalog.js'
import { brush, ink, walnut, maple, honey, milk, fabrics, paintArt } from '../shopPixels.js'

// The same product emblem appears on the roof, in the window and on the workbench.
const palettes = {
  photo: { template: 'studio', cloth: 'honey', roof: '#ffab3e', accent: '#cc5c27', sky: '#4f5357' },
  print: { template: 'garden', cloth: 'rose', roof: '#ff90a0', accent: '#d6576c', sky: '#287369' },
  star: { template: 'library', cloth: 'blue', roof: '#6665be', accent: '#474589', sky: '#272559' },
}

function camera({ rect, panel, oval, star }) {
  panel(-21,-13,10,6,'#dd4c37')
  panel(-9,-17,20,8,'#c78549')
  panel(-6,-15,14,6,milk)
  panel(-24,-11,48,29,'#bd6933')
  rect(-22,-9,44,24,milk)
  rect(-20,-9,40,2,'#fffbee')
  rect(-23,-2,46,15,'#79413b')
  rect(-22,-1,44,10,'#99543a')
  for(let i=0;i<4;i++)rect(-21+i*2,-1,1,12,'#ca7935')
  panel(12,-8,9,6,'#9ae2e0')
  rect(13,-7,3,2,'#ffffff')
  panel(16,2,4,5,'#ef5837')
  for(const [r,c] of [[14,ink],[12,'#ed9950'],[11,milk],[9,ink],[7,'#377683'],[5,'#284562']])
    oval(0,4,r,r,c)
  rect(-5,0,4,3,'#c7fafa')
  rect(3,6,3,2,'#72b4c8')
  star(-6,-3,'#ffffff')
}

function envelope({ panel, rect, line, oval, star }) {
  // A blue postage border and a red heart seal on a folded cream envelope.
  panel(-24,-13,49,31,'#d58a63')
  panel(-23,-12,47,28,milk)
  for(let i=0;i<11;i++) {
    const x=-21+i*4
    const col=i%2?'#4a91ad':'#df5058'
    rect(x,-10,3,2,col)
    rect(x,13,3,2,col)
  }
  for(const dir of [-1,1]) {
    line(21*dir,12,5*dir,1,'#d09367',2)
    line(22*dir,-8,0,7,'#b46559',2)
    line(21*dir,-9,0,5,'#fffef6',2)
    oval(dir*4,2,5,5,ink)
    oval(dir*4,2,4,4,'#ea4660')
  }
  for(let j=0;j<7;j++) {
    rect(j-7,j+5,15-2*j,1,ink)
    rect(j-6,j+4,13-2*j,1,'#ef4c59')
  }
  rect(-6,0,3,2,'#ffb698')
  star(14,-15)
}

function crescent({ oval, rect, star, light }) {
  oval(-5,0,18,18,'#bd6b32')
  oval(-5,-1,17,17,'#ffcc4e')
  oval(-5,-2,16,15,'#fff3a5')
  oval(2,-6,15,15,palettes.star.sky)
  for(const [x,y,s] of [[13,-4,9],[1,-8,3],[18,10,3],[-3,3,2]]) {
    light(x,y,2*s,'#ffe7836b')
    for(let j=-s;j<=s;j++) {
      const r=Math.round(s*.84*(1-Math.abs(j)/s)**2)
      rect(x-r,y+j,2*r+1,1,honey)
    }
    star(x,y,'#fffce6')
  }
}

const emblems={photo:camera,print:envelope,star:crescent}
function emblem(p,kind,x,y,scale=1) {
  const {ctx}=p
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(scale,scale)
  emblems[kind](p)
  ctx.restore()
}

function sign(p,kind,y) {
  const {sky,accent}=palettes[kind]
  const {panel,rect,oval,star,light}=p
  panel(125,y-12,71,33,walnut)
  for(const [r,c] of [[32,ink],[30,accent],[28,honey],[26,ink],[25,sky]])
    oval(160,y,r,r-1,c)
  for(let i=-13;i<=13;i++)rect(135,y+i,51,1,sky)
  light(160,y,41,'#ffe3794d')
  emblem(p,kind,160,y)
  for(const side of [-1,1]) {
    star(160+side*23,y-15,honey)
    star(160+side*28,y+13,milk)
  }
}

function outside(p,d,kind,night) {
  const {ctx,rect,star,panel,light}=p
  const {sky,accent,roof}=palettes[kind]
  drawFacade(p,d,night,true,false)
  // Colour just the tiles, leaving chimney, trim and the surrounding landscape intact.
  ctx.save()
  ctx.globalCompositeOperation='color'
  for(let y=16;y<65;y++){
    const x=51-Math.floor((y-16)/2)
    rect(x,y,320-2*x,1,roof)
  }
  ctx.restore()
  panel(89,37,142,31,accent)
  panel(92,40,136,24,honey)
  panel(95,42,130,20,sky)
  for(const dir of [-1,1]) {
    for(const i of [-1,0,1])rect(159+dir*47,52+i*4,dir*(i===0?12:8),1,honey)
    star(160+dir*39,52)
    light(160+dir*39,52,21,'#ffed8359')
  }
  sign(p,kind,36)
  panel(104,94,40,35,sky)
  emblem(p,kind,124,111,.75)
  if(kind==='star') {
    for(const [x,y] of [[42,33],[65,93],[254,92],[252,142],[164,116],[92,32],[200,24]]) {
      light(x,y,18,'#fbf587ab')
      star(x,y)
    }
  }
}

function rug(p,kind) {
  const {rect,star,oval,panel,line}=p
  const [dark,mid,lit]=fabrics[palettes[kind].cloth]
  for(let x=119;x<203;x+=3)rect(x,188,1,9,milk)
  panel(117,97,87,95,dark)
  panel(120,99,81,91,mid,honey)
  panel(123,104,75,83,dark,lit)
  for(let i=0;i<6;i++) {
    const y=118+12*i
    for(const x of [128,192])star(x,y,honey)
  }
  for(const side of [-1,1]){
    line(160,117,160+26*side,148,lit,2)
    line(160,179,160+26*side,148,lit,2)
  }
  oval(160,148,15,18,lit)
  oval(160,148,13,16,mid)
  star(160,147)
}

function garland(p,kind,x) {
  const {line,rect,star,oval,panel,light}=p
  const {accent,roof}=palettes[kind]
  for(let j=0;j<3;j++) {
    const u=x+23*j,y=j===1?46:42
    line(u-11,y-10,u,y-7,ink)
    line(u,y-7,u+11,y-10,ink)
    rect(u-1,y-8,3,7,walnut)
    if(kind==='star'){
      light(u,y,15,'#ffdf689c')
      oval(u,y,5,5,honey)
      oval(u+2,y-2,4,4,'#514c8c')
      star(u+4,y-2)
    }else{
      panel(u-9,y-5,19,15,milk)
      rect(u-7,y-3,15,10,j===1?accent:'#76c7cc')
      oval(u+4,y,2,2,honey)
      for(let i=0;i<7;i++)rect(u-7+i,y+5-i,14-2*i,2,kind==='photo'?'#6a8c60':roof)
      rect(u-1,y-8,2,5,maple)
    }
  }
}

// Product props sit behind the walkable zone, so no route crosses a table.
function props(p,kind) {
  const {line,oval,panel,rect,star,light}=p
  if(kind==='photo'){
    // Bellows camera on a tripod and a strip of negatives.
    oval(91,110,15,3,'#57273d60')
    for(const s of [-1,0,1]){
      line(90,91,90+s*11,109,ink,3)
      line(91,91,91+s*11,108,maple)
    }
    panel(76,83,31,10,walnut)
    emblem(p,kind,91,83,.5)
    panel(217,70,22,34,ink)
    for(let y=72;y<104;y+=4)for(const x of [218,236])rect(x,y,2,2,milk)
    for(const [j,col] of ['#538083','#8f6baa','#cb7140'].entries()){
      rect(222,72+j*10,12,8,col)
      oval(230,74+j*10,1,1,honey)
      line(222,79+j*10,226,75+j*10,ink)
      line(226,75+j*10,233,79+j*10,ink)
    }
  }else if(kind==='print'){
    // Hanging glass bells, each with a thin trailing paper slip.
    for(const [x,y] of [[82,86],[101,81],[223,83],[242,88]]){
      rect(x,68,1,y-66,ink)
      oval(x,y,7,7,ink)
      oval(x,y-1,6,6,'#83cbc2')
      rect(x-3,y-4,2,4,milk)
      panel(x-8,y+3,17,4,honey)
      rect(x,y+7,1,5,walnut)
      panel(x-2,y+10,6,12,'#ee5066')
      rect(x,y+12,2,6,honey)
    }
  }else{
    // A constellation chart and three glowing game cards.
    const points=[[263,90],[269,98],[279,94],[287,100],[291,91]]
    rect(261,85,33,23,'#241e46')
    for(let i=1;i<points.length;i++)line(...points[i-1],...points[i],'#8184ca')
    for(const point of points)star(...point)
    for(const [x,y] of [[81,97],[101,104],[228,94]]){
      panel(x-8,y-12,17,24,'#393670',honey)
      panel(x-6,y-10,13,20,'#271956','#8a80bc')
      light(x,y,13,'#d3f46e9a')
      star(x,y)
    }
  }
}

function inside(p,d,kind,night) {
  const {rect,panel,star,light,oval}=p
  const {accent,sky}=palettes[kind]
  const dark=night||kind==='star'
  drawRoom(p,d,dark)
  if(kind==='star')rect(0,0,320,200,night?'#2718577c':'#34206748')
  rug(p,kind)
  for(const x of [46,228])garland(p,kind,x)
  props(p,kind)

  // The bench stands against the rear wall, leaving a rectangular aisle to walk in.
  panel(129,19,63,79,walnut)
  panel(132,21,57,70,sky)
  sign(p,kind,49)
  oval(160,106,51,5,'#5123355e')
  panel(116,85,89,23,walnut)
  for(let i=0;i<11;i++){
    rect(118+i*8,91,6,15,accent)
    rect(119+i*8,91,1,14,maple)
  }
  panel(114,101,93,6,walnut)
  rect(115,102,91,1,maple)
  panel(111,80,99,12,maple)
  rect(113,82,95,4,honey)
  rect(112,88,97,2,walnut)
  panel(146,81,29,24,accent)
  rect(148,83,25,3,milk)
  rect(148,101,25,1,honey)
  for(const x of [153,160,167])star(x,94)
  if(kind==='star'){
    for(const [x,y] of [[125,73],[139,79],[185,78],[196,69]]) {
      oval(x,y,6,6,'#33355e')
      star(x,y)
      light(x,y,15,'#ffe464bc')
    }
  }else{
    // Tiny reference prints to the left, brushes and film rolls to the right.
    const {ctx}=p
    ctx.save()
    ctx.translate(117,68)
    ctx.scale(.5,.5)
    paintArt(p,'sunset')
    ctx.restore()
    for(let i=0;i<3;i++){
      const x=181+i*6
      if(kind==='print')rect(x+1,65+i*2,3,15,['#ec6675','#478697','#f1b454'][i])
      panel(x-2,73+i,8,10,i===1?sky:honey)
      rect(x-1,75+i,6,5,accent)
    }
  }
  light(160,66,70,'#ffdd671f')
  for(const [x,y] of [[121,47],[196,57],[131,67],[207,78]])star(x,y)
}

export function paintScene(canvas,kind,night,compact) {
  const {template,cloth}=palettes[kind]
  const d={...floorPlan(template),awning:cloth,curtain:cloth,
    furniture:{plant:7,shelf:0,board:3,display:4}}
  if(kind==='star')d.art='cat'
  const paint=compact?outside:inside
  paint(brush(canvas),d,kind,night)
}
