<template>
  <div class="print-studio">
    <canvas ref="card" :width="printWidth" :height="printHeight" role="img"
      :aria-label="scenes[scene].name+'明信片，'+line+' '+author"/>
    <div class="papers" role="group" aria-label="明信片风景">
      <button v-for="(s,i) in scenes" :key="s.name" type="button" class="btn"
        :aria-pressed="i===scene" @click="choose(i)">{{ s.name }}</button>
    </div>
    <div class="writing">
      <label>短句<input v-model="line" maxlength="22" placeholder="写给远方的朋友" autocomplete="off"></label>
      <label>署名<input v-model="author" maxlength="8" placeholder="可留空" autocomplete="off"></label>
    </div>
    <div class="finishing">
      <div class="seals" role="group" aria-label="邮票图案">
        <strong>邮票</strong>
        <button v-for="(s,i) in stamps" :key="s" type="button" class="btn seal"
          :title="s" :aria-label="s+'邮票'" :aria-pressed="i===stamp" @click="stamp=i">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path v-if="i===0" fill="#c14138" d="M1 3h2V2h4v2h2V2h4v1h2v5h-2v2h-2v2H9v2H7v-2H5v-2H3V8H1z"/>
            <path v-else-if="i===1" fill="#415688" d="M7 0h2v4h2v2h2v1h3v2h-4v1h-2v3H9v3H7v-3H6v-3H4V9H0V7h3V6h2V4h2z"/>
            <g v-else><path fill="#28826f" d="M5 1h6v4h4v6h-4v4H5v-4H1V5h4z"/><path fill="#ffe37d" d="M6 6h4v4H6z"/></g>
          </svg>
        </button>
      </div>
      <button type="button" class="btn primary" @click="download">下载明信片 PNG</button>
    </div>
    <small>1920 × 1200 像素，文字和图片仅在当前页面处理。</small>
  </div>
</template>
<script setup>
import {ref,computed,watchEffect} from 'vue'
import {drawPaper,printCard,printWidth,printHeight,scenes,stamps} from './printArt.js'

const scene=ref(0),stamp=ref(0),author=ref(''),line=ref(scenes[0].line),card=ref(null)
const illustration=computed(()=>{
  const paper=document.createElement('canvas')
  drawPaper(paper,scene.value,stamp.value)
  return paper
})
function choose(i){
  // Only swap the suggested greeting. A handwritten message survives a scene change.
  if(line.value===scenes[scene.value].line)line.value=scenes[i].line
  scene.value=i
}
watchEffect(()=>{
  if(card.value)printCard(card.value,illustration.value,line.value,author.value,scene.value)
})
function download(){
  const link=document.createElement('a')
  link.download='楠栖镇·'+scenes[scene.value].name+'.png'
  link.href=card.value.toDataURL('image/png')
  link.click()
}
</script>
<style scoped>
.print-studio {
  display:grid; gap:14px; min-width:0; grid-template-columns:minmax(0,1fr);
  container-type:inline-size;
}
.print-studio canvas {
  width:100%; height:auto; border:2px solid #a06244;
  border-radius:4px; box-shadow:0 4px #713a2e35;
}
.papers,.writing {display:grid; gap:9px}
.papers {grid-template-columns:repeat(3,minmax(0,1fr))}
.papers .btn {padding-inline:4px}
.writing {grid-template-columns:minmax(0,2fr) minmax(130px,1fr)}
.writing input {min-width:0}
.finishing,.seals {display:flex; align-items:center; gap:9px}
.finishing {justify-content:space-between; flex-wrap:wrap}
.seals .btn.seal {padding:6px; width:39px; min-height:38px}
.seal svg {width:20px; height:20px}
.print-studio small {font-size:12px}
@container(max-width:410px){
  .writing {grid-template-columns:minmax(0,1fr)}
  .finishing {display:grid; grid-template-columns:minmax(0,1fr); gap:14px}
}
</style>
