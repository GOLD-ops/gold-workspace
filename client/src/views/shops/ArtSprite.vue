<template>
  <canvas ref="canvas" class="art-sprite" width="64" height="64" role="img"
    :aria-label="isPixelArt(art) ? '手绘像素画' : ({bouquet:'花束',sunset:'日落',book:'书本',cat:'小猫'})[art] || '花束'"/>
</template>
<script setup>
import { ref, watchEffect } from 'vue'
import { brush, isPixelArt, paintArt } from './shopPixels.js'
const props = defineProps({ art:String })
const canvas = ref(null)
watchEffect(() => {
  if(!canvas.value) return
  const pen = brush(canvas.value)
  pen.ctx.save()
  pen.ctx.scale(2,2)
  paintArt(pen,props.art)
  pen.ctx.restore()
})
</script>
<style scoped>
.art-sprite { display:block; width:100%; height:auto; image-rendering:pixelated }
</style>
