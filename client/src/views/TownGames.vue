<template>
  <section class="games">
    <button v-if="selected" class="back" aria-label="返回游戏列表" title="返回游戏列表" @click="leave">
      <svg viewBox="0 0 20 20" width="20" height="20" fill="currentColor"><path d="M8 2h3v3H8v3h10v4H8v3h3v3H8v-2H6v-2H4V8h2V6h2z"/></svg>
    </button>
    <img class="crest" :src="'/'+(selected?.id || (ranking?'laurel':'arcade'))+'.svg'" alt="">
    <h2 id="cardTitle">{{ selected?.title || '游艺阁' }}</h2>
    <template v-if="!selected">
      <nav aria-label="游艺阁">
        <button :aria-pressed="!ranking" @click="ranking=false">挑选挑战</button>
        <button :aria-pressed="ranking" @click="openRank(current)"><img src="/laurel.svg" alt="">小镇榜</button>
      </nav>
      <div v-if="!ranking" class="shelves">
        <button v-for="g in games" :key="g.id" class="game" @click="select(g)">
          <span class="picture"><img :src="'/'+g.id+'.svg'" alt=""></span>
          <span class="game-title">{{ g.title }}</span>
          <small>{{ g.skill }}</small>
          <strong>{{ formatScore(g.id, best[g.id]) }}</strong>
        </button>
      </div>
      <div v-else class="ranking">
        <div class="switcher">
          <button v-for="g in games" :key="g.id" :aria-label="g.title" :title="g.title"
            :aria-pressed="g.id===current.id" @click="openRank(g)">
            <img :src="'/'+g.id+'.svg'" alt="">
          </button>
        </div>
        <h3>{{ current.title }} <small>{{ rule }}</small></h3>
        <p v-if="failed">榜单暂时没取到。<button class="link" @click="openRank(current)">重试</button></p>
        <p v-else-if="!board" role="status">正在翻阅榜册…</p>
        <template v-else>
          <ol v-if="board.top.length">
            <li v-for="(row,i) in board.top" :key="i" :class="{mine:row.mine}">
              <b :class="'place-'+row.rank">{{ row.rank }}</b>
              <span>{{ row.name }}{{ row.mine?'（我）':'' }}</span>
              <strong>{{ formatScore(current.id,row.score) }}</strong>
            </li>
          </ol>
          <p v-else class="empty">榜首还空着，来挂上第一块名牌吧！</p>
          <p class="me" v-if="board.me">我的名次　{{ board.me.rank }}　·　{{ formatScore(current.id,board.me.score) }}</p>
          <p class="me" v-else-if="user">完成挑战，就能把昵称留在榜上。</p>
          <p class="me" v-else>游客可试玩，<RouterLink to="/login">登录</RouterLink>后挑战可上榜。</p>
        </template>
        <button class="play" @click="select(current)">挑战「{{ current.title }}」</button>
      </div>
    </template>
    <template v-else>
      <div class="record">
        <strong>个人最佳　{{ formatScore(selected.id,best[selected.id]) }}</strong>
        <button @click="openRank(selected)"><img src="/laurel.svg" alt="">小镇榜</button>
      </div>
      <ArcadeRound :key="selected.id" :game="selected" :resident="!!user" @result="remember"/>
    </template>
  </section>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { api, getStoredUser } from '../api'
import { games, formatScore } from './arcade'
import ArcadeRound from './ArcadeRound.vue'

const props = defineProps({ initial:String })
const user = getStoredUser()
const prefix = 'nanqi:best:' + (user?.id ?? user?.username ?? 'guest') + ':'
const best = ref({})
const selected = ref(games.find(g => g.id === props.initial) || null)
const current = ref(selected.value || games[0])
const ranking = ref(false)
const board = ref(null)
const failed = ref(false)
let request = 0
const rule = computed(() => ({
  tea:'平均误差越小越好', fire:'平均反应越快越好', boat:'倒背位数越多越好'
})[current.value.id] || '通过轮数越多越好')

function remember(id, value) {
  if (!Number.isInteger(value) || value < 0) return
  const old = best.value[id]
  const g = games.find(game => game.id === id)
  if (!g || (old != null && (g.timed ? old <= value : old >= value))) return
  best.value[id] = value
  try { localStorage.setItem(prefix + id, String(value)) } catch { /* 无存储权限时仍可挑战 */ }
}
onMounted(async () => {
  for (const g of games) {
    try {
      const raw = localStorage.getItem(prefix + g.id)
      if (raw !== null) remember(g.id, Number(raw))
    } catch { /* 仍可读取账号纪录 */ }
  }
  if (user) {
    try {
      const remote = await api('/api/town/games')
      for (const [id,value] of Object.entries(remote)) remember(id,value)
    } catch { /* 保留上次本机成绩 */ }
  }
})
function select(g) {
  selected.value = g
  current.value = g
  ranking.value = false
}
function leave() {
  selected.value = null
  ranking.value = false
}
async function openRank(g) {
  const serial = ++request
  selected.value = null
  current.value = g
  ranking.value = true
  board.value = null
  failed.value = false
  try {
    const data = await api('/api/town/games/' + g.id)
    if (request !== serial) return
    board.value = data
    if (data.me) remember(g.id,data.me.score)
  } catch {
    if (request === serial) failed.value = true
  }
}
</script>

<style scoped>
.games { color:#442936; font-size:14px; text-align:center }
h2 { margin:2px 0 14px }
button { font:inherit; color:inherit; background:none; padding:0; border:0; cursor:pointer; font-weight:700 }
img { image-rendering:pixelated; width:22px; height:22px }
.crest { display:block; width:44px; height:44px; margin:0 auto 4px }
.back { position:absolute; top:12px; left:12px; width:34px; height:34px; display:grid; place-items:center; background:#fff9e6; border:2px solid; border-radius:4px; box-shadow:0 2px #472b3a }
nav,.record,.record button,.switcher,.switcher button { display:flex; align-items:center; justify-content:center; gap:6px }
nav { padding:4px; background:#f1d9a9; border-radius:6px; margin-bottom:14px }
nav button { flex:1; display:flex; gap:5px; align-items:center; justify-content:center; height:36px }
[aria-pressed=true],.play { background:#ffd363; border:2px solid #462e39; border-radius:4px; box-shadow:inset 0 -3px #ec9e3b,0 2px #462e39 }
.shelves { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px }
.game { display:grid; justify-items:center; grid-template-columns:auto 1fr; grid-template-rows:auto auto auto; align-items:center; background:#fffdf1; border:2px solid #ba895e; box-shadow:0 3px #d5ac76; padding:13px 8px 9px; border-radius:6px; row-gap:3px }
.game:hover,.back:hover,.switcher button:hover,.play:hover { background:#ffe8a6; transform:translateY(-2px) }
.picture { grid-row:1/3; display:grid; place-items:center; width:48px; height:48px; border-radius:6px; background:#f9e5b7 }
.game:nth-child(3n+1) .picture { background:#cbece6 }
.game:nth-child(3n+3) .picture { background:#e1e3fb }
.picture img { width:40px; height:40px }
.game-title { font-size:16px; font-weight:900 }
small { color:#795442; font-size:12px; font-weight:500 }
.game strong { grid-column:1/-1; padding-top:8px; margin-top:6px; width:100%; border-top:1px dashed #dab479; font-size:12px; color:#246757 }
.record { gap:14px; font-size:13px; color:#814224 }
.record button { background:#fffaf0; border:1px solid #bb8652; padding:3px 9px; border-radius:4px }
.switcher button { flex:1; height:40px; background-color:#fffcf1; border:1px solid #c69869; border-radius:4px }
.switcher button[aria-pressed=true] { background-color:#ffd363; border-color:#482c38 }
.switcher img { width:28px; height:28px }
h3 { font-size:16px; margin:15px 0 10px }
h3 small { margin-left:6px }
ol { padding:4px 10px; margin:0; background:#fffcf1; border:1px solid #c79860; border-radius:4px }
li { display:flex; align-items:center; gap:9px; min-height:34px; text-align:left; font-size:13px; border-bottom:1px dashed #e3c493 }
li:last-child { border:0 }
li.mine { background:#ddf1d8 }
li b { flex:none; width:23px; text-align:center; line-height:22px; border-radius:4px }
li .place-1 { background:#ffd352 }
li .place-2 { background:#d8dde7 }
li .place-3 { background:#ffc18b }
li span { overflow-wrap:anywhere }
li strong { margin-left:auto; flex:none; color:#216652 }
p { margin:14px 0; line-height:1.7; color:#805735 }
.empty { border:1px dashed #c18146; background:#fffaf0; padding:24px 9px }
.me { font-size:13px }
.link,a { color:#246658; text-decoration:underline }
.play { width:100%; min-height:42px }
@media(max-width:424px){
 .shelves { gap:9px }
 .game { padding:10px 5px 8px }
 .game-title { font-size:14px }
 .picture { width:36px; height:40px }
 .picture img { width:32px; height:32px }
}
@media(max-height:630px){ .crest { width:30px; height:30px } .game { padding-block:7px } }
</style>
