<template>
  <fieldset class="appearance">
    <div v-if="!admin" class="choices" aria-label="居民形象">
      <button v-for="(name,id) in {boy:'男生',girl:'女生'}" type="button" :key="id" :aria-pressed="avatar===id" @click="avatar=id">
        <i :style="{backgroundImage:'url(/resident-'+id+'.svg)'}"></i>
        <span>{{ name }}</span>
      </button>
    </div>
    <div class="nickname">
      <label for="townNickname">昵称</label>
      <input id="townNickname" v-model.trim="nickname" maxlength="12" placeholder="输入居民昵称" required pattern="[a-zA-Z0-9_一-鿿]{1,12}" title="限 12 个汉字、字母、数字或下划线"/>
      <button type="button" class="reroll" aria-label="随机换一个昵称" title="换一个昵称" @click="nickname=randomNickname(nickname)">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 5v6h-6M3 19v-6h6M4 9a8.5 8.5 0 0 1 15-3l2 5M3 13l2 5a8.5 8.5 0 0 0 15-3"/></svg>
      </button>
    </div>
  </fieldset>
</template>
<script setup>
import { randomNickname } from './nickname'
defineProps({admin:Boolean})
const avatar=defineModel('avatar')
const nickname=defineModel('nickname')
</script>
<style scoped>
.appearance { min-width:0; padding:0; border:none; margin:0; font-size:14px; color:#523441 }
.choices { display:flex; gap:10px; margin:0 0 16px }
button { display:flex; align-items:center; justify-content:center; gap:8px; flex:1; cursor:pointer; padding:3px; border:2px solid #c8a87e; background:#fffcf2; border-radius:5px; color:inherit; font-weight:bold }
button[aria-pressed=true] { background:#ffecae; border-color:#744132; box-shadow:0 2px #754334 }
i { width:34px; height:51px; background-size:400% 100%; image-rendering:pixelated }
.nickname { display:flex; gap:8px; align-items:center }
label { width:3em; font-weight:600; color:#735747 }
input { min-width:0; flex:1; height:40px; padding:0 12px; border:1px solid #d3b793; border-radius:4px; background:#fffdf6; color:#392834; font-size:14px }
.reroll { flex:0 0 40px; height:40px; background:#f8e5bc; border:1px solid #d3b793 }
.reroll:hover { background:#ffdb85 }
</style>
