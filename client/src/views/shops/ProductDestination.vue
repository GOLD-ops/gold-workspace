<template>
  <div v-if="design.url" class="destination">
    <b>{{design.category}} · {{design.pricing}}</b>
    <a v-if="url" dir="ltr" :href="url.href" target="_blank" rel="noopener noreferrer nofollow ugc">{{url.href}} ↗</a>
    <span v-else class="warning">链接无效，请使用公开的 HTTPS 网址。</span>
  </div>
</template>
<script setup>
import {computed} from 'vue'
import {productURL} from './catalog'
const props=defineProps({design:{type:Object,required:true}})
const url=computed(()=>productURL(props.design.url))
</script>
<style scoped>
.destination{display:grid;gap:5px;margin:6px 0 9px;overflow-wrap:anywhere}
.destination a{color:var(--tea);text-decoration:underline;text-underline-offset:3px}
</style>
