<template>
  <div class="auth-wrap">
    <div class="auth-card parchment" :class="{register:mode==='register'}">
      <div class="auth-brand">
        <img src="/cottage.svg" alt="" class="auth-logo" />
        <h1>{{ mode === 'register' ? '新居民登记' : mode === 'reset' ? '找回小屋钥匙' : '欢迎回到' + townName }}</h1><small v-if="mode === 'login'">忙完了，就回小镇歇一会儿吧。</small>
      </div>

      <form class="auth-form" @submit.prevent="submit">
        <!-- 登录：密码 / 验证码 -->
        <template v-if="mode === 'login'">
          <div class="auth-subtabs">
            <button
              type="button"
              :class="{ active: loginMethod === 'password' }"
              @click="switchLogin('password')"
            >
              密码登录
            </button>
            <button
              type="button"
              :class="{ active: loginMethod === 'code' }"
              @click="switchLogin('code')"
            >
              验证码登录
            </button>
          </div>

          <template v-if="loginMethod === 'password'">
            <div class="auth-row-field">
              <label>邮箱</label>
              <div class="auth-input-wrap">
                <input v-model="email" class="tk-input" placeholder="you@example.com" autocomplete="email" />
              </div>
            </div>
            <div class="auth-row-field">
              <label>密码</label>
              <div class="auth-input-wrap">
                <PasswordField
                  v-model="password"
                  placeholder="请输入密码"
                  autocomplete="current-password"
                />
              </div>
            </div>
          </template>

          <template v-else>
            <div class="auth-row-field">
              <label>邮箱</label>
              <div class="auth-input-wrap">
                <input v-model="email" class="tk-input" placeholder="you@example.com" autocomplete="email" />
              </div>
            </div>
            <div class="auth-row-field">
              <label>验证码</label>
              <div class="auth-input-wrap">
                <div class="auth-code-row">
                  <input v-model="code" class="tk-input" placeholder="6 位验证码" autocomplete="one-time-code" />
                  <button type="button" class="auth-send" :disabled="countdown > 0 || sendingCode" @click="sendCode">
                    {{ countdown > 0 ? `${countdown}s` : sendingCode ? '发送中…' : '发送验证码' }}
                  </button>
                </div>
              </div>
            </div>
          </template>
        </template>

        <!-- 注册 -->
        <template v-else-if="mode === 'register'">
          <ResidentPicker v-model:avatar="avatar" v-model:nickname="nickname"/>
          <div class="auth-row-field">
            <label>邮箱</label>
            <div class="auth-input-wrap">
              <input v-model="email" class="tk-input" placeholder="you@example.com" autocomplete="email" />
            </div>
          </div>
          <div class="auth-row-field">
            <label>验证码</label>
            <div class="auth-input-wrap">
              <div class="auth-code-row">
                <input v-model="code" class="tk-input" placeholder="6 位验证码" autocomplete="one-time-code" />
                <button type="button" class="auth-send" :disabled="countdown > 0 || sendingCode" @click="sendCode">
                  {{ countdown > 0 ? `${countdown}s` : sendingCode ? '发送中…' : '发送验证码' }}
                </button>
              </div>
            </div>
          </div>
          <div class="auth-row-field">
            <label>密码</label>
            <div class="auth-input-wrap">
              <PasswordField
                v-model="password"
                placeholder="至少 4 位"
                autocomplete="new-password"
              />
            </div>
          </div>
          <div v-if="inviteRequired !== '0'" class="auth-row-field">
            <label>邀请码</label>
            <div class="auth-input-wrap">
              <input
                v-model="inviteCode"
                class="tk-input"
                :placeholder="inviteRequired === '1' ? '请输入邀请码' : '选填，如已开启邀请注册'"
                autocomplete="off"
              />
            </div>
          </div>
        </template>

        <!-- 找回密码 -->
        <template v-else>
          <p class="auth-register-hint">通过注册邮箱验证后设置新密码。</p>
          <div class="auth-row-field">
            <label>邮箱</label>
            <div class="auth-input-wrap">
              <input v-model="email" class="tk-input" placeholder="you@example.com" autocomplete="email" />
            </div>
          </div>
          <div class="auth-row-field">
            <label>验证码</label>
            <div class="auth-input-wrap">
              <div class="auth-code-row">
                <input v-model="code" class="tk-input" placeholder="6 位验证码" autocomplete="one-time-code" />
                <button type="button" class="auth-send" :disabled="countdown > 0 || sendingCode" @click="sendCode">
                  {{ countdown > 0 ? `${countdown}s` : sendingCode ? '发送中…' : '发送验证码' }}
                </button>
              </div>
            </div>
          </div>
          <div class="auth-row-field">
            <label>新密码</label>
            <div class="auth-input-wrap">
              <PasswordField
                v-model="password"
                placeholder="至少 4 位"
                autocomplete="new-password"
              />
            </div>
          </div>
        </template>

        <Transition name="auth-fade">
          <p v-if="success" class="auth-success">{{ success }}</p>
        </Transition>
        <Transition name="auth-fade">
          <p v-if="error" class="auth-error">{{ error }}</p>
        </Transition>
        <button type="submit" class="tk-btn tk-btn-primary auth-submit" :disabled="loading">
          {{ loading ? '请稍候…' : submitLabel }}
        </button>

        <div class="auth-switch">
          <button
            v-if="mode === 'login' && loginMethod === 'password'"
            type="button"
            class="auth-link"
            @click="switchMode('reset')"
          >
            忘记密码？
          </button>
          <span style="flex: 1"></span>
          <template v-if="mode === 'login'">
            <span>没有账号？</span>
            <button type="button" @click="switchMode('register')">注册 &gt;</button>
          </template>
          <template v-else-if="mode === 'register'">
            <span>已有账号？</span>
            <button type="button" @click="switchMode('login')">登录 &gt;</button>
          </template>
          <template v-else>
            <button type="button" @click="switchMode('login')">&lt; 返回登录</button>
          </template>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { randomNickname } from './nickname'
import ResidentPicker from './ResidentPicker.vue'
import { townName } from '../tools'
import { ref, computed, onMounted, onUnmounted, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { api, setToken, setStoredUser, getGuestToken } from '../api'
import PasswordField from '../ui/PasswordField.vue'

const router = useRouter()
const avatar=ref('girl'),nickname=ref(randomNickname())
const mode = ref('login')
const previousTitle = document.title
watchEffect(() => {
  const title = mode.value === 'register' ? '新居民登记' : mode.value === 'reset' ? '找回密码' : '登录'
  document.title = title + ' · ' + townName
})
onUnmounted(() => { document.title = previousTitle })
const loginMethod = ref('password')
const email = ref('')
const code = ref('')
const password = ref('')
const inviteCode = ref('')
const error = ref('')
const success = ref('')
const loading = ref(false)
const sendingCode = ref(false)
const countdown = ref(0)
const inviteRequired = ref(null)
let countdownTimer = null
let messageTimer = null

onMounted(async () => {
  try {
    const r = await api('/api/auth/invite-config')
    inviteRequired.value = r.invite_required || '0'
  } catch {
    inviteRequired.value = null
  }
})

function clearMessages() {
  clearTimeout(messageTimer)
  error.value = ''
  success.value = ''
}

// 提示信息：3 秒后自动消失
function flash(kind, text) {
  clearMessages()
  if (kind === 'error') error.value = text
  else success.value = text
  messageTimer = setTimeout(clearMessages, 3000)
}

function switchMode(m) {
  mode.value = m
  clearMessages()
}

function switchLogin(m) {
  loginMethod.value = m
  clearMessages()
}

const submitLabel = computed(() => {
  if (mode.value === 'register') return '注册并登录'
  if (mode.value === 'reset') return '重置密码'
  return '立即登录'
})

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function startCountdown() {
  countdown.value = 60
  clearInterval(countdownTimer)
  countdownTimer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) clearInterval(countdownTimer)
  }, 1000)
}

async function sendCode() {
  const mail = email.value.trim()
  if (!EMAIL_RE.test(mail)) {
    flash('error', '请先填写正确的邮箱地址')
    return
  }
  const purpose = mode.value === 'register' ? 'register' : mode.value === 'reset' ? 'reset' : 'login'
  sendingCode.value = true
  clearMessages()
  try {
    const r = await api('/api/auth/send-code', { method: 'POST', body: { email: mail, purpose } })
    flash('success', r.message || '验证码已发送')
    startCountdown()
  } catch (e) {
    flash('error', e.message)
  } finally {
    sendingCode.value = false
  }
}

async function submit() {
  clearMessages()
  if (mode.value === 'register') {
    if (!email.value.trim() || !code.value.trim() || !password.value) {
      flash('error', '请完整填写邮箱、验证码和密码')
      return
    }
    if (inviteRequired.value === '1' && !inviteCode.value.trim()) {
      flash('error', '请填写邀请码')
      return
    }
  } else if (mode.value === 'reset') {
    if (!email.value.trim() || !code.value.trim() || !password.value) {
      flash('error', '请完整填写邮箱、验证码和新密码')
      return
    }
  } else if (loginMethod.value === 'code') {
    if (!email.value.trim() || !code.value.trim()) {
      flash('error', '请填写邮箱和验证码')
      return
    }
  } else if (!EMAIL_RE.test(email.value.trim()) || !password.value) {
    flash('error', '请输入正确的邮箱和密码')
    return
  }

  loading.value = true
  try {
    const guest_token = getGuestToken()
    if (mode.value === 'register') {
      const r = await api('/api/auth/register', {
        method: 'POST',
        body: {
          email: email.value.trim(),
          code: code.value.trim(),
          password: password.value,
          invite_code: inviteCode.value.trim(),
          avatar: avatar.value,
          townName: nickname.value,
          guest_token,
        },
      })
      setToken(r.token)
      setStoredUser(r.user)
      goHome()
      return
    }
    if (mode.value === 'reset') {
      await api('/api/auth/reset-password', {
        method: 'POST',
        body: {
          email: email.value.trim(),
          code: code.value.trim(),
          password: password.value,
        },
      })
      flash('success', '密码已重置，请使用新密码登录')
      mode.value = 'login'
      loginMethod.value = 'password'
      password.value = ''
      code.value = ''
      return
    }
    const path = loginMethod.value === 'code' ? '/api/auth/login-code' : '/api/auth/login'
    const body =
      loginMethod.value === 'code'
        ? { email: email.value.trim(), code: code.value.trim(), guest_token }
        : { email: email.value.trim(), password: password.value, guest_token }
    const r = await api(path, { method: 'POST', body })
    setToken(r.token)
    setStoredUser(r.user)
    goHome()
  } catch (e) {
    flash('error', e.message)
  } finally {
    loading.value = false
  }
}

function goHome() {
  const redirect = new URLSearchParams(window.location.search).get('redirect') || '/'
  router.replace(redirect)
}
</script>

<style scoped>
.auth-wrap {
  min-height: calc(100vh - 130px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 20px;
}
.auth-card {
  width: 100%;
  max-width: 400px;
  background: #fff;
  border: 1px solid var(--tk-border);
  border-radius: 18px;
  box-shadow: var(--tk-shadow-lg);
  padding: 34px 32px 28px;
}
.auth-brand { text-align: center; margin-bottom: 22px; }
.auth-logo {
  width: 62px;
  height: 62px;
  margin: 0 auto 12px;
  display: block;
}
.auth-brand h1 { font-size: 20px; font-weight: 800; color: var(--tk-text); }
.auth-subtabs {
  display: flex;
  gap: 6px;
  background: #f1f3f7;
  border-radius: 10px;
  padding: 4px;
  margin-bottom: 20px;
}
.auth-subtabs button {
  flex: 1;
  border: none;
  background: transparent;
  padding: 9px 0;
  border-radius: 9px;
  font-size: 14px;
  font-weight: 600;
  color: var(--tk-muted);
  cursor: pointer;
  transition: all 0.18s ease;
}
.auth-subtabs button.active { background: #fff; color: var(--tk-blue); box-shadow: var(--tk-shadow-sm); }
.auth-register-hint {
  font-size: 12px;
  color: var(--tk-muted);
  background: #f0f6ff;
  border: 1px solid #d6e6ff;
  border-radius: 10px;
  padding: 8px 12px;
  line-height: 1.6;
}
.auth-form { display: grid; gap: 18px; }
.auth-row-field { display: flex; align-items: center; gap: 8px; }
.auth-row-field > label {
  flex: none;
  width: 3em;
  text-align: left;
  font-size: 14px;
  font-weight: 600;
  color: var(--tk-muted);
  white-space: nowrap;
}
.auth-input-wrap { flex: 1; min-width: 0; }
.auth-input-wrap .tk-input {
  width: 100%;
  height: 46px;
  padding: 0 16px;
  font-size: 14.5px;
  border-radius: 12px;
  border: 1.5px solid #dbe1ea;
  background: #f7f9fc;
  color: var(--tk-text);
  transition: all 0.18s ease;
}
.auth-input-wrap .tk-input:focus {
  background: #fff;
  border-color: var(--tk-blue);
  box-shadow: 0 0 0 4px rgba(61, 110, 224, 0.12);
}
.auth-input-wrap .tk-input::placeholder { color: #aab3c0; }
.auth-code-row { display: flex; gap: 8px; }
.auth-code-row .tk-input { flex: 1; min-width: 0; }
.auth-send {
  flex: none;
  height: 46px;
  padding: 0 16px;
  border: 1px solid var(--tk-blue);
  background: var(--tk-blue-soft);
  color: var(--tk-blue);
  border-radius: 12px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.18s ease;
}
.auth-send:hover:not(:disabled) { background: #dfe9fb; }
.auth-send:disabled { opacity: 0.6; cursor: not-allowed; }
.auth-link {
  border: none;
  background: transparent;
  color: var(--tk-blue);
  font-size: 12px;
  cursor: pointer;
  padding: 2px 0;
}
.auth-link:hover { text-decoration: underline; }
.auth-error {
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid #fecaca;
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 12px;
}
.auth-fade-enter-active,
.auth-fade-leave-active {
  transition: opacity 0.35s ease, transform 0.35s ease;
}
.auth-fade-enter-from,
.auth-fade-leave-to {
  opacity: 0;
  transform: translateY(-3px);
}
.auth-success {
  background: #e8f5ee;
  color: #0e9f6e;
  border: 1px solid #bfe6d2;
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 12px;
}
.auth-submit {
  width: 100%;
  height: 48px;
  margin-top: 10px;
  justify-content: center;
  border: none;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #fff;
  background: linear-gradient(135deg, #3d6ee0 0%, #2f56b8 100%);
  box-shadow: 0 8px 20px rgba(61, 110, 224, 0.28);
  transition: all 0.18s ease;
}
.auth-submit:hover {
  transform: translateY(-1px);
  background: linear-gradient(135deg, #2f56b8 0%, #26489d 100%);
  box-shadow: 0 12px 26px rgba(61, 110, 224, 0.34);
}
.auth-submit:active { transform: translateY(0); }
.auth-submit:disabled { opacity: 0.65; transform: none; }
.auth-switch {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--tk-faint);
}
.auth-switch button {
  border: none;
  background: transparent;
  color: var(--tk-blue);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  padding: 2px 0;
}
.auth-switch button:hover { text-decoration: underline; }

.auth-wrap { min-height:100svh; background:linear-gradient(#19355515,#24224850),url(/goldvale.png) center/cover; padding:95px 14px 38px }
.dark .auth-wrap { background-image:linear-gradient(#13133b40,#10173288),url(/moonlight.png) }
.auth-card { --tk-text:#422e38; --tk-blue:#94442b; --tk-muted:#735747; --tk-faint:#746054; background:#fff9e8; border:3px solid #382639; box-shadow:0 6px #382639, inset 0 0 0 5px #f6ddaa,0 18px 50px #20213955; border-radius:24px; padding:26px clamp(16px,5vw,34px) }
.auth-brand h1 { font-size:24px; margin:0 }
.auth-logo { width:64px; height:64px }
.auth-subtabs,.auth-register-hint,.auth-send,.auth-send:hover:not(:disabled) { background:#f7e6c5; border-color:#ddbe94; color:#65412c }
.auth-subtabs button.active { background:#fffdf5; box-shadow:0 2px #c99965 }
.auth-card :deep(input.tk-input) { border:1px solid #d1b28d; background:#fffef9; color:#392834 }
.auth-card :deep(input.tk-input:focus) { border-color:#af6721; box-shadow:0 0 0 3px #ffd57588 }
.auth-submit,.auth-submit:hover { color:#3d2837; background:#ffd15b; border:2px solid; box-shadow:0 4px #382639,inset 0 -4px #efa939 }
.auth-submit:hover { background:#ffde86 }

.auth-card { max-width:430px; min-height:516px; display:flex; flex-direction:column; justify-content:center; padding:22px clamp(18px,5vw,32px) }
.auth-brand { margin-bottom:14px }
.auth-subtabs { margin:0 0 6px }
.auth-form { gap:14px }
.auth-submit { margin-top:3px }
.register .auth-brand { display:flex; align-items:center; justify-content:center; gap:12px; margin-bottom:16px }
.register .auth-logo { width:36px; height:36px; margin:0 }
.register .auth-form { gap:12px }
.register .auth-subtabs,.register .auth-switch,.register .auth-submit { margin:0 }
.register .auth-submit { height:42px }
.register .auth-row-field :deep(.tk-input),.register .auth-send { height:40px; font-size:14px }
.register .auth-row-field :deep(input.tk-input) { padding-left:12px }
.register .auth-send { padding:0 10px }
@media(max-height:780px){ .auth-wrap { padding:76px 12px 16px } }
</style>
