<template>
  <div class="shop-scene official-scene" :class="[kind,{compact,night}]" :data-kind="kind">
    <canvas ref="painting" width="320" height="200" aria-hidden="true"/>
    <template v-if="!compact">
      <i v-for="([x,y],i) in lights" :key="i" class="spark"
        :style="{left:x+'%',top:y+'%',animationDelay:-i*.67+'s'}" aria-hidden="true"/>
      <canvas class="floor" width="320" height="200" ref="actor" tabindex="0"
        aria-label="店内走动，点击地板或使用方向键移动，按回车使用工作台"
        @keydown="key" @click="walk" @blur="stop"/>
      <button class="bench" type="button" aria-label="使用工作台" title="使用工作台" @click="use">
        <i aria-hidden="true"/>
      </button>
    </template>
  </div>
</template>

<script setup>
import { computed, inject, onUnmounted, ref, watchEffect } from 'vue'
import { hostAtlas } from '../../hostWalk.js'
import { paintScene } from './sceneArt.js'

const props=defineProps({kind:{type:String,required:true},night:Boolean,compact:Boolean})
const emit=defineEmits(['use'])
const painting=ref(null),actor=ref(null)
const resident=inject('resident',null)
const lights=computed(()=>props.kind==='star'
  ?[[7,14],[15,31],[24,59],[38,35],[59,16],[65,44],[80,21],[92,36],[87,81],[68,89],[26,74],[44,69]]
  :[[9,26],[28,16],[39,30],[61,23],[72,50],[90,27],[83,82],[18,75]])

let sprite,host=false,x=160,y=168,frame=0,distance=0,destination,previous,reduced=false
const keys={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],
  KeyA:[-1,0],KeyD:[1,0],KeyW:[0,-1],KeyS:[0,1]}

watchEffect(()=>{
  if(painting.value)paintScene(painting.value,props.kind,props.night,props.compact)
})
watchEffect(onCleanup=>{
  if(!actor.value)return
  const profile=resident?.value
  const avatar=profile?.avatar
  let current=true
  onCleanup(()=>{current=false})
  sprite=null
  const load=async()=>{
    const atlas=profile?.is_admin&&await hostAtlas()
    if(!current)return
    host=!!atlas
    if(atlas){
      sprite=atlas
      draw()
      return
    }
    const image=new Image()
    image.onload=()=>{
      if(!current)return
      sprite=image
      draw()
    }
    image.src=avatar==='boy'?'/resident-boy.svg':'/resident-girl.svg'
  }
  load()
})

function draw(dx=0,dy=0) {
  const ctx=actor.value?.getContext('2d')
  if(!ctx||!sprite)return
  const phase=Math.floor(distance/3)%8
  const side=Math.abs(dx)>Math.abs(dy)*.45
  const index=host
    ? (side?8+phase:(dy<0?4:0)+Math.floor(phase/2))
    : (side?1+Math.floor(phase/4):dy<0?3:0)
  const columns=host?8:4
  const w=sprite.width/columns,h=sprite.height/(host?2:1)
  const width=host?24:28,height=host?48:42
  ctx.clearRect(0,0,320,200)
  ctx.save()
  ctx.imageSmoothingEnabled=host
  if(host)ctx.imageSmoothingQuality='high'
  ctx.translate(Math.round(x),Math.round(y))
  ctx.fillStyle='#401c4266'
  ctx.fillRect(-10,-3,20,4)
  ctx.fillRect(-8,-4,16,6)
  if(side&&dx<0)ctx.scale(-1,1)
  const bob=!host&&phase%4>1?1:0
  ctx.drawImage(sprite,index%columns*w,Math.floor(index/columns)*h,w,h,-width/2,2-height-bob,width,height)
  ctx.restore()
}

function stop(){
  cancelAnimationFrame(frame)
  frame=0
  destination=null
  distance=0
  draw()
}

function tick(now){
  const dx=destination.x-x,dy=destination.y-y
  const left=Math.hypot(dx,dy)
  const step=Math.max(0,Math.min(50,now-previous))*.18
  if(left<=step||reduced){
    const {use}=destination
    x=destination.x
    y=destination.y
    stop()
    if(use)emit('use')
    return
  }
  x+=dx/left*step
  y+=dy/left*step
  distance+=step
  draw(dx,dy)
  previous=now
  frame=requestAnimationFrame(tick)
}

// Actor coordinates refer to the soles. Side furniture ends at 68 and
// begins at 252, and the worktop projects to y=108.
function move(u,v,use=false){
  destination={x:Math.max(84,Math.min(236,u)),y:Math.max(116,Math.min(192,v)),use}
  if(!frame){
    reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    previous=performance.now()
    frame=requestAnimationFrame(tick)
  }
}
function use(){
  actor.value.focus({preventScroll:true})
  move(160,132,true)
}
function walk(e){
  actor.value.focus({preventScroll:true})
  const box=actor.value.getBoundingClientRect()
  move((e.clientX-box.left)*320/box.width,(e.clientY-box.top)*200/box.height)
}
function key(e){
  if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
  if(e.key==='Enter'||e.code==='Space'){
    e.preventDefault()
    if(!e.repeat)use()
    return
  }
  const step=keys[e.code]
  if(!step)return
  e.preventDefault()
  move(x+step[0]*14,y+step[1]*14)
}
onUnmounted(stop)
</script>

<style scoped>
.official-scene{position:relative;aspect-ratio:8/5;isolation:isolate;width:100%;overflow:hidden;user-select:none}
canvas{display:block;width:100%;height:100%;image-rendering:pixelated}
.floor{position:absolute;inset:0;cursor:crosshair;touch-action:manipulation}
.floor:focus-visible{outline:2px dashed #fff0b3;outline-offset:-4px}
.bench{position:absolute;left:34%;width:32%;top:8%;height:47%;border:0;background:none;margin:0;padding:0;appearance:none;cursor:pointer;touch-action:manipulation}
.bench:is(:hover,:focus-visible){outline:2px dashed #fff8be;outline-offset:1px;box-shadow:0 0 13px #ffeb85,inset 0 0 20px #ffffaf78}
.bench i{position:absolute;top:-10%;left:41%;width:18%;height:14%;background:#522634;clip-path:polygon(0 0,100% 0,100% 45%,50% 100%,0 45%)}
.bench i::after{content:'';position:absolute;inset:14% 10% 22%;background:#ffec6d;clip-path:inherit}
.spark{pointer-events:none;position:absolute;width:1%;height:1.5%;background:#fff6b1;box-shadow:0 0 .75em #ffeb44}
.star .spark{background:#ecffa0;box-shadow:0 0 .6em .1em #d2f375}
@media(prefers-reduced-motion:no-preference){
  .spark{animation:firefly 3.5s ease-in-out infinite alternate}
  .bench i{animation:float 1.2s ease-in-out infinite alternate}
}
@keyframes firefly{0%,20%{opacity:.1;transform:translate(0,0)}75%{opacity:1}100%{transform:translate(160%,-180%);opacity:.7}}
@keyframes float{to{transform:translateY(25%)}}
</style>
