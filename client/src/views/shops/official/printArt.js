import { brush, flower, ink, milk } from '../shopPixels.js'

// Draw on the town's pixel grid. The final print uses a separate, larger
// canvas so that the handwriting remains sharp even on high-density screens.
export const scenes = [
  { name:'樱花溪', line:'桥边的花开了，等你一起去看。', draw:spring },
  { name:'落日港', line:'把今天最后一缕阳光，寄给你。', draw:harbor },
  { name:'雪灯夜', line:'雪下了一整夜，窗前的灯还亮着。', draw:winter }
]
export const stamps = ['红心','星星','花朵']
const paper='#fff5d9'

function sky(p,colors) {
  const g=p.ctx.createLinearGradient(0,0,0,68)
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
  p.rect(0,0,240,100,g)
}
function hills(p,y,shade) {
  for(let x=0;x<240;x++) {
    const top=y+9*Math.sin((x+y)/23)+4*Math.sin(x/9)+p.rand(2)
    p.rect(x,top,1,100,shade)
  }
}
function lake(p,y,light,colors){
  p.rect(0,y,240,100,colors[0])
  for(let i=0;i<190;i++){
    p.rect(p.rand(240),y+p.rand(98-y),2+p.rand(10),1,colors[1+p.rand(2)])
  }
  for(let j=y;j<98;j++) {
    const w=2+p.rand(8)+Math.floor((j-y)/4)
    p.rect(light-w+p.rand(6),j,w*2,1,colors[3+p.rand(2)])
  }
}
function cottage(p,x,y,r,snow=false){
  const {rect,line,panel,light}=p
  rect(x-r,y-r,2*r,r,ink)
  rect(x-r+1,y-r,2*r-2,r-1,snow?'#96514c':'#ffda99')
  rect(x-r+3,y-r*1.8,4,r,ink)
  rect(x-r+4,y-r*1.8,2,r,'#a25940')
  for(let i=0;i<r;i++) {
    rect(x-i-3,y-2*r+i,2*i+6,1,ink)
    if(i>0)rect(x-i-1,y-2*r+i,2*i+2,1,snow?'#e8f3ff':i%3?'#dd583b':'#ff8d57')
  }
  rect(x-r-2,y-r,2*r+4,2,ink)
  rect(x-r+1,y-r+2,2*r-2,1,'#69333766')
  line(x,y-r+2,x,y-1,ink,1)
  if(r<9)return
  for(const dx of [-r+3,4]){
    panel(x+dx,y-r+4,r-6,r-6,snow?'#ffc758':'#6aa2aa')
    const cx=x+dx+Math.floor((r-6)/2)
    rect(cx,y-r+5,1,r-8,'#ffebaa')
    if(snow) {
      rect(x+dx+1,y-r+7,r-8,1,'#9a5843')
      rect(cx,y-r+5,1,r-8,'#9a5843')
      light(cx,y-r+7,13,'#ffbb5599')
    }
  }
}
function spring(p){
  const {rect,oval,line,rand}=p
  sky(p,['#459ed7','#8bdeea','#fff9d6'])
  for(let i=0;i<8;i++){
    const x=rand(220),y=13+rand(24)
    oval(x,y,11,3,'#fff9df')
    oval(x+6,y-3,6,4,'#fff9df')
    rect(x-18,y+2,40,1,'#fff9df')
  }
  hills(p,45,'#78b3b1')
  hills(p,55,'#518c79')
  for(const [x,r] of [[74,7],[101,11],[117,8],[157,12],[176,9]])cottage(p,x,66,r)
  rect(0,66,240,5,'#336353')
  rect(0,66,240,2,'#c9dd65')
  lake(p,71,97,['#50b6c3','#99e0d7','#378ba5','#fff9d7','#93ddd9'])
  // A stream narrows between two grassy banks.
  for(const x of [35,254]) {
    oval(x,92,70,12,'#276f65')
    oval(x,88,70,12,'#69944a')
    oval(x,86,68,10,'#c0d85a')
  }
  for(let x=98;x<197;x++){
    const y=70+Math.floor((x-147)**2/180)
    rect(x,y,1,5,'#58404a')
    rect(x,y,1,2,'#df7741')
    rect(x,y-5,1,1,'#863544')
    if((x-98)%12===0){
      rect(x,y-7,2,13,'#693747')
      rect(x,y-7,2,2,'#ffd96f')
      if((x-98)%24===0&&x!==146)rect(x,y+5,3,10,'#633f3d')
    }
  }
  // A tiny traveler in a red scarf.
  rect(130,62,5,8,ink)
  oval(132,58,4,4,ink)
  rect(133,58,4,4,'#ffcca4')
  rect(135,59,1,1,ink)
  rect(130,61,6,2,'#e43836')
  line(123,60,130,62,'#e43836',2)
  rect(130,64,5,3,'#d4464e')
  line(15,98,35,31,ink,9)
  line(31,45,81,18,ink,5)
  line(25,62,4,45,ink,4)
  line(17,83,33,34,'#996050',3)
  line(234,60,215,16,ink,5)
  for(const [x,y] of [[0,41],[8,12],[43,9],[79,6],[53,26],[19,24],[238,36],[207,16],[233,3]]){
    for(let i=0;i<35;i++){
      const u=x-22+rand(44),v=y-9+rand(18),r=4+rand(9)
      oval(u,v,r,6,'#c65b7d')
      oval(u,v-3,r,6,'#ff99a8')
      oval(u,v-6,r-2,4,'#ffcfce')
      rect(u,v-7,3,1,'#fff3db')
    }
  }
  for(let i=0;i<56;i++)rect(rand(240),24+rand(70),2,1,'#ffd1da')
  for(let i=0;i<50;i++) {
    const x=i%2?rand(74):240-rand(65),y=88+rand(14)
    oval(x,y,9,6,'#2a6d5a')
    oval(x,y-2,7,4,'#93bb49')
    flower(p,x,y-4,rand(3))
  }
}

function harbor(p){
  const {rect,line,oval,light,rand}=p
  sky(p,['#6d61a5','#df7393','#ffae6b','#ffe48e'])
  for(let i=0;i<34;i++)rect(rand(230),12+rand(44),7+rand(36),1+rand(2),'#ffca9877')
  light(147,50,58,'#fff37d')
  oval(147,50,18,18,'#fffac6')
  hills(p,66,'#b15c71')
  lake(p,67,147,['#95557a','#633f6b','#e68286','#ffc765','#fff79f'])
  for(let i=0;i<8;i++){
    const x=76+rand(127),y=14+rand(23)
    line(x-3,y-2,x,y,ink)
    line(x,y,x+3,y-2,ink)
  }
  for(let i=0;i<2;i++){
    const x=i?186:96,y=i?80:75,h=i?16:9
    rect(x,y-h,1,h,ink)
    for(let j=1;j<h-1;j++)rect(x-1,y-j,-(h-j)/2,1,milk)
    rect(x-h/2-2,y,h,2,'#532f58')
  }
  // The lantern and striped, tapered lighthouse.
  for(let i=0;i<47;i++){
    const w=7+Math.floor(i/9)
    rect(46-w,30+i,2*w,1,ink)
    rect(47-w,30+i,2*w-2,1,i%20<10?'#ffd797':'#c4454e')
    rect(47-w,30+i,w-1,1,'#4b285d66')
    if(i%14<5)rect(49,30+i,3,1,ink)
  }
  rect(37,20,18,11,ink)
  rect(39,21,14,8,'#fff19a')
  for(let i=0;i<8;i++)rect(45-i,12+i,2*i+2,1,'#662743')
  line(46,9,46,12,ink)
  rect(34,30,24,3,ink)
  light(46,24,23,'#fff688ce')
  cottage(p,24,79,12)
  for(let x=0;x<110;x++){
    const y=68+Math.floor(x*x/360)+rand(3)
    rect(x,y,1,40,'#3d2a4c')
    rect(x,y,1,4,'#9d4555')
  }
  for(let i=0;i<16;i++){
    const x=170+rand(70)
    line(x,100,x-4,80+rand(16),'#49294e',2)
  }
}
function winter(p){
  const {rect,oval,light,star,rand}=p
  sky(p,['#182452','#405796','#96cacf'])
  light(85,27,30,'#ffe09988')
  oval(85,27,12,12,'#fff5c3')
  hills(p,55,'#43528d')
  hills(p,66,'#303f6b')
  rect(0,76,240,26,'#aac8e7')
  oval(123,83,108,8,'#fffafe')
  for(let i=0;i<32;i++)rect(80+rand(78),78+rand(20),8,1,'#ffe4b2')
  cottage(p,145,77,12,true)
  cottage(p,112,81,19,true)
  for(const [x,y,h] of [[31,78,49],[175,78,47],[66,80,41],[16,94,78],[213,85,71],[192,90,51],[44,95,61],[233,102,87]]) {
    rect(x-2,y-h,4,h,'#233452')
    for(let j=1;j<=4;j++) {
      for(let r=0;r<h/3;r++) {
        const w=Math.floor(1+r*(.37+.14*j)),v=y-h+Math.floor(j*h/7)+r
        rect(x-w,v,w*2,1,r<h/4?'#6888bd':'#132747')
        rect(x-w,v,w+1,1,r<h/4?'#e2f1fa':'#254165')
      }
    }
  }
  for(let i=0;i<175;i++) {
    const x=rand(240),y=rand(97)
    if(i%16===0)star(x,y)
    else rect(x,y,1,1,'#ffffffcf')
  }
}

export const printWidth=1920
export const printHeight=1200

function postage(p,stamp) {
  const {rect,star,oval}=p
  const x=212,y=121
  // A perforated stamp with a miniature pixel emblem.
  rect(x-15,y-16,31,33,'#d1966e')
  for(let i=-15;i<16;i+=5) {
    rect(x+i-1,y-16,3,33,paper)
    rect(x-15,y+i-1,31,3,paper)
  }
  rect(x-14,y-15,29,31,'#e8bb84')
  rect(x-13,y-14,27,29,paper)
  rect(x-12,y-13,25,27,['#df6959','#3d5379','#489282'][stamp])
  if(stamp===0) {
    for(const [i,w] of [5,8,8,8,7,6,5,4,3,2,1].entries()){
      if(i===0){rect(x-6,y-6,4,1,paper);rect(x+3,y-6,4,1,paper)}
      else rect(x-w,y-6+i*1.2,2*w+1,2,paper)
    }
  }else if(stamp===1){
    for(let i=-9;i<=9;i++){
      const w=Math.floor(10/(Math.abs(i)+1))
      rect(x-w,y+i,2*w+1,1,'#ffdc71')
    }
    star(x-7,y+7)
    star(x+7,y-7)
  }else{
    for(const [dx,dy] of [[-5,0],[0,-5],[5,0],[0,5]])oval(x+dx,y+dy,4,4,paper)
    oval(x,y,3,3,'#ffab44')
  }
  for(let i=0;i<3;i++)for(let j=0;j<23;j++)rect(179+j,127+3*i+Math.sin(j/4),1,1,'#61374599')
}

export function drawPaper(canvas,scene,stamp){
  canvas.width=240
  canvas.height=150
  const p=brush(canvas),{rect}=p
  scenes[scene].draw(p)
  rect(0,0,240,7,paper)
  rect(0,0,7,150,paper)
  rect(233,0,7,150,paper)
  rect(0,98,240,52,paper)
  for(let i=0;i<24;i++)for(let row=0;row<3;row++){
    const x=10*i+row
    const c=i%2?'#d5574d':'#397b81'
    rect(x,row,6,1,c)
    rect(x,row+147,6,1,c)
  }
  postage(p,stamp)
}

export function printCard(canvas,illustration,line,author,scene) {
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(illustration,0,0,printWidth,printHeight)
  function lettering(text,x,y,size,width,color){
    const font=n=>'bold '+n+'px "Noto Serif CJK SC", "Songti SC", STSong, serif'
    ctx.font=font(size)
    const measured=ctx.measureText(text).width
    if(measured>width)ctx.font=font(Math.floor(size*width/measured))
    ctx.fillStyle=color
    ctx.fillText(text,x,y,width)
  }
  lettering(line,90,938,86,1380,ink)
  lettering('楠栖镇   /   '+scenes[scene].name,94,1090,49,620,'#286153')
  ctx.textAlign='right'
  if(author.trim())lettering('—  '+author.trim(),1390,1090,56,650,'#865338')
  ctx.textAlign='start'
}
