import { brush,ink,walnut,oak,maple,honey,milk,rooms,fabrics,paintArt,leaf,flower,plant } from './shopPixels.js'

// [x, y, width, height] in the same grid as the painting.
export const facadeParts = {
  sign: [90,36,140,32], awning: [55,70,137,24], window: [69,94,110,44],
  plant: [54,138,138,28], door: [199,82,55,79],
}

function crown(p,x,y,size,pink=false) {
  const {oval,rect,rand}=p
  const colors=pink ? ['#a74767','#d95e7c','#ee8395','#ffacb1','#ffded0']
    : ['#1e5649','#31744c','#589e45','#8dc744','#cbe355']
  oval(x,y,size,Math.floor(size*.8),colors[0])
  for(let j=0;j<3;j++){
    const n=Math.floor(size*.45)
    for(let i=0;i<12;i++){
      const a=rand(100)*.0628
      const u=Math.round(x+Math.cos(a)*rand(size*.72)),v=Math.round(y+Math.sin(a)*rand(size*.45)-j*size*.16)
      oval(u,v,n,Math.floor(.75*n),colors[j])
      oval(u-2,v-2,n-1,Math.floor(.65*n),colors[j+1])
      for(let k=0;k<10;k++)rect(u+rand(n*2)-n,v-rand(n),rand(3)+1,rand(2)+1,colors[j+1+rand(2)])
    }
  }
}

function garden(p,night) {
  const {rect,line,oval,panel,rand,star}=p
  for(const [i,c] of (night?['#161640','#222457','#374576','#44689a','#6282a2']:['#78cce7','#95ddf2','#b7ecf2','#d8f7ee','#ffeeb6']).entries())
    rect(0,i*18,320,18,c)
  for(let i=0;i<15;i++){
    const x=rand(320),y=rand(53)
    if(night)star(x,y)
    else {
      rect(x-10,y,29,3,'#fffbee')
      rect(x-3,y-3,16,4,'#fffbee')
      rect(x+5,y-5,6,3,'#fffbee')
    }
  }
  if(night){
    oval(248,12,8,8,milk)
    oval(251,9,7,7,'#161640')
  }
  for(let i=0;i<2;i++)for(let x=0;x<320;x+=3){
    const y=44+18*i+Math.round(7*Math.sin(x*.17)+9*Math.cos(x*.048))-rand(4)
    rect(x,y,3,95-y,i===0?'#82b5a9':'#579981')
  }
  rect(0,84,320,116,'#81b545')
  for(let i=0;i<700;i++) rect(rand(320),85+rand(115),1+rand(4),rand(2)+1,rand(3)?'#98c84c':'#609543')
  for(let i=0;i<18;i++) crown(p,i*19,96+rand(12),10+rand(10))
  // White pickets behind the flower beds.
  rect(0,114,320,5,'#c58250')
  rect(0,114,320,2,milk)
  rect(0,127,320,5,'#c58250')
  rect(0,127,320,2,milk)
  for(let x=0;x<320;x+=11){
    panel(x,106,8,32,'#cc955f',walnut)
    rect(x+1,105,5,31,'#ffeac0')
    rect(x+2,104,3,2,milk)
    rect(x+2,114,1,1,oak)
  }
  for(const x of [17,304]){
    panel(x-6,50,14,97,walnut)
    rect(x-4,55,3,88,oak)
    for(const side of [-1,1]){
      line(x,102,x+side*18,70,ink,5)
      line(x+1,102,x+side*18,70,oak,3)
    }
    for(const [u,v,s] of [[-13,68,26],[20,65,22],[4,46,31],[26,39,20],[-13,25,28],[4,12,26]])
      crown(p,x+u,v,s,x<20)
  }
  // Cobbled forecourt.
  for(let j=0;j<6;j++){
    const y=151+j*9,start=39-12*j
    rect(start,y,311-start,10,'#cf9167')
    for(let x=start+j%2*5;x<296+j*7;x+=15){
      const c=['#eeb87e','#f0be86','#edb17b','#ffd591'][rand(4)]
      rect(x,y,14,8,c)
      rect(x+1,y,12,1,'#ffda99')
      rect(x+rand(9)+1,y+rand(5)+1,3,1,'#fff4b25c')
    }
  }
  for(const x of [0,16,32,280,302,317]){
    crown(p,x,145+rand(9),15)
    for(let i=0;i<10;i++) flower(p,x+rand(24)-12,137+rand(20),rand(4))
  }
  for(const x of [12,310]){
    crown(p,x,203,25)
    for(let i=0;i<18;i++) flower(p,x+rand(50)-25,180+rand(21),rand(4))
  }
  for(let i=0;i<50;i++) rect(10+rand(299),164+rand(36),2,1,rand(2)?'#ef9086':'#ffe9ae')
}

function roof(p,scheme,template) {
  const {rect,line,panel,rand,oval}=p
  const [dark,deep,mid,light,glint]=scheme.tile
  // Brick flue and cap.
  panel(207,7,18,23,oak)
  for(let y=10;y<26;y+=4){
    rect(208,y,16,1,honey)
    rect(y%8?211:218,y+1,1,3,maple)
  }
  panel(204,4,24,7,deep)
  rect(205,5,22,1,light)
  // Overlapping rows of slate, stepped rather than interpolated slopes.
  for(let y=0;y<49;y++){
    const x=52-Math.floor(y*.49)
    rect(x,19+y,320-x*2,1,ink)
    rect(x+3,19+y,314-x*2,1,deep)
  }
  for(let j=0;j<7;j++){
    const y=20+j*6,edge=55-j*3
    for(let x=edge;x<320-edge;x+=11){
      const w=Math.min(11,320-edge-x)
      rect(x,y,w,6,rand(3)?mid:light)
      rect(x+1,y,w-1,2,light)
      rect(x+1,y+1,rand(w)+1,1,glint)
      rect(x,y,1,6,deep)
      rect(x,y+5,w,1,deep)
      rect(x+1,y+6,Math.max(0,w-2),1,dark)
    }
  }
  for(const side of [1,-1]){
    const x=side===1?50:267
    line(x,18,x-side*23,64,ink,4)
    line(x,18,x-side*23,64,light,2)
  }
  panel(47,15,226,7,dark)
  for(let x=49;x<271;x+=11){
    rect(x,16,9,4,mid)
    rect(x,16,9,1,glint)
  }
  panel(26,63,268,9,deep)
  rect(27,64,266,2,light)
  rect(27,69,266,2,dark)
  rect(30,72,260,3,ink)
  for(let x=37;x<288;x+=13)panel(x,68,7,7,walnut)
  // The three rooftops have different silhouettes and fittings.
  if(template==='studio'){
    for(let j=0;j<2;j++)for(let i=0;i<5;i++){
      const x=66+i*6-j*3,y=29+j*8
      panel(x,y,7,9,'#44809b')
      rect(x+1,y+1,4,4,'#79c8da')
      rect(x+1,y+1,2,2,milk)
    }
    for(const [x,c] of [[236,'#d63f53'],[245,'#e89926'],[254,'#3e9a78']]){
      line(x,52,x+4,35,ink,5)
      line(x+1,52,x+5,35,c,3)
      rect(x+5,31,3,5,honey)
      rect(x+6,29,1,3,ink)
    }
  }else if(template==='library'){
    for(const x of [70,250]){
      panel(x-10,28,21,22,walnut)
      panel(x-7,30,15,17,honey)
      rect(x,30,1,16,walnut)
      rect(x-7,39,14,1,walnut)
      for(let j=0;j<14;j++){
        rect(x-j,16+j,1+j*2,1,ink)
        if(j>3)rect(x-j+3,16+j,j*2-5,1,deep)
      }
      rect(x-12,48,25,2,maple)
    }
  }else{
    for(const [x,y] of [[57,34],[74,49],[249,40],[268,54]]){
      crown(p,x,y,11)
      for(const [i,u] of [-9,-5,-1,2,6,8].entries()) {
        vine(p,x+u,y+1,6+rand(11),2)
        flower(p,x+u,y-5+rand(9),i%3)
      }
    }
  }
  for(const x of [32,288]){
    oval(x,66,3,3,ink)
    oval(x,66,2,2,maple)
    rect(x-1,65,2,2,honey)
  }
}

function sign(p,design){
  const {rect,panel,star}=p
  const [face,trim]=design.sign==='cream'?['#ffedbb','#a9653e']:design.sign==='dark'?['#254e4e','#9dbf84']:['#854533','#ffbd65']
  for(const x of [113,204]){
    rect(x,28,4,11,ink)
    rect(x+1,29,1,6,honey)
  }
  panel(90,39,140,31,ink)
  panel(88,42,144,25,ink)
  panel(90,38,140,30,walnut)
  panel(88,41,144,24,walnut)
  panel(91,39,138,27,maple)
  rect(90,43,140,20,maple)
  rect(93,39,134,1,honey)
  panel(94,41,132,23,trim)
  rect(96,43,128,19,face)
  rect(98,42,124,21,face)
  for(const x of [100,219]){
    star(x,52,trim)
    rect(x-1,52,3,1,trim)
  }
}

// For small directory cards use an emblem instead of minuscule sign lettering.
function emblem(p,d) {
  const {ctx,rect,oval}=p
  const color=d.sign==='cream'?walnut:honey
  for(const x of [116,181]) {
    rect(x,52,24,1,color)
    oval(x+11,52,2,1,color)
  }
  ctx.save()
  ctx.translate(152,44)
  ctx.scale(.5,.5)
  paintArt(p,d.art)
  ctx.restore()
}

function vine(p,x,y,n,kind) {
  const {rand,rect}=p
  for(let i=0;i<n;i++) {
    const u=x+Math.round(Math.sin(i*.25)*2)
    rect(u,y+i,2,2,'#315637')
    if(i%3===0) leaf(p,u,y+i,i%2?-1:1,rand(3)===1)
    if(rand(11)===0)flower(p,u,y+i,kind)
  }
}

function awning(p,design) {
  const {rect,panel}=p
  const cloth=fabrics[design.awning]||fabrics.rose
  rect(53,82,142,15,'#602b3c63')
  for(let y=0;y<14;y++){
    const d=Math.round(y*.65)
    rect(57-d,71+y,134+2*d,1,ink)
    for(let i=0;i<13;i++){
      const w=(130+2*d)/13
      const shade=i%2 && design.pattern!=='solid'?['#c08250','#f9c681','#ffefa8','#fffad8']:cloth
      const u=Math.round(59-d+i*w),v=Math.round(59-d+(i+1)*w)
      rect(u,71+y,v-u,1,y===0?shade[3]:y<4?shade[1]:shade[2])
      rect(u,71+y,1,1,shade[1])
      if(y===12)rect(u+1,71+y,v-u-1,1,shade[3])
    }
  }
  for(let i=0;i<13;i++){
    const x=46+i*12
    const shade=i%2 && design.pattern!=='solid'?['#af7143','#f9c681','#ffe8a9','#fffcd3']:cloth
    panel(x,84,13,9,shade[0])
    rect(x+1,85,11,5,shade[1])
    rect(x+2,90,9,2,shade[2])
    rect(x+1,85,11,1,shade[3])
    rect(x+3,86,1,3,shade[2])
  }
}

function pot(p,x,y,kind) {
  const {panel,rect,oval}=p
  oval(x,y,13,2,'#62294275')
  panel(x-8,y-12,17,12,oak)
  rect(x-6,y-11,5,10,maple)
  panel(x-10,y-14,21,5,'#dc7044')
  rect(x-8,y-13,13,1,honey)
  plant(p,x,y-12,kind,13)
}

function display(p,design,night) {
  const {rect,line,panel,star}=p
  panel(58,80,128,62,walnut)
  panel(62,85,120,53,night?'#ad593e':'#405565')
  for(const [i,c] of (night?['#e28641','#ffc15c','#ffe4a0']:['#4f7785','#719692','#a2bfa4']).entries()) rect(65,94+i*11,114,11,c)
  for(const x of [63,101,143,179]){
    rect(x,92,3,40,walnut)
    rect(x+1,94,1,37,maple)
  }
  for(const u of [67,105,147]){
    line(u+2,105,u+11,96,'#fff9df60',2)
    line(u+2,110,u+12,100,'#fff9df4d')
    line(u+14,102,u+21,95,'#fff9df3d',2)
  }
  rect(65,128,114,6,walnut)
  rect(65,128,114,1,honey)
  for(const x of [84,161]){
    if(design.template==='library'){
      for(let i=0;i<5;i++) {
        const h=12+(i*3)%8
        panel(x-12+i*5,128-h,6,h,['#a7534c','#ffe19b','#508163','#a86653','#7e789e'][i])
        rect(x-11+i*5,130-h,4,1,honey)
      }
    }else if(design.template==='studio'){
      panel(x-11,107,23,21,walnut)
      rect(x-9,109,19,17,milk)
      for(let j=0;j<4;j++)rect(x-6+j*3,112+j*2,6,6,['#eb8f3d','#d25459','#7dbdbc','#357d72'][j])
    }else pot(p,x,128,x<100?'daisy':'tulip')
  }
  paintArt(p,design.art,107,95)
  star(140,102,honey)
  star(106,117,milk)
  panel(54,133,137,6,maple)
  rect(55,134,135,1,honey)
}

export function lamp(p,x,y,night) {
  const {oval,panel,rect,light}=p
  rect(x-1,y-7,3,8,ink)
  oval(x,y,6,2,ink)
  panel(x-5,y+1,11,14,walnut)
  rect(x-3,y+2,7,10,night?'#ffbd36':'#ed9640')
  rect(x-2,y+3,4,8,night?'#fffabc':honey)
  rect(x,y+6,1,5,milk)
  rect(x-6,y+13,13,2,ink)
  rect(x-1,y+15,3,2,honey)
  if(night)light(x,y+7,31,'#ffdc5a9e')
}

function entrance(p,scheme,night,open,compact) {
  const {rect,panel,oval,line}=p
  const [,deep,mid,lit]=scheme.door
  for(let i=0;i<3;i++){
    const x=197-i*3
    panel(x,156+i*5,58+i*6,6,walnut)
    rect(x+1,157+i*5,56+i*6,2,'#e8b780')
  }
  panel(201,80,50,78,walnut)
  panel(204,82,44,74,maple)
  panel(206,83,40,73,deep)
  for(let x=208;x<244;x+=6){
    rect(x,85,5,69,mid)
    rect(x,85,1,69,lit)
  }
  panel(210,88,32,42,walnut)
  panel(212,90,28,38,night?'#ffbd56':'#7daeb3')
  rect(213,91,25,4,night?'#ed853b':'#4d7383')
  rect(225,90,2,38,walnut)
  rect(212,102,28,1,walnut)
  for(const x of [212,228])panel(x,137,12,14,deep,scheme.tile[0])
  oval(240,133,3,3,ink)
  oval(240,133,2,2,'#ee992b')
  rect(239,132,2,2,honey)
  line(226,99,209,109,ink)
  line(226,99,243,109,ink)
  panel(205,109,42,16,ink)
  panel(206,109,40,15,'#ffedbb')
  rect(208,122,36,1,maple)
  if(compact) flower(p,226,115,open?0:3)
  panel(210,172,34,7,open?'#c05740':deep)
  rect(212,173,30,1,honey)
}

function house(p,scheme,template,night) {
  const {rect,rand,panel}=p
  garden(p,night)
  rect(38,140,242,24,'#5c2a3966')
  panel(44,63,232,98,scheme.wall)
  for (let j=0;j<150;j++) rect(47+rand(220),76+rand(80),rand(4)+1,1,'#c071383b')
  rect(45,68,230,15,'#ad5c3e68')
  rect(45,149,230,11,'#bf7649')
  for(const x of [43,191,263]){
    panel(x,70,11,91,oak)
    rect(x+2,77,2,82,maple)
    panel(x-2,76,15,5,walnut)
    panel(x-2,149,15,9,walnut)
  }
  roof(p,scheme,template)
}

// The directory can show eight shops at once. Share just the immutable
// landscape and house layers (three templates × two lighting conditions).
const backgrounds=new Map()
function backdrop(p,scheme,template,night) {
  const {canvas}=p.ctx
  const key=template+(night?'-night':'-day')
  if(!canvas.ownerDocument) return house(brush(canvas),scheme,template,night)
  if(!backgrounds.has(key)){
    const layer=canvas.ownerDocument.createElement('canvas')
    layer.width=320
    layer.height=200
    house(brush(layer),scheme,template,night)
    backgrounds.set(key,layer)
  }
  p.ctx.drawImage(backgrounds.get(key),0,0)
}

export function drawFacade(p,d,night,open=d.open,compact=d.compact) {
  const {rect,rand,panel,light}=p
  const template=Object.hasOwn(rooms,d.template)?d.template:'garden'
  const scheme=rooms[template]
  backdrop(p,scheme,template,night)
  sign(p,d)
  if(compact) emblem(p,d)
  if(night) rect(0,0,320,200,'#14183ea2')
  if(night)light(112,142,88,'#ffc34980')
  display(p,d,night)
  entrance(p,scheme,night,open,compact)
  awning(p,d)
  for(let x=61;x<183;x+=15)plant(p,x,151,d.plant,7+rand(3))
  panel(55,149,136,12,walnut)
  rect(57,151,132,7,oak)
  for(let x=59;x<190;x+=11)rect(x,152,1,7,walnut)
  panel(53,148,140,5,maple)
  rect(55,149,135,1,honey)
  for(const x of [42,261,285])pot(p,x,x===261?166:173,d.plant)
  for(const x of [37,44,259,274,281])vine(p,x,59,22+rand(35),x%2?2:1)
  if(night){
    rect(0,71,320,129,'#331b4735')
    light(226,116,48,'#ffbe5775')
    light(122,111,62,'#ffed856e')
    light(160,53,70,'#ffb4417a')
  }
  for(const x of [47,196,266])lamp(p,x,84,night)
}
