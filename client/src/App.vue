<template>
  <div class="app" :class="{ workshop: !isTool, interior: isTool, dark: night }" :style="townStyle">
    <!-- 导航栏 -->
    <header v-if="isTool" class="town-entry">
      <RouterLink to="/" class="town-return" aria-label="返回楠栖镇">
        <img src="/town-map.svg" alt=""><span>回小镇</span>
      </RouterLink>
      <div class="town-sign">
        <img :src="building.iconPath" alt="">
        <strong>{{ building.name }}</strong>
      </div>
      <div class="town-actions">
        <button class="town-light" :aria-label="night ? '切换白天' : '切换夜晚'" @click="toggleLight"></button>
        <ResidentMenu v-if="user" :user="user" @logout="logout" @saved="refreshUser"/>
        <RouterLink v-else class="town-login" :to="{ path:'/login', query:{ redirect:route.fullPath } }">登录</RouterLink>
      </div>
    </header>
    <nav v-else class="navbar" :class="{shopping:route.name==='street'}">
      <div class="nav-content">
          <RouterLink v-if="route.name!=='street'" to="/" class="logo" aria-label="返回小镇">
            <img src="/star.svg" alt="" class="logo-mark" />
            <span v-if="route.name!=='home'">{{ townName }}</span>
          </RouterLink>
          <span v-else class="street-mark"><img src="/bells.svg" alt="">风铃街</span>
          <div class="nav-right">
            <ResidentMenu v-if="user" :user="user" @logout="logout" @saved="refreshUser"/>
            <RouterLink v-else-if="route.name !== 'login'" :to="loginLink" class="nav-link login">登录</RouterLink>
            <RouterLink v-else to="/" class="nav-link login">回小镇</RouterLink>
            <button class="mode town-light" :aria-label="night ? '切换白天' : '切换夜晚'" @click="toggleLight"></button>
            <TownMusic/>
          </div>
      </div>
    </nav>

    <!-- 路由视图：主页 / 各工具页面 -->
    <main class="main">
      <router-view v-slot="{ Component }">
        <KeepAlive v-if="route.name==='home'||route.name==='street'" include="HomeView">
          <component :is="Component"/>
        </KeepAlive>
        <component v-else :is="Component"/>
      </router-view>
    </main>

    <!-- 全局确认弹窗 -->
    <ConfirmDialog />
  </div>
</template>

<script setup>
import ResidentMenu from './views/ResidentMenu.vue'
import TownMusic from './views/TownMusic.vue'
import './styles/town.css'
import { landscape } from './views/landscape'
import './styles/interiors.css'
import { townName, builtinTools } from './tools'
import { ref, computed, onMounted, watch, provide, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, getStoredUser, clearToken, setStoredUser } from './api'
import ConfirmDialog from './ui/ConfirmDialog.vue'

const hour = ref(new Date().getHours())
const manual = ref(null)
const byClock = computed(() => hour.value < 6 || hour.value >= 18)
const night = computed(() => manual.value ?? byClock.value)
watch(byClock, () => { manual.value = null })
provide('night',night)
provide('listeningForBells', ref(false))
function toggleLight() {
  manual.value = night.value === byClock.value ? !night.value : null
}
const clock = setInterval(() => { hour.value = new Date().getHours() }, 15000)
onUnmounted(() => clearInterval(clock))
const route = useRoute()
const router = useRouter()
const loginLink = computed(() => {
  if (route.name !== 'street') return '/login'
  const opening = route.query.open || route.query.page === 'start'
  const resident = route.query.tour === 'off' || (route.query.shop && !route.query.tour)
  const redirect = opening ? '/street?open=1' : resident ? route.fullPath : '/street'
  return { path: '/login', query: { redirect } }
})
const user = ref(getStoredUser())
provide('resident',user)
provide('townSession',{cached:false})
const building = computed(() => builtinTools.find(tool => tool.id === route.name))
const isTool = computed(() => !!building.value)
watch(() => route.path, () => {
  // 登录页的注册、找回密码共用一个路由，由页面按当前表单更新标题。
  if (route.name === 'login') return
  document.title = route.name === 'street' ? '风铃街 · ' + townName : isTool.value ? building.value.name + ' · ' + townName : townName
}, { immediate: true })
const townStyle = computed(() => {
  const { preview, path } = landscape(night.value)
  return { '--town-art': `url("${path}.webp"), url("${preview}")` }
})

function refreshUser() {
  user.value = getStoredUser()
}

async function logout() {
  try {
    await api('/api/auth/logout', { method: 'POST' })
  } catch {
    // 忽略退出接口错误
  }
  clearToken()
  setStoredUser(null)
  user.value = null
  router.push('/login')
}

onMounted(refreshUser)
watch(() => route.path, refreshUser)
</script>

<style scoped>
* { margin: 0; padding: 0; box-sizing: border-box; }
.app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: #fbfcfd;
  color: #333;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
}

/* 导航栏 */
.navbar {
  background: #fff;
  box-shadow: 0 1px 3px rgba(0,0,0,0.06);
  position: sticky;
  top: 0;
  z-index: 10;
  flex: none;
}
.nav-content { max-width: 1200px; margin: 0 auto; padding: 16px 24px; display: flex; justify-content: space-between; align-items: center; }
.logo { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: 700; color: #1a1a1a; text-decoration: none; }
.logo-mark { width: 28px; height: 28px; flex: none; }
.nav-right { display: flex; align-items: center; gap: 14px; }
.nav-user { font-size: 13px; color: #4a5568; display: inline-flex; align-items: center; gap: 6px; }
.nav-user em {
  font-style: normal;
  font-size: 11px;
  background: #eef3fc;
  color: #3d6ee0;
  border-radius: 999px;
  padding: 1px 8px;
}
.nav-logout {
  border: 1px solid #e4e8f0;
  background: #fff;
  color: #5d6878;
  border-radius: 8px;
  padding: 5px 12px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.nav-logout:hover { border-color: #fecaca; color: #dc2626; background: #fef2f2; }
.nav-link { color: #666; text-decoration: none; font-size: 14px; transition: color 0.2s; }
.nav-link:hover { color: #4a90d9; }

.main { flex: 1 0 auto; width: 100%; }

.workshop {
  --paper:#f6f9fc; --panel:white; --ink:#192942; --muted:#586880; --edge:#dce4ee;
  color:var(--ink); background:var(--paper); font-family:Arial,"Microsoft YaHei",sans-serif;
}
.workshop.dark { --paper:#141933; --panel:#212943; --ink:#fff8e8; --muted:#c3cce6; --edge:#394567 }

.workshop .navbar { position:absolute; inset:0 0 auto; pointer-events:none; background:none; box-shadow:none }
.workshop .nav-content { padding:clamp(14px,2vw,32px) 3%; max-width:none }
.workshop .nav-content :is(a,button) { pointer-events:auto }
.workshop .logo,.workshop .nav-link,.workshop .nav-user { color:#213957; font-weight:800 }
.workshop .logo { font:900 26px "Arial Black",Arial,sans-serif; letter-spacing:-1px; gap:8px; text-shadow:0 1px 0 #fffd }
.workshop .logo-mark { width:34px; height:34px }
.workshop .nav-right { gap:16px }
.workshop .nav-right :deep(.account) { order:2 }
.workshop .nav-link,.workshop .mode,.workshop .nav-logout,.workshop .nav-user {
  display:grid; place-items:center; height:40px; padding:0 17px; border:2px solid #342943; background:#fff9e6;
  color:#342943; box-shadow:0 3px #342943; border-radius:14px; cursor:pointer;
}
.workshop .mode { padding:0; width:40px; order:-1 }
.workshop .login { order:2; background:#ffcf56 }
.workshop .nav-link:hover,.mode:hover { transform:translateY(-2px) }
.dark .logo { color:#fff8de; text-shadow:0 2px 2px #202347 }
@media(max-width:650px){
 .workshop .logo { font-size:18px; gap:4px }
 .workshop .logo-mark { width:24px; height:24px }
 .workshop .nav-right { gap:7px }
 .workshop .nav-link,.workshop .mode,.workshop .nav-logout,.workshop .nav-user { font-size:12px; padding:0 9px; height:34px; border-radius:11px }
 .workshop .mode { width:34px; padding:0 }
 .workshop .nav-user { display:block; max-width:55px; overflow:hidden; line-height:30px; white-space:nowrap }
}
.workshop .shopping .nav-content {padding:12px 3%;padding-right:calc(3% + 55px)}
.street-mark {display:flex;font-size:20px;font-weight:900;color:#fff6ce;letter-spacing:3px;gap:8px;align-items:center;text-shadow:0 2px #392735,2px 0 #392735,-2px 0 #392735,0 -2px #392735}
.street-mark img {width:30px;filter:drop-shadow(0 2px #392735)}
@media(max-width:650px){.workshop .shopping .nav-content {padding-right:calc(3% + 44px)}.street-mark{font-size:17px;letter-spacing:1px;gap:4px}.street-mark img{width:21px}}
@media(max-width:370px){.street-mark img{display:none}}
</style>

<style>
/* 全局基础重置 */
html,
body,
#app {
  margin: 0;
  padding: 0;
}
</style>
