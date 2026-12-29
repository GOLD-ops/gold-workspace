<template>
  <div class="shop-scene" :class="{ compact, editing, night }">
    <canvas ref="canvas" width="320" height="200" aria-hidden="true" />
    <template v-if="!inside && !compact">
      <span class="shop-sign" :class="design.sign" :style="{ fontSize: nameSize }">
        {{ design.name || '我的小店' }}
      </span>
      <span class="shop-status">{{ open ? '营业中' : '筹备中' }}</span>
    </template>
    <template v-if="!compact">
      <i v-for="([x,y],i) in sparks" :key="i" class="spark"
        :style="{left:x+'%',top:y+'%',animationDelay:-i*.62+'s'}" aria-hidden="true"/>
      <button v-for="part in parts" :key="part.id+(part.side||'')" type="button"
        class="target" :class="{ active: selected===part.id, vacant: part.slot != null }"
        :aria-label="part.label" :title="part.label" :style="position(part.box)"
        @click.stop="part.slot == null ? emit('part',part.id) : emit('place',part.slot)">
        <span v-if="part.slot != null" aria-hidden="true">+</span>
      </button>
    </template>
  </div>
</template>

<script setup>
import { computed, ref, watchEffect } from 'vue'
import { furniture } from './catalog.js'
import { brush } from './shopPixels.js'
import { drawFacade, facadeParts } from './shopFacade.js'
import { drawRoom, roomParts, slots } from './shopRoom.js'

const props = defineProps({
  design:{ type:Object, required:true }, inside:Boolean, editing:Boolean, night:Boolean,
  open:Boolean, selected:String, title:String, compact:Boolean,
})
const emit = defineEmits(['part','place'])
const canvas = ref(null)
watchEffect(() => {
  if(!canvas.value) return
  const pen = brush(canvas.value)
  if(props.inside) drawRoom(pen,props.design,props.night)
  else drawFacade(pen,props.design,props.night,props.open,props.compact)
})

const nameSize = computed(() => Math.min(4.6,34/Math.max(1,Array.from(props.design.name||'').length))+'cqw')
const sparks = computed(() => props.inside
  ? [[12,27],[55,16],[68,28],[89,56],[14,78]]
  : [[10,17],[82,8],[92,38],[32,54],[44,51],[5,71],[81,75]])
function position([x,y,w,h]) {
  return { left:x/3.2+'%', top:y/2+'%', width:w/3.2+'%', height:h/2+'%' }
}

const parts = computed(() => {
  const title = props.title || props.design.title
  if(!props.inside){
    const labels = {sign:'招牌',awning:'雨棚',window:'橱窗',plant:'花箱',door:props.editing?'开张木牌':'进店'}
    if(title) labels.window+=' · '+title
    return Object.entries(facadeParts)
      .filter(([id])=>props.editing||id==='window'||id==='door')
      .map(([id,box])=>({ id,box,label:labels[id] }))
  }

  const result = [
    {id:'door',label:'返回门口',box:roomParts.door},
    {id:'counter',label:'柜台',box:roomParts.counter},
  ]
  if(props.editing) result.push(
    {id:'curtain',side:'left',label:'左侧窗帘',box:roomParts.curtain},
    {id:'curtain',side:'right',label:'右侧窗帘',box:roomParts.rightCurtain},
  )
  const placed=props.design.furniture || {}
  for(const [i,box] of slots.entries()){
    const id = Object.keys(furniture).find(key=>placed[key]===i)
    if(id){
      const label = id==='display'&&title ? '展台 · '+title : furniture[id]
      result.push({ id,box,label })
    }else if(props.editing && furniture[props.selected]){
      result.push({ id:'slot-'+i,box,slot:i,label:'放置'+furniture[props.selected]+'到位置 '+(i+1) })
    }
  }
  return result
})
</script>

<style scoped>
.shop-scene {
  position:relative;
  isolation:isolate;
  container-type:inline-size;
  width:100%;
  aspect-ratio:8/5;
  overflow:hidden;
  user-select:none;
}
.shop-scene canvas { display:block; width:100%; height:100%; image-rendering:pixelated }
.shop-sign,.shop-status {
  position:absolute;
  display:grid;
  place-items:center;
  font-weight:900;
  line-height:1;
  white-space:nowrap;
  overflow:hidden;
  pointer-events:none;
}
.shop-sign {
  left:32%; top:21.3%; width:36%; height:10%;
  letter-spacing:.025em;
  color:#fff2bd;
  text-shadow:0 .38cqw #4c2435;
}
.shop-status { left:64.5%; top:55%; width:12.25%; height:6%; font-size:3.1cqw; color:#6a3632 }
.shop-sign.cream { color:#70322d; text-shadow:0 .28cqw #fff8c9 }
.shop-scene .target {
  box-sizing:border-box;
  position:absolute;
  margin:0;
  padding:0;
  min-height:0;
  min-width:0;
  appearance:none;
  border:0;
  border-radius:2px;
  background:transparent;
  box-shadow:none;
  cursor:pointer;
  touch-action:manipulation;
}
.shop-scene .target:is(:focus-visible,:hover,.active,.vacant) {
  background:#fff58d22;
  outline:2px dashed #fff6a6;
  outline-offset:-2px;
  box-shadow:0 0 2cqw #ffd060aa,inset 0 0 1cqw #ffe73299;
}
.shop-scene .target.vacant {
  animation:breathe 1.5s ease-in-out infinite alternate;
  background:#fff59050;
  font:900 6cqw/1 monospace;
  color:#fffada;
  text-shadow:0 .5cqw #765031;
}
.shop-scene .target:is(:focus-visible,:hover) { outline-style:solid }
.spark {
  position:absolute;
  pointer-events:none;
  background:#fffbd2;
  box-shadow:0 0 1.1cqw #ffea89;
  width:.45cqw;
  height:1.5cqw;
  animation:twinkle 3.9s ease-in-out infinite;
}
.spark::before { content:''; position:absolute; inset:35% -75%; background:inherit }
@keyframes twinkle {
  0%,68%,100% { opacity:0; transform:translateY(0) }
  83% { opacity:1; transform:translateY(-1cqw) }
}
@keyframes breathe { to { box-shadow:0 0 2cqw #fff4aa,inset 0 0 3cqw #ffd41ecc } }
@media (prefers-reduced-motion:reduce) {
  .spark { display:none }
  .shop-scene .target.vacant { animation:none }
}
</style>
