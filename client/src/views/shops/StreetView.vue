<template>
  <div class="wind-street">
    <div class="street-shell">
      <header class="street-title"><img src="/bells.svg" alt=""><h1>风铃街</h1><img src="/bells.svg" alt=""></header>
      <div v-if="h.error" class="folio empty" role="alert">
        <h2>暂时没能打开风铃街</h2><p>{{ h.error }}</p>
        <div class="actions"><button class="btn" @click="h.load">再试一次</button><button class="btn primary" @click="h.switchMode('visit')">逛本机示范街</button></div>
      </div>
      <div v-else-if="!h.state||h.loading" class="folio empty" role="status">风铃响了，正在进街…</div>
      <template v-else>
        <nav class="street-nav" aria-label="风铃街">
          <button v-for="[name,icon,label] in nav" :key="name" class="btn" :aria-current="active(name)?'page':null" @click="navigate(name)">
            <img :src="'/'+icon+'.svg'" alt="">{{ label }}
            <small v-if="name==='album'&&h.state.cards.length">{{h.state.cards.length}}</small>
          </button>
          <button v-if="h.state.me?.admin" class="btn" :aria-current="h.page==='admin'?'page':null" @click="h.go('admin')">审核 {{ h.state.reviews.length }}</button>
        </nav>
        <aside v-if="h.demo" class="tour-strip">
          <b>{{h.state.temporary?'示范街 · 刷新后不保留':'示范街 · 仅保存在本机'}}</b>
          <span>当前是{{ h.owner?'店主小禾':'访客阿梨' }}</span>
          <button class="link" @click="changeRole">{{ h.owner?'切换为阿梨':'切换为小禾' }}</button>
          <button class="link" @click="h.switchMode('off')">去居民街区</button>
        </aside>
        <div v-else class="tour-strip">
          <b>{{ h.state.me ? h.state.me.name+' · 居民街区' : '居民街区' }}</b>
          <button class="link" @click="h.switchMode('visit','shop',101)">试逛「雨停以后」</button>
          <button v-if="h.state.me" class="link" @click="h.go('join')">使用副钥匙</button>
          <button v-if="h.page!=='edit'" class="link" @click="h.load">刷新</button>
        </div>
        <div :key="$route.fullPath" class="street-content">
          <div v-if="needsLogin" class="folio empty">
            <img src="/cottage.svg" alt=""><h2>用居民身份打开这里</h2><p>登录后可以免费筹备第一家店，或从朋友那里接过副钥匙。</p>
            <div class="actions"><RouterLink class="btn primary" :to="h.login">登录或登记</RouterLink><button class="btn" @click="h.switchMode('owner','start',null,{open:1})">先试试装修</button></div>
          </div>
          <ShopVisit v-else-if="h.page==='shop'&&h.current" :shop="h.current" />
          <section v-else-if="h.page==='shop'" class="folio empty">
            <img src="/cottage.svg" alt=""><h2>这里暂时没有开门的小店</h2>
            <p>店铺可能搬了家，或正在打烊。</p><button class="btn primary" @click="h.go()">去名录逛逛</button>
          </section>
          <ShopEditor v-else-if="h.page==='edit'&&h.studio"/>
          <ShopLedger v-else-if="h.page==='ledger'&&h.studio?.role==='owner'"/>
          <ShopStart v-else-if="h.page==='start'"/>
          <ResidentBook v-else-if="['album','mail','join'].includes(h.page)||h.page==='admin'&&h.state.me?.admin"/>
          <ShopDirectory v-else/>
        </div>
      </template>
    </div>
    <div v-if="h.notice" class="street-toast" role="status">{{ h.notice }}</div>
  </div>
</template>
<script setup>
import { computed } from 'vue'
import { provideStreet } from './street'
import ShopStart from './ShopStart.vue'
import ShopVisit from './ShopVisit.vue'
import ShopDirectory from './ShopDirectory.vue'
import ShopEditor from './ShopEditor.vue'
import ShopLedger from './ShopLedger.vue'
import ResidentBook from './ResidentBook.vue'
import './street.css'

const h=provideStreet()
const nav=[['directory','town-map','店铺名录'],['start','cottage','我的小店'],['mail','scroll','来往信件'],['album','books','纪念册']]
const needsLogin=computed(()=>!h.state?.me&&!['directory','market','shop'].includes(h.page))
function active(name){
  if(name==='directory')return ['directory','shop','market'].includes(h.page)
  if(name==='start')return ['start','ledger','edit','join'].includes(h.page)
  return h.page===name
}
function navigate(name){
  if(name==='start'&&h.demo&&!h.owner)return h.switchMode('owner','start')
  return h.go(name)
}
function changeRole(){
  if(h.owner){
    if(h.state.inbox.some(m=>m.accepted))return h.switchMode('visit','album')
    return h.mine?.open?h.switchMode('visit','shop',101):h.switchMode('visit')
  }
  return h.switchMode('owner',h.state.inbox.some(m=>m.shopId===101)?'ledger':'start',101)
}
</script>
