<template>
  <section class="poetry-tool">
    <iframe ref="frame" src="/tools/poem/index.html" title="十堰二中语文·整本书阅读学习工具" @load="syncLight"></iframe>
  </section>
</template>

<script setup>
import { inject, ref, watch } from 'vue'
const frame = ref(null)
const night = inject('night')
function syncLight() {
  frame.value?.contentDocument?.body?.classList.toggle('dark', night.value)
}
watch(night, syncLight)
</script>
<style scoped>
.poetry-tool { width: 100%; }
iframe { display:block; width:100%; height:calc(100dvh - var(--entry-height)); border:0 }
</style>
