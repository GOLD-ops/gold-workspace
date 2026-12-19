<template>
  <div class="account" ref="root" @keydown.esc="expanded=false">
    <button class="identity" :aria-expanded="expanded" :title="name" @click="expanded=!expanded" @contextmenu.prevent="expanded=true">
      <span>{{ name }}</span>
      <svg viewBox="0 0 12 8" width="10" height="8"><path d="M1 1h10L6 7Z" fill="currentColor"/></svg>
    </button>
    <div v-if="expanded" class="menu">
      <button @click="edit">{{ user.is_admin?'修改昵称':'昵称与形象' }}</button>
      <button @click="expanded=false; $emit('logout')">退出登录</button>
    </div>
    <dialog class="parchment" ref="editor" aria-labelledby="profileTitle" @click.self="editor.close()">
      <form @submit.prevent="save">
        <h2 id="profileTitle">我的居民证</h2>
        <ResidentPicker v-model:avatar="avatar" v-model:nickname="nickname" :admin="user.is_admin"/>
        <p v-if="error" role="alert">{{ error }}</p>
        <div class="actions">
          <button type="button" @click="editor.close()">取消</button>
          <button type="submit" :disabled="saving">{{ saving?'保存中…':'保存' }}</button>
        </div>
      </form>
    </dialog>
  </div>
</template>
<script setup>
import {ref, computed, onMounted, onUnmounted} from 'vue'
import {api,setStoredUser} from '../api'
import ResidentPicker from './ResidentPicker.vue'
const props=defineProps({user:{type:Object,required:true}})
const emit=defineEmits(['logout','saved'])
const name=computed(()=>props.user.townName||props.user.username)
const expanded=ref(false),editor=ref(null),root=ref(null)
const nickname=ref(''),avatar=ref('girl'),error=ref(''),saving=ref(false)
function outside(event){
  if(!root.value?.contains(event.target))expanded.value=false
}
onMounted(()=>document.addEventListener('pointerdown',outside))
onUnmounted(()=>document.removeEventListener('pointerdown',outside))
function edit(){
  expanded.value=false
  nickname.value=name.value
  avatar.value=props.user.avatar==='boy'?'boy':'girl'
  error.value=''
  editor.value.showModal()
}
async function save(){
  saving.value=true
  try {
    const result=await api('/api/town/profile',{method:'POST',body:{avatar:avatar.value,townName:nickname.value}})
    setStoredUser(result.user)
    emit('saved')
    editor.value.close()
  } catch(e) { error.value=e.message }
  finally { saving.value=false }
}
</script>
<style scoped>
.account { position:relative; color:#422d39; pointer-events:auto }
button { cursor:pointer; color:inherit; font:inherit; font-size:14px; font-weight:700; border:none; background:none }
.identity,.menu,.actions button { background:#fff9e6; border:2px solid #342943; border-radius:12px; box-shadow:0 3px #342943 }
.identity { display:flex; gap:8px; height:40px; align-items:center; padding:0 13px }
.identity span { max-width:12em; overflow:hidden; text-overflow:ellipsis; white-space:nowrap }
.menu { position:absolute; top:calc(100% + 10px); right:0; padding:6px; width:142px }
.menu button { padding:10px 6px; width:100%; border-radius:6px }
.menu button:hover,.identity:hover { background:#ffe8ac }
.menu button:last-child { color:#ae493a }
dialog { margin:auto; width:min(90vw,380px); padding:24px; color:#422d39; background:#fff9e6; border:3px solid #452c38 }
dialog::backdrop { background:#17143277; backdrop-filter:blur(3px) }
h2 { margin:0 0 21px; text-align:center }
p { color:#b8333b; font-size:13px }
.actions { display:flex; gap:12px; margin-top:22px }
.actions button { flex:1; height:40px; border-radius:4px }
.actions button:last-child { background:#ffce53 }
@media(max-width:650px){
 .identity { height:34px; font-size:12px; padding:0 9px; gap:4px }
 .identity span {max-width:clamp(42px,17vw,100px)}
}
</style>
