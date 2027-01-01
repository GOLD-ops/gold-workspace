import test from 'node:test'
import assert from 'node:assert/strict'
import { scenes, stamps, drawPaper, printCard, printWidth, printHeight } from '../src/views/shops/official/printArt.js'

test('印画社的风景可重复印刷，切换图案只改变邮票区域',()=>{
  function paint(scene,stamp){
    const pixels=[]
    const gradient=()=>({addColorStop(){}})
    const ctx={
      createLinearGradient:gradient,createRadialGradient:gradient,clearRect(){},
      fillRect(x,y,w,h){pixels.push([x,y,w,h,String(this.fillStyle)])}
    }
    const canvas={getContext:()=>ctx}
    drawPaper(canvas,scene,stamp)
    assert.equal(printWidth/canvas.width,8)
    assert.equal(printHeight/canvas.height,8)
    return pixels
  }
  for(const [i] of scenes.entries()){
    const first=paint(i,0)
    assert.deepEqual(first,paint(i,0))
    assert.notDeepEqual(first,paint((i+1)%scenes.length,0))
    for(let j=1;j<stamps.length;j++){
      const other=paint(i,j)
      assert.notDeepEqual(first,other)
      const outside=([x,y])=>x<178||y<100
      assert.deepEqual(first.filter(outside),other.filter(outside))
    }
  }
})

test('高清明信片保留完整短句和署名，长句与邮票有间距',()=>{
  const text=[]
  const ctx={
    drawImage(image,x,y,w,h){assert.deepEqual([x,y,w,h],[0,0,1920,1200])},
    measureText:t=>({width:t.length*86}),
    fillText(t,x,y,w){text.push({t,x,y,w,font:this.font})}
  }
  const draw=author=>printCard({getContext:()=>ctx},{},'风'.repeat(22),author,0)
  draw('小楠')
  assert.equal(text[0].t,'风'.repeat(22))
  assert.ok(text[0].x+text[0].w<196*8)
  assert.ok(parseInt(text[0].font.split(' ')[1])<86)
  assert.ok(text[2].t.includes('小楠'))
  text.length=0
  draw('  ')
  assert.equal(text.length,2)
})
