// 小楠原图的两张侧身是同一只脚领步。保留两种摆臂，按鞋底落点
// 分别绘制远腿和近腿。坐标使用原图的 1774 × 887 像素空间。
const width=256, height=512
export const sole=42/887
// 脚踝横向位置、提脚高度、鞋尖旋转角。前半步着地，后半步抬起向前。
const step=[
  [116,0,-.18],[58,0,0],[0,0,0],[-58,0,0],
  [-116,25,.46],[-108,53,.64],[-40,42,.27],[51,20,-.12]
]

// 地面只需托住接近落地的鞋底。两只脚交错时，不能沿用跨步时的宽度。
// 单位为米，对应宽 1.66 米的侧身图，向左走时随画面一起翻转。
export const sideSoles=[[-.32,.59],[-.12,.45],[-.09,.26],[-.28,.22]]

function side(ctx,image,phase){
  const swing=phase<2||phase>=6
  const center=swing?644:1102
  const lift=[0,4,12,6][phase%4]
  ctx.translate(224-center,0)
  function leg(index){
    const [x,up,turn]=step[index]
    ctx.save()
    ctx.translate(center+x,794-up)
    // 小腿上端藏在裙摆里，脚踝随绣鞋转动。
    ctx.fillStyle='#f6cbbd'
    ctx.strokeStyle='#563139'
    ctx.lineWidth=4
    ctx.beginPath()
    ctx.moveTo(-28-x*.49,-115)
    ctx.lineTo(19-x*.49,-115)
    ctx.rotate(turn)
    ctx.lineTo(14,3)
    ctx.lineTo(-14,3)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.drawImage(image,1198,793,116,55,-29,-1,116,55)
    ctx.restore()
  }
  leg((phase+4)%8)
  ctx.save()
  ctx.globalCompositeOperation='source-atop'
  ctx.fillStyle='rgba(54,23,50,.46)'
  ctx.fillRect(center-224,0,448,887)
  ctx.restore()
  leg(phase)
  ctx.translate(0,-lift)
  // 沿裙摆裁掉原来固定在同一侧的腿。
  if(swing){
    ctx.save()
    ctx.clip(new Path2D('M735 713H786V757Q761 778 735 778Z'))
    ctx.drawImage(image,690,716,45,65,735,713,51,65)
    ctx.restore()
  }
  else ctx.drawImage(image,1175,751,30,29,1205,748,32,29)
  const hem=swing
    ? 'M421 0H866V743H784L770 723L736 746L755 777L711 810H581L563 758L543 741L520 760H421Z'
    : 'M881 0H1324V769H1237L1207 773L1178 804H1055L1042 747L1016 731L991 748H881Z'
  ctx.clip(new Path2D(hem))
  ctx.drawImage(image,0,0)
}

function straight(ctx,image,frame){
  const back=frame>=4, phase=frame%4
  ctx.translate(224-(back?1550:211),0)
  if(!back&&phase%2===0){
    ctx.drawImage(image,0,0,416,887,0,0,416,887)
    return
  }
  const lift=phase%2?10:0
  for(const dir of [-1,1]){
    const up=phase===(dir<0?1:3)?26:0
    ctx.save()
    if(up)ctx.filter='brightness(82%)'
    ctx.translate((back?1555:233)+dir*22,845-up)
    ctx.scale(-dir,1)
    ctx.fillStyle='#efbba8'
    ctx.strokeStyle='#583038'
    ctx.lineWidth=3
    ctx.fillRect(-14,-112,28,86)
    ctx.strokeRect(-14,-112,28,86)
    if(back){
      const h=up?61:39
      ctx.beginPath()
      ctx.moveTo(-14,-h)
      ctx.lineTo(14,-h)
      ctx.lineTo(21,-h*.62)
      ctx.lineTo(22,0)
      ctx.lineTo(-22,0)
      ctx.closePath()
      ctx.clip()
      ctx.drawImage(image,1534,781,44,62,-22,-h,44,h)
    }else ctx.drawImage(image,191,810,42,36,-20,-36,42,36)
    ctx.restore()
  }
  ctx.translate(0,-lift)
  if(back)ctx.drawImage(image,1498,716,43,80,1525,710,62,77)
  else ctx.drawImage(image,163,770,29,36,187,762,87,36)
  ctx.clip(new Path2D(back
    ? 'M1340 0H1760V819H1579L1583 727Q1563 719 1543 721L1537 797H1340Z'
    : 'M0 0H415V817H273L264 787L236 785L229 793L197 794L193 807H0Z'))
  ctx.drawImage(image,0,0)
}

// 按需生成一次，自己和其他居民共用。上排正背面，下排完整的侧身步态。
function build(image){
  const atlas=document.createElement('canvas')
  atlas.width=8*width
  atlas.height=2*height
  const ctx=atlas.getContext('2d')
  for(let frame=0;frame<16;frame++){
    const phase=frame%8
    ctx.save()
    ctx.translate(phase*width,frame<8?0:height)
    ctx.beginPath()
    ctx.rect(0,0,width,height)
    ctx.clip()
    ctx.scale(width/448,height/887)
    if(frame<8)straight(ctx,image,frame)
    else side(ctx,image,phase)
    ctx.restore()
  }
  return atlas
}

let pending
export function hostAtlas(){
  if(!pending)pending=new Promise(resolve=>{
    const image=new Image()
    image.onload=()=>resolve(image)
    image.onerror=()=>{
      image.onerror=()=>resolve(null)
      image.src='/nanqi-traveler.png'
    }
    image.src='/nanqi-traveler.webp'
  }).then(image=>image&&build(image))
  return pending
}

export function drawHost(canvas,frame){
  if(canvas.dataset.frame===String(frame))return
  canvas.dataset.frame=frame
  hostAtlas().then(atlas=>{
    if(!atlas||canvas.dataset.frame!==String(frame))return
    const ctx=canvas.getContext('2d')
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(atlas,frame%8*width,frame<8?0:height,width,height,0,0,canvas.width,canvas.height)
  })
}
