// Pixel grid shared by the street, the interior and the framed artwork.
export const ink = '#462a39', walnut = '#774137', oak = '#af633b', maple = '#de9250'
export const honey = '#ffd585', milk = '#fff2c5'
export const fabrics = {
  rose: ['#8d3448','#d04b5a','#f67672','#ffb18a'],
  sage: ['#23534a','#39806a','#64ae81','#a2d582'],
  blue: ['#343d6b','#446da4','#64a6c4','#a5dfdc'],
  honey: ['#a04f2d','#d9762c','#ffa939','#ffda70'],
}
export const rooms = {
  garden: { tile:['#234d49','#2e7157','#479364','#65ae72','#a6d673'], wall:'#ffdea1', door:fabrics.sage },
  studio: { tile:['#6f3046','#a3374d','#cc4b54','#ef6a59','#ffa66a'], wall:'#ffebc7', door:fabrics.blue },
  library: { tile:['#393557','#494971','#5f648b','#8387a6','#a8b6cc'], wall:'#e9b27a', door:[ink,walnut,oak,maple] },
}

export function brush(canvas, seed = 902) {
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingEnabled = false
  // Repainting after an edit must not change any grass, wood grain or blossoms.
  function rand(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor(seed / 4294967296 * n)
  }
  function rect(x,y,w,h,c) {
    ctx.fillStyle = c
    ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
  }
  function line(x,y,u,v,c,w=1) {
    const d = Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))))
    for (let i=0;i<=d;i++) rect(x+(u-x)*i/d,y+(v-y)*i/d,w,w,c)
  }
  function oval(x,y,rx,ry,c) {
    for (let j=-ry;j<=ry;j++) {
      const w = Math.round(rx*Math.sqrt(1-(j/(ry+.25))**2))
      rect(x-w,y+j,2*w+1,1,c)
    }
  }
  function panel(x,y,w,h,c,edge=ink) {
    rect(x+1,y,w-2,h,edge)
    rect(x,y+1,w,h-2,edge)
    rect(x+1,y+1,w-2,h-2,c)
  }
  function light(x,y,r,c) {
    const glow=ctx.createRadialGradient(x,y,0,x,y,r)
    glow.addColorStop(0,c)
    glow.addColorStop(1,'#ffb74300')
    rect(x-r,y-r,2*r,2*r,glow)
  }
  function star(x,y,c=milk) {
    rect(x-1,y,3,1,c)
    rect(x,y-2,1,5,c)
  }
  return {ctx,rand,rect,line,oval,panel,light,star}
}

export function leaf(p,x,y,dir=1,shade=false) {
  const {rect}=p
  rect(x,y,dir*3,2,shade?'#2a5946':'#44773e')
  rect(x+dir,y-1,dir*3,2,shade?'#508844':'#85b845')
  rect(x+dir*2,y-2,dir*2,1,shade?'#7cb246':'#c4da51')
}

export function flower(p,x,y,kind=0) {
  const {rect}=p
  const [shade,color,lit]=[
    ['#a23651','#fc656b','#ffb2a0'],['#b56f69','#ffe1ae','#fffce2'],
    ['#883265','#df70a2','#ffc5d0'],['#bc6225','#ffb628','#ffea72'],
  ][kind]
  rect(x-1,y-2,3,6,shade)
  rect(x-2,y-1,5,4,shade)
  rect(x-2,y-1,5,3,color)
  rect(x-1,y-2,3,5,color)
  rect(x-1,y-2,2,1,lit)
  rect(x-2,y-1,1,2,lit)
  rect(x,y,1,1,kind===1?'#de8020':'#ffeb79')
}

export function plant(p,x,y,kind='tulip',size=8) {
  const {line,rect,rand}=p
  for(let i=0;i<5;i++){
    const u=x+(i-2)*3, v=y-size+Math.abs(i-2)*2-rand(3)
    line(x,y,u,v,'#38573d')
    leaf(p,u,v+2,i<2?-1:1,i%2===1)
    if (kind==='fern') leaf(p,u,v-1,i%2?1:-1)
    else if(kind==='daisy') flower(p,u,v-1,i===1?3:1)
    else {
      const c=i%2?'#ef6568':'#ff9993'
      rect(u-1,v-2,3,4,'#a93249')
      rect(u-1,v-3,3,4,c)
      rect(u-1,v-4,1,3,'#ffd1a2')
      rect(u+1,v-4,1,2,c)
    }
  }
}

// Stored palette indices are shared by designs, thumbnails and earned cards.
// Keep their order stable so an older painting retains its original colours.
export const pixelColors = [
  'transparent', ink, walnut, '#b9633e', '#f49b48', '#ffda70', '#fff2cd', '#ffffff',
  '#ac3150', '#f16472', '#ffa7bc', '#825aa6', '#4066a0', '#75cfdf', '#267760', '#89c759',
]
export function isPixelArt(art) {
  return typeof art==='string' && /^px:[0-9a-f]{256}$/.test(art) && /[1-9a-f]/.test(art.slice(3))
}

// Each original piece fits a 32 px square, shared by the window and postcard.
export function paintArt(p,art,x=0,y=0) {
  const {ctx,rect,line,oval,panel,star}=p
  ctx.save()
  ctx.translate(x,y)
  if(isPixelArt(art)){
    for(let i=0;i<256;i++){
      const index=parseInt(art[i+3],16)
      if(index) rect(i%16*2,Math.floor(i/16)*2,2,2,pixelColors[index])
    }
  }else if(art==='sunset'){
    panel(0,2,32,28,oak)
    rect(1,3,30,1,honey)
    rect(2,4,28,24,ink)
    for(const [i,c] of ['#6e64ab','#be76ae','#f59187','#ffb670','#ffdf8a','#fbad75','#b47093'].entries())rect(3,5+i*3,26,3,c)
    oval(18,14,4,4,'#fff5a3')
    rect(9,10,6,1,'#ffe6a7')
    rect(22,12,4,1,'#ffe6a7')
    rect(3,18,26,2,'#c4687b')
    for(let i=0;i<4;i++)rect(14+i,17+2*i,9-2*i,1,'#ffed9d')
    for(let i=0;i<9;i++)rect(3+i,14+i,1,13-i,'#70426b')
    for(let i=0;i<12;i++)rect(17+i,25-Math.floor(i*.8),1,2+Math.floor(i*.8),'#413556')
    for(let i=0;i<3;i++){
      const u=5+2*i
      rect(u,11+i*3,1,13,ink)
      for(let j=0;j<3;j++)rect(u-1,j*2+13+i*3,3,1,ink)
    }
  }else if(art==='book'){
    panel(2,5,27,25,'#823345')
    panel(0,6,32,21,'#af4a42')
    panel(1,7,15,18,honey)
    panel(16,7,15,18,honey)
    for(const u of [2,17]){
      rect(u,7,12,16,'#fff0bd')
      rect(u+2,6,8,1,'#fff0bd')
      for(let i=0;i<5;i++)rect(u+2,11+i*2,8-i%3,1,'#c5874d')
    }
    rect(15,9,2,16,'#a96643')
    rect(21,19,3,12,'#b5263f')
    rect(21,19,1,11,'#ff5945')
    star(16,4,'#ffd44e')
    star(11,2)
    star(24,10,'#ffd44e')
  }else if(art==='cat'){
    oval(16,28,15,2,'#60314180')
    for(const [u,v] of [[26,26],[28,23],[28,20],[27,18]])oval(u,v,2,3,ink)
    for(const [u,v] of [[26,26],[28,23],[28,20],[27,18]])oval(u,v,1,2,'#ee8c43')
    oval(15,22,10,7,ink)
    oval(15,22,9,6,'#ef8c43')
    oval(14,23,5,5,'#ffe2ad')
    for(const u of [8,17])panel(u,25,5,4,milk)
    oval(15,14,12,8,ink)
    oval(15,14,11,7,'#fda54c')
    for(const u of [6,18]){
      for(let i=0;i<7;i++){
        rect(u,i+3,i+2,1,ink)
        rect(u+1,i+4,i,1,'#fda54c')
      }
      rect(u+2,7,2,3,'#eb745d')
      rect(u+3,13,2,3,ink)
      rect(u+2,16,3,1,'#f27f68')
    }
    oval(15,18,5,2,milk)
    rect(14,16,3,1,ink)
    rect(15,17,1,1,ink)
    for(let i=0;i<3;i++)rect(12+i*3,7,1,3,'#b45336')
  }else{
    for(let i=0;i<11;i++){
      const w=12-i
      rect(16-w,13+i,2*w+1,1,'#925343')
      rect(17-w,13+i,2*w-1,1,i<4?maple:honey)
    }
    for(const [u,v] of [[6,16],[10,10],[15,5],[21,7],[26,12],[19,14],[12,16]]){
      line(16,25,u,v,'#39683e')
      leaf(p,u,v,-1)
      leaf(p,u,v+1,1,true)
    }
    for(const [u,v,k] of [[8,9,1],[16,5,0],[22,7,3],[5,14,2],[25,14,1],[17,13,1],[12,16,3],[21,16,0],[11,10,0]])flower(p,u,v,k)
    for(let i=0;i<7;i++){
      rect(13-i,24+i,7+i*2,1,'#aa6046')
      rect(14-i,24+i,5+i*2,1,'#ffe7a4')
    }
    for(let i=0;i<8;i++){
      rect(5+i,16+i,3,1,milk)
      rect(25-i,16+i,2,1,milk)
    }
    panel(10,22,6,5,'#ec465b')
    panel(16,22,6,5,'#ec465b')
    rect(15,23,3,2,'#ffc16b')
    rect(11,22,3,1,'#ff9780')
    line(14,26,11,31,'#cf4056',2)
    line(19,26,21,30,'#cf4056',2)
  }
  ctx.restore()
}
