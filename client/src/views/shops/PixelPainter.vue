<template>
  <section class="painter" aria-label="创作像素画" @keydown.esc.stop="emit('cancel')"
    @keydown.ctrl.z.prevent.stop="undo" @keydown.meta.z.prevent.stop="undo">
    <div class="tools">
      <strong>像素画板</strong>
      <button type="button" class="link" :disabled="!history.length || drawing" @click="undo">撤销笔画</button>
      <button type="button" class="link" :disabled="!valid || drawing" @click="clear">清空</button>
    </div>
    <div class="board checker" ref="board" role="grid" aria-label="16 × 16 像素画布"
      @pointerdown="begin" @pointermove="drag" @pointerup="finish"
      @pointercancel="finish" @lostpointercapture="finish" @keydown="key">
      <div v-for="(row,y) in rows" :key="y" role="row">
        <span v-for="(color,x) in row" :key="x" role="gridcell"
          :aria-label="(y+1)+' 行 '+(x+1)+' 列，'+(color ? names[color] : '透明')"
          :style="{ backgroundColor:pixelColors[color] }" :tabindex="cursor===y*16+x ? 0 : -1"
          @focus="cursor=y*16+x" @click="tap(y*16+x)"/>
      </div>
    </div>
    <div class="palette" role="group" aria-label="调色板">
      <button v-for="(color,i) in pixelColors" :key="i" type="button"
        :style="{backgroundColor:color}" :class="{checker:i===0}"
        :aria-label="names[i]" :aria-pressed="selected===i" :title="names[i]"
        @click="selected=i"/>
    </div>
    <small>已选{{ names[selected] }}。点按或拖动画画，方向键移动，空格上色。</small>
    <div class="tools">
      <button type="button" class="btn" @click="emit('cancel')">取消</button>
      <button type="button" class="btn primary" :disabled="!valid || drawing" @click="apply">应用作品</button>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { isPixelArt, pixelColors } from './shopPixels.js'

const props=defineProps({art:String})
const emit=defineEmits(['apply','cancel'])
const names=['橡皮擦','墨紫','栗棕','陶土','橘橙','金黄','奶油','雪白',
  '莓红','珊瑚','樱粉','藤紫','靛蓝','天蓝','松绿','嫩绿']
const board=ref(null)
const selected=ref(1), cursor=ref(0)
const blank='0'.repeat(256)
const pixels=ref(isPixelArt(props.art)?props.art.slice(3):blank)
const rows=computed(()=>Array.from({length:16},(_,i)=>
  Array.from(pixels.value.slice(i*16,i*16+16),c=>parseInt(c,16))))
const history=ref([])
const drawing=ref(false)
const valid=computed(()=>isPixelArt('px:'+pixels.value))

function remember(before) {
  if(before!==pixels.value) history.value.push(before)
}
function clear(){
  const before=pixels.value
  pixels.value=blank
  remember(before)
}
function undo(){
  if(!drawing.value && history.value.length) pixels.value=history.value.pop()
}
function apply(){
  if(!drawing.value && valid.value) emit('apply','px:'+pixels.value)
}

// Interpolate between pointer samples so even a fast swipe leaves a continuous line.
function stroke(from,to,color) {
  const x=from%16, y=Math.floor(from/16)
  const dx=to%16-x, dy=Math.floor(to/16)-y
  const steps=Math.max(1,Math.abs(dx),Math.abs(dy))
  const cells=pixels.value.split('')
  for(let n=0;n<=steps;n++){
    const u=Math.round(x+n*dx/steps), v=Math.round(y+n*dy/steps)
    cells[16*v+u]=color.toString(16)
  }
  pixels.value=cells.join('')
}
function tap(i,color=selected.value) {
  if(drawing.value) return
  const before=pixels.value
  stroke(i,i,color)
  remember(before)
}
let pointer, previous, start, paint
function cellAt(event){
  const box=board.value.getBoundingClientRect()
  const x=Math.floor((event.clientX-box.left)*16/box.width)
  const y=Math.floor((event.clientY-box.top)*16/box.height)
  return x<0 || x>15 || y<0 || y>15 ? null : y*16+x
}
function begin(event){
  if(drawing.value || event.button!==0) return
  const i=cellAt(event)
  if(i===null) return
  event.preventDefault()
  pointer=event.pointerId
  board.value.setPointerCapture(pointer)
  drawing.value=true
  paint=selected.value
  start=pixels.value
  previous=cursor.value=i
  stroke(i,i,paint)
}
function drag(event){
  if(!drawing.value || pointer!==event.pointerId) return
  const i=cellAt(event)
  if(i!==null && previous!==i){
    stroke(previous??i,i,paint)
    cursor.value=i
  }
  previous=i
}
function finish(event){
  if(!drawing.value || pointer!==event.pointerId) return
  if(event.type==='pointerup') drag(event)
  drawing.value=false
  remember(start)
}
function key(event){
  if(drawing.value || event.metaKey || event.ctrlKey || event.altKey) return
  const i=cursor.value, x=i%16
  switch(event.key){
    case 'ArrowLeft': if(x>0) cursor.value--; break
    case 'ArrowRight': if(x<15) cursor.value++; break
    case 'ArrowUp': if(i>=16) cursor.value-=16; break
    case 'ArrowDown': if(i<240) cursor.value+=16; break
    case ' ': case 'Enter': tap(i); break
    case 'Delete': case 'Backspace': tap(i,0); break
    default: return
  }
  event.preventDefault()
  event.stopPropagation()
  if(cursor.value!==i) board.value.querySelectorAll('[role=gridcell]')[cursor.value].focus()
}
</script>

<style scoped>
.painter { display:grid; width:min(100%,344px); margin-inline:auto; gap:10px }
.tools { display:flex; align-items:center; justify-content:space-between; gap:4px; flex-wrap:wrap }
.tools strong { margin-right:auto }
.tools .link { font-size:14px }
.tools .link:disabled { opacity:.48; cursor:default; text-decoration:none }
.checker {
  background:conic-gradient(#fef7e8 25%,#e6d6c6 0 50%,#fef7e8 0 75%,#e6d6c6 0) 0 0 / 12.5% 12.5%;
}
.board {
  display:grid;
  grid-template-rows:repeat(16,1fr);
  width:100%;
  aspect-ratio:1;
  box-shadow:0 0 0 2px var(--edge),0 4px #c17e49;
  touch-action:none;
  user-select:none;
  cursor:crosshair;
}
.board [role=row] { display:grid; grid-template-columns:repeat(16,1fr) }
.board [role=gridcell] { box-shadow:inset 1px 1px #62473830 }
.board [role=gridcell]:is(:hover,:focus-visible) {
  z-index:1;
  outline:2px solid #fff;
  outline-offset:-3px;
  box-shadow:inset 0 0 0 4px var(--edge);
}
.palette { display:grid; grid-template-columns:repeat(8,1fr); gap:6px; margin-top:6px }
.palette button {
  position:relative;
  cursor:pointer;
  padding:0;
  min-width:0;
  min-height:28px;
  aspect-ratio:1;
  border:1px solid #6a453a;
  border-radius:5px;
  box-shadow:inset 0 2px #fff4,inset 0 -3px #4a192422;
}
.palette .checker { background-size:60% 60% }
.palette .checker::after {
  content:'';
  position:absolute;
  top:47%; left:7%;
  width:86%; height:2px;
  background:#ae354c;
  rotate:-45deg;
}
.palette button[aria-pressed=true] { box-shadow:0 0 0 2px #fff9d5,0 0 0 4px var(--edge) }
.palette button:focus-visible { outline-offset:4px }
</style>
