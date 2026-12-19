<template>
  <div class="app" :class="{ workshop: !isTool, dark: !isTool && night }" :style="townStyle">
    <!-- 导航栏 -->
    <nav v-if="route.path.replace(/\/$/, '') !== '/tools/poem'" class="navbar">
      <div class="nav-content">
        <template v-if="isTool">
          <div class="logo tracker-brand">
            <span class="tracker-icon">{{ toolMeta.icon }}</span>
            <span class="tracker-name">{{ toolMeta.name }}</span>
            <span class="tracker-sub">{{ toolMeta.sub }}</span>
          </div>
          <div class="nav-right">
            <ResidentMenu v-if="user" :user="user" @logout="logout" @saved="refreshUser"/>
            <RouterLink
              v-else
              :to="{ path: '/login', query: { redirect: route.path } }"
              class="nav-login"
              >登录</RouterLink
            >
          </div>
        </template>
        <template v-else>
          <RouterLink to="/" class="logo" aria-label="返回小镇">
            <img src="/star.svg" alt="" class="logo-mark" />
            <span v-if="route.name!=='home'">{{ townName }}</span>
          </RouterLink>
          <div class="nav-right">
            <ResidentMenu v-if="user" :user="user" @logout="logout" @saved="refreshUser"/>
            <RouterLink v-else-if="route.name !== 'login'" to="/login" class="nav-link login">登录</RouterLink>
            <RouterLink v-else to="/" class="nav-link login">回小镇</RouterLink>
            <a href="https://github.com/GOLD-ops" target="_blank" class="nav-link github"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1a11 11 0 0 0-3.48 21.44c.55.1.75-.24.75-.53v-2.05c-3.06.66-3.7-1.3-3.7-1.3-.5-1.27-1.22-1.6-1.22-1.6-1-.68.07-.67.07-.67 1.1.08 1.69 1.14 1.69 1.14.98 1.69 2.58 1.2 3.21.92.1-.71.38-1.2.7-1.48-2.44-.28-5.01-1.22-5.01-5.44 0-1.2.43-2.18 1.13-2.95-.11-.28-.49-1.4.11-2.91 0 0 .93-.3 3.03 1.13a10.4 10.4 0 0 1 5.52 0c2.1-1.43 3.02-1.13 3.02-1.13.6 1.51.23 2.63.11 2.91.71.77 1.13 1.75 1.13 2.95 0 4.23-2.57 5.16-5.02 5.43.4.35.75 1.02.75 2.06v3.02c0 .29.2.64.76.53A11 11 0 0 0 12 1Z"/></svg>GitHub</a>
            <TownMusic/>
            <button class="mode" :aria-label="night ? '切换白天' : '切换夜晚'" @click="manual = night === byClock ? !night : null">
              <svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" stroke-linejoin="round">
                <path v-if="!night" d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z"/>
                <g v-else><circle cx="12" cy="12" r="5"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4M4 4l3 3m10 10 3 3M4 20l3-3M17 7l3-3"/></g>
              </svg>
            </button>
          </div>
        </template>
      </div>
    </nav>

    <!-- 路由视图：主页 / 各工具页面 -->
    <main class="main">
      <router-view />
    </main>

    <!-- Footer -->
    <footer class="footer">
      <p>© 2026 GOLD · Built with Vue + Node.js + SQLite</p>
    </footer>

    <!-- 全局确认弹窗 -->
    <ConfirmDialog />
  </div>
</template>

<script setup>
import ResidentMenu from './views/ResidentMenu.vue'
import TownMusic from './views/TownMusic.vue'
import './styles/town.css'
import { landscape } from './views/landscape'
import { townName } from './tools'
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
const clock = setInterval(() => { hour.value = new Date().getHours() }, 15000)
onUnmounted(() => clearInterval(clock))
const route = useRoute()
const router = useRouter()
const user = ref(getStoredUser())
provide('resident',user)
const TOOL_META = {
  '/tools/poem': { name: '整本书阅读学习工具', sub: '十堰二中语文', icon: '📜' },
  '/tools/recruitment': { name: '秋招追踪器', sub: '求职投递进度管理', icon: '🎯' },
  '/tools/literature': { name: '文献分析', sub: '文献阅读与 AI 整理', icon: '📚' },
  '/tools/roomie': { name: '合租生活管家', sub: '合租日常协同管理', icon: '🏠' },
}
const toolMeta = computed(
  () =>
    TOOL_META[Object.keys(TOOL_META).find((k) => route.path.startsWith(k))] || {
      name: '',
      sub: '',
    }
)
const isTool = computed(() => !!toolMeta.value.name)
watch(() => route.path, () => {
  // 登录页的注册、找回密码共用一个路由，由页面按当前表单更新标题。
  if (route.name === 'login') return
  document.title = isTool.value ? toolMeta.value.name + ' · ' + townName : townName
}, { immediate: true })
const townStyle = computed(() => {
  if (isTool.value) return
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
.tracker-brand { gap: 10px; }
.tracker-icon { font-size: 20px; line-height: 1; }
.tracker-name { font-size: 18px; font-weight: 700; }
.tracker-sub { font-size: 13px; color: var(--tk-faint); font-weight: 400; }
.nav-login {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px 18px;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  background: var(--tk-blue);
  text-decoration: none;
  box-shadow: 0 4px 12px rgba(61, 110, 224, 0.24);
  transition: all 0.15s ease;
}
.nav-login:hover {
  background: var(--tk-blue-dark);
  box-shadow: 0 6px 16px rgba(61, 110, 224, 0.3);
}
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

/* Footer */
.footer {
  text-align: center;
  padding: 32px 20px;
  color: #aaa;
  font-size: 12px;
  border-top: 1px solid #eee;
  margin-top: 40px;
  background: #fff;
  flex: none;
}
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
.workshop .footer { display:none }
.dark .logo { color:#fff8de; text-shadow:0 2px 2px #202347 }
 :global(html:has(.workshop)) { scrollbar-gutter:auto }
@media(max-width:650px){
 .workshop .logo { font-size:18px; gap:4px }
 .workshop .logo-mark { width:24px; height:24px }
 .workshop .nav-right { gap:7px }
 .workshop .nav-link,.workshop .mode,.workshop .nav-logout,.workshop .nav-user { font-size:12px; padding:0 9px; height:34px; border-radius:11px }
 .workshop .mode { width:34px; padding:0 }
 .workshop .nav-user { display:block; max-width:55px; overflow:hidden; line-height:30px; white-space:nowrap }
}
@media(max-width:400px){ .workshop .nav-right:has(.nav-user) .github { display:none } }
.workshop .github { display:flex; align-items:center; gap:7px }
@media(max-width:650px){ .workshop .github { display:none } }
</style>

<style>
/* 全局基础重置与滚动条空间预留，避免导航栏跳动 */
html,
body,
#app {
  margin: 0;
  padding: 0;
}
html {
  scrollbar-gutter: stable;
}
</style>
