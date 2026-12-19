<template>
  <section class="poetry-tool">
    <iframe ref="frame" src="/tools/poem/index.html" title="十堰二中语文·整本书阅读学习工具" @load="syncFrame"></iframe>
  </section>
</template>

<script setup>
import { inject, onMounted, onUnmounted, ref, watch } from 'vue'
const frame = ref(null)
const night = inject('night')
function syncFrame() {
  const body = frame.value?.contentDocument?.body
  if (!body) return
  body.classList.toggle('dark', night.value)
  // 内嵌页面的可视高度更小，顶部窗景必须按外层门牌的实际高度定位。
  body.style.setProperty('--entry-height', getComputedStyle(frame.value).getPropertyValue('--entry-height'))
}
watch(night, syncFrame)
onMounted(() => window.addEventListener('resize', syncFrame))
onUnmounted(() => window.removeEventListener('resize', syncFrame))
</script>
<style scoped>
.poetry-tool { width: 100%; }
iframe { display:block; width:100%; height:calc(100dvh - var(--entry-height)); border:0 }
</style>
