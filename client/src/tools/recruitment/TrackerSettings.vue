<template>
  <div>
    <div class="tk-settings-section tk-card">
      <h4>AI 招聘信息识别</h4>
      <p class="tk-desc">
        粘贴招聘信息，AI 会提取公司和岗位。
        <template v-if="isAdmin">你在这里设置全站默认服务。已填写个人 API Key 的居民仍使用自己的服务。</template>
        <template v-else>默认使用小镇的 AI 服务。想用自己的服务，填好下方信息和 API Key 后保存即可。</template>
      </p>
      <div class="st-ai-layout">
        <div class="st-ai-fields">
          <div class="tk-field">
            <label>服务商</label>
            <EditableSelect
              v-model="s.ai_provider"
              :options="presetProviderOptions"
              placeholder="选择或输入服务商"
              @change="onProviderChange"
            />
          </div>
          <div class="tk-field">
            <label>接口地址</label>
            <input v-model="s.ai_base_url" class="tk-input" placeholder="https://api.deepseek.com" />
          </div>
          <div class="tk-field">
            <label>模型</label>
            <EditableSelect
              v-model="s.ai_model"
              :options="modelSelectOptions"
              placeholder="选择或输入模型"
              tip="可直接输入自定义模型名称"
            />
          </div>
          <div class="tk-field">
            <label>API Key</label>
            <div class="st-password">
              <input
                v-model="s.ai_api_key"
                :type="showKey ? 'text' : 'password'"
                class="tk-input"
                :placeholder="s.ai_api_key ? '已保存：' + s.ai_api_key + '（留空则不变）' : 'sk-…'"
              />
              <button
                type="button"
                class="st-eye"
                :title="showKey ? '隐藏' : '显示'"
                @click="showKey = !showKey"
              >
                <svg
                  v-if="!showKey"
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                <svg
                  v-else
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
              </button>
            </div>
          </div>
        </div>
        <div class="st-ai-save">
          <button class="tk-btn tk-btn-primary" @click="saveSettings('ai')">保存配置</button>
        </div>
      </div>
    </div>

    <div class="tk-settings-section tk-card st-mail">
      <h4 class="st-mail-heading">邮件提醒</h4>
      <p v-if="!resident" class="tk-desc">
        <RouterLink :to="{ path: '/login', query: { redirect: $route.fullPath } }">登录</RouterLink>后，就能用注册邮箱接收提醒。
      </p>
      <p v-else-if="loaded && !s.email" class="tk-desc">这个账号没有注册邮箱，暂时无法接收提醒。</p>
      <form v-else-if="s.email" class="st-mail-form" @submit.prevent="saveSettings('mail')">
        <div class="st-rules">
          <section class="st-rule">
            <label>
              <img src="/bells.svg" alt="" width="28" height="28" />
              日程提醒
              <input v-model="s.remind_enabled" type="checkbox" role="switch" true-value="1" false-value="0" />
            </label>
            <p>在笔试、面试等日程开始前提醒我。</p>
            <fieldset :disabled="s.remind_enabled !== '1'">
              提前
              <input v-model="s.remind_value" aria-label="提前多久" type="number" min="1" max="9999" required class="tk-input" />
              <select v-model="s.remind_unit" aria-label="提前时间单位" class="tk-select">
                <option value="day">天</option>
                <option value="hour">小时</option>
              </select>
              <input v-if="s.remind_unit === 'day'" v-model="s.remind_time" aria-label="当天发信时间" type="time" required class="tk-input" />
            </fieldset>
          </section>
          <section class="st-rule st-follow">
            <label>
              <img src="/scroll.svg" alt="" width="28" height="28" />
              投递跟进
              <input v-model="s.silence_enabled" type="checkbox" role="switch" true-value="1" false-value="0" />
            </label>
            <p>投递记录未更新时，提醒我跟进。</p>
            <fieldset :disabled="s.silence_enabled !== '1'">
              每隔
              <input v-model="s.silence_days" aria-label="跟进间隔天数" type="number" min="1" max="9999" required class="tk-input" />
              天提醒一次
            </fieldset>
          </section>
        </div>
        <section class="st-rule st-mailbox">
          <div>
            <strong><img src="/town-letter.png" alt="" width="32" height="28" />小镇信箱</strong>
            <p>注册邮箱 <bdi>{{ maskedEmail }}</bdi></p>
          </div>
          <div class="st-mail-btns">
            <button type="button" class="tk-btn" :disabled="testing" @click="testMail">
              {{ testing ? '寄送中…' : '寄一封测试信' }}
            </button>
            <button type="submit" class="tk-btn tk-btn-primary" :disabled="savingMail">
              {{ savingMail ? '保存中…' : '保存提醒' }}
            </button>
          </div>
        </section>
      </form>

      <div v-if="resident && reminders.length" class="st-remind-history">
        <div class="st-remind-history-title">最近提醒记录</div>
        <table class="st-table">
          <thead>
            <tr><th>提醒时间</th><th>公司</th><th>岗位</th><th>节点</th><th>类型</th><th>状态</th></tr>
          </thead>
          <tbody>
            <tr v-for="r in reminders.slice(0, 20)" :key="r.id">
              <td>{{ r.remind_at ? formatDateTime(r.remind_at) : '—' }}</td>
              <td>{{ r.company }}</td>
              <td>{{ r.position || '—' }}</td>
              <td>{{ r.milestone_name || '—' }}</td>
              <td>{{ r.kind === 'silence' ? '投递跟进' : '日程提醒' }}</td>
              <td>
                <span
                  v-if="r.sent"
                  class="st-sent"
                >已发送</span>
                <span
                  v-else-if="r.last_error"
                  class="st-failed"
                  :title="r.last_error"
                >发送失败</span>
                <span v-else class="st-pending">待发送</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, inject, computed, onMounted, onBeforeUnmount } from 'vue'
import { api, todayStr, formatDateTime } from '../../api'
import { confirmDialog } from '../../ui/confirm'
import EditableSelect from '../../ui/EditableSelect.vue'

const emit = defineEmits(['reload', 'notify'])

const PRESETS = {
  deepseek: {
    base: 'https://api.deepseek.com',
    model: 'deepseek-v4-flash',
    models: ['deepseek-v4-flash', 'deepseek-v4-pro'],
  },
  openai: {
    base: 'https://api.openai.com/v1',
    model: 'gpt-5.4-mini',
    models: [
      'gpt-5.4',
      'gpt-5.4-mini',
      'gpt-5.4-nano',
      'gpt-5.3-chat-latest',
      'gpt-5.2',
      'gpt-5.1',
      'gpt-5-mini',
    ],
  },
  kimi: {
    base: 'https://api.moonshot.cn/v1',
    model: 'kimi-k3',
    models: [
      'kimi-k3',
      'kimi-k2.6',
      'kimi-k2.7-code',
      'kimi-k2.7-code-highspeed',
    ],
  },
  custom: { base: '', model: '', models: [] },
}

const presetProviderOptions = [
  { value: 'deepseek', label: 'DeepSeek' },
  { value: 'openai', label: 'OpenAI' },
  { value: 'kimi', label: 'Kimi（Moonshot）' },
]

const s = ref({
  email: '',
  silence_days: '14',
  silence_enabled: '1',
  remind_enabled: '1',
  remind_value: '1',
  remind_unit: 'day',
  remind_time: '08:00',
  ai_provider: 'deepseek',
  ai_base_url: '',
  ai_model: '',
  ai_api_key: '',
})
const modelSelectOptions = computed(() =>
  (PRESETS[s.value.ai_provider]?.models || []).map((m) => ({ value: m, label: m }))
)
const reminders = ref([])
const pendingImport = ref(null)
let lastProvider = 'deepseek'
const resident = inject('resident')
const isAdmin = computed(() => !!resident.value?.is_admin)
const loaded = ref(false)
const testing = ref(false)
const savingMail = ref(false)
const maskedEmail = computed(() => s.value.email.replace(/^(.{1,2})[^@]*@/, '$1***@'))
const showKey = ref(false)

onMounted(async () => {
  try {
    const settings = await api('/api/recruitment/settings')
    if (disposed) return
    s.value = { ...s.value, ...settings }
    loaded.value = true
  } catch (error) {
    emit('notify', error.message || '设置加载失败，请重试', 'error')
    return
  }
  if (s.value.ai_provider === 'custom') s.value.ai_provider = ''
  lastProvider = s.value.ai_provider || 'custom'
  // 未配置时自动预填当前服务商的默认接口地址与模型
  const preset = PRESETS[s.value.ai_provider] || {}
  if (!s.value.ai_base_url && preset.base) s.value.ai_base_url = preset.base
  if (!s.value.ai_model && preset.model) s.value.ai_model = preset.model
  if (!resident.value) return
  loadReminders()
  // 每 60 秒自动刷新提醒记录，让「已发送」状态及时更新
  remindTimer = setInterval(loadReminders, 60000)
})

let disposed = false
let remindTimer = null
onBeforeUnmount(() => {
  disposed = true
  clearInterval(remindTimer)
})

async function loadReminders() {
  try {
    reminders.value = await api('/api/recruitment/settings/reminders')
  } catch {
    reminders.value = []
  }
}

function onProviderChange(provider) {
  if (provider === lastProvider) return
  applyProvider(provider)
}

function applyProvider(provider) {
  const prevPreset = PRESETS[lastProvider]
  const nextPreset = PRESETS[provider]
  const toPreset = !!(nextPreset && (nextPreset.base || nextPreset.model))
  const fromPreset = !!(prevPreset && (prevPreset.base || prevPreset.model))
  if (toPreset) {
    if (!fromPreset) {
      s.value.ai_base_url = nextPreset.base
      s.value.ai_model = nextPreset.model
    } else {
      if (!s.value.ai_base_url || s.value.ai_base_url === prevPreset.base) s.value.ai_base_url = nextPreset.base
      if (!s.value.ai_model || s.value.ai_model === prevPreset.model) s.value.ai_model = nextPreset.model
    }
  } else if (fromPreset) {
    // 切换到自定义服务商：若地址/模型仍是上一服务商默认值则清空；用户改过则保留
    if (!s.value.ai_base_url || s.value.ai_base_url === prevPreset.base) s.value.ai_base_url = ''
    if (!s.value.ai_model || s.value.ai_model === prevPreset.model) s.value.ai_model = ''
  }
  lastProvider = provider
}

const settingKeys = {
  ai: ['ai_provider', 'ai_base_url', 'ai_model', 'ai_api_key'],
  mail: ['silence_days', 'silence_enabled', 'remind_enabled', 'remind_value', 'remind_unit', 'remind_time'],
}

async function saveSettings(scope) {
  if (scope === 'mail' && !resident.value) {
    emit('notify', '游客请先登录后使用邮件提醒')
    return false
  }
  if (scope === 'mail') {
    if (savingMail.value) return
    savingMail.value = true
  }
  try {
    // 各组独立保存，也不覆盖其他组里尚未保存的编辑。
    const keys = settingKeys[scope].filter(key => {
      if (key === 'silence_days') return s.value.silence_enabled === '1'
      if (key === 'remind_time' && s.value.remind_unit !== 'day') return false
      if (key.startsWith('remind_') && key !== 'remind_enabled') return s.value.remind_enabled === '1'
      return true
    })
    const original = Object.fromEntries(keys.map(k => [k, s.value[k]]))
    const payload = { ...original }
    if (scope === 'ai') {
      payload.ai_provider = String(payload.ai_provider || '').trim() || 'custom'
      if (String(payload.ai_api_key || '').includes('****')) delete payload.ai_api_key
    }
    const result = await api('/api/recruitment/settings', { method: 'PUT', body: payload })
    for (const key of keys) {
      if (s.value[key] !== original[key] || result[key] === undefined) continue
      s.value[key] = key === 'ai_provider' && result[key] === 'custom' ? '' : result[key]
    }
    if (scope === 'mail') loadReminders()
    emit('notify', scope === 'mail' ? '提醒已保存' : '设置已保存')
    return true
  } catch (e) {
    emit('notify', e.message, 'error')
    return false
  } finally {
    if (scope === 'mail') savingMail.value = false
  }
}

async function testMail() {
  if (testing.value) return
  testing.value = true
  try {
    await api('/api/recruitment/settings/test-mail', { method: 'POST' })
    emit('notify', '测试信已寄往注册邮箱')
  } catch (e) {
    emit('notify', e.message, 'error')
  } finally {
    testing.value = false
  }
}

async function exportData() {
  const data = await api('/api/recruitment/companies/export')
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `求职事务所备份-${todayStr()}.json`
  a.click()
  URL.revokeObjectURL(a.href)
  emit('notify', '已导出 JSON 备份')
}

async function importFile(e) {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  try {
    const data = JSON.parse(await file.text())
    if (!data || !Array.isArray(data.companies)) {
      throw new Error('文件不是有效的求职事务所备份')
    }
    pendingImport.value = { name: file.name, count: data.companies.length, data }
  } catch (err) {
    emit('notify', `导入失败：${err.message}`)
  }
}

async function doImport(mode) {
  const info = pendingImport.value
  pendingImport.value = null
  try {
    const r = await api('/api/recruitment/companies/import', {
      method: 'POST',
      body: { mode, data: info.data },
    })
    emit('reload')
    emit('notify', `导入完成：新增 ${r.imported} 条，合并 ${r.merged} 条`)
  } catch (err) {
    emit('notify', `导入失败：${err.message}`)
  }
}

async function clearAll() {
  const ok1 = await confirmDialog({
    title: '清空全部数据',
    message: '确定清空我的全部投递数据（公司、节点、笔记、提醒）吗？此操作不可恢复！建议先导出备份。',
    confirmText: '清空数据',
  })
  if (!ok1) return
  const ok2 = await confirmDialog({
    title: '再次确认',
    message: '真的要清空我的数据吗？清空后所有记录将无法找回。',
    confirmText: '确认清空',
  })
  if (!ok2) return
  await api('/api/recruitment/companies', { method: 'DELETE' })
  emit('reload')
  emit('notify', '已清空我的数据')
}

</script>

<style scoped>
.st-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 12.5px;
}
.st-table th {
  text-align: left;
  padding: 9px 12px;
  color: var(--tk-faint);
  font-weight: 600;
  font-size: 11.5px;
  letter-spacing: 0.02em;
  background: #f7f9fc;
}
.st-table th:first-child { border-radius: 10px 0 0 10px; }
.st-table th:last-child { border-radius: 0 10px 10px 0; }
.st-table td {
  text-align: left;
  padding: 10px 12px;
  color: var(--tk-muted);
  border: none;
}
.st-table tbody tr {
  transition: background 0.12s ease;
}
.st-table tbody tr:hover { background: #f7f9fc; }
.st-table td:first-child { color: var(--tk-text); }
.st-sent {
  display: inline-block;
  color: #0e9f6e;
  background: #e8f5ee;
  border-radius: 999px;
  padding: 2px 10px;
  font-weight: 600;
}
.st-pending {
  display: inline-block;
  color: #d97706;
  background: #fef3c7;
  border-radius: 999px;
  padding: 2px 10px;
  font-weight: 600;
}
.st-failed {
  display: inline-block;
  color: #dc2626;
  background: #fee2e2;
  border-radius: 999px;
  padding: 2px 10px;
  font-weight: 600;
  cursor: help;
}
.st-import-modal { max-width: 520px; }
.st-import-file { font-size: 13px; color: var(--tk-muted); margin-bottom: 16px; }
.st-import-hint { font-size: 12px; color: var(--tk-faint); margin-bottom: 12px; }
.st-import-options { display: grid; gap: 10px; }
.st-import-options .tk-btn {
  justify-content: space-between;
  width: 100%;
  padding: 14px 18px;
  border-radius: 12px;
  flex-wrap: wrap;
}
.st-import-sub {
  font-size: 11.5px;
  opacity: 0.75;
  font-weight: 400;
  width: 100%;
  text-align: left;
}
.st-group { margin-top: 16px; }
.st-group:first-of-type { margin-top: 10px; }
.tk-settings-section .tk-desc { margin: 7px 0 14px; line-height: 1.75; font-size: 13px; }
.tk-desc a { color: var(--tk-blue); font-weight: bold; }
.st-mail { container: mail-settings / inline-size; }
.st-mail-form { display: grid; gap: 14px; }
.st-mail .st-mail-heading { margin: 0 0 12px; }
.st-rules {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  gap: 14px;
}
.st-rule {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: #fff4d6;
  border: 1px solid #deb275;
  border-radius: 7px;
  padding: 14px 16px;
  box-shadow: inset 0 2px #fff9e8, 0 2px #c6834533;
}
.st-rule.st-follow { background: #edf5dc; border-color: #aac18d; }
.st-mailbox { background: #e5f3f5; border-color: #93bdbe; }
.st-mailbox img { object-fit: contain; image-rendering: pixelated; }
.st-mailbox bdi { color: var(--tk-blue); font-weight: bold; overflow-wrap: anywhere; }
.st-rule label { cursor: pointer; }
.st-rule label, .st-mailbox strong {
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--tk-text);
  font-size: 15px;
  font-weight: 800;
}
.st-rule [role="switch"] {
  appearance: none;
  display: grid;
  align-content: center;
  margin: 0 0 0 auto;
  width: 41px;
  height: 23px;
  border: 2px solid #55393d;
  border-radius: 6px;
  background: #cebca3;
  box-shadow: 0 2px #55393d;
  cursor: pointer;
}
.st-rule [role="switch"]::before {
  content: "";
  width: 13px;
  height: 13px;
  border: 1px solid #54383a;
  border-radius: 3px;
  background: #fffbed;
  box-shadow: inset 0 -3px #f1d39a;
  margin-inline: 2px;
}
.st-rule [role="switch"]:checked { background: #34947b; }
.st-rule [role="switch"]:checked::before { justify-self: end; }
.st-rule [role="switch"]:focus-visible { outline: 3px solid var(--tk-blue); outline-offset: 3px; }
.st-rule p { margin: 9px 0 13px; line-height: 1.65; color: var(--tk-muted); font-size: 13px; }
.st-rule fieldset, .st-mail-btns {
  margin: auto 0 0;
  padding: 11px 0 0;
  border: none;
  border-top: 1px dashed #9c6b405e;
  min-width: 0;
}
.st-rule fieldset {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  font-size: 13px;
  font-weight: 600;
}
.st-rule fieldset:disabled { opacity: .55; }
.st-rule fieldset :is(input,select) {
  height: 36px;
  min-width: 0;
  padding: 5px 8px;
  font-size: 14px;
  font-weight: 700;
}
.st-rule fieldset input[type="number"] { width: 70px; text-align: center; }
.st-rule fieldset select { width: 66px; background-position: right 6px center; padding-right: 21px; }
.st-mail-btns { display: grid; grid-template-columns: 1.15fr 1fr; gap: 10px; }
.st-mail-btns .tk-btn { height: 36px; padding-inline: 8px; justify-content: center; white-space: nowrap; }
@container mail-settings (min-width: 800px) {
  .st-mail-form { grid-template-columns: minmax(0, 1fr) max(244px, 27%); }
  .st-rules { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container mail-settings (min-width: 480px) and (max-width: 799px) {
  .st-mailbox { flex-direction: row; align-items: center; justify-content: space-between; gap: 12px; }
  .st-mailbox p { margin: 4px 0 0; }
  .st-mail-btns { margin: 0; padding: 0; border: none; min-width: 210px; }
}
@media (max-width: 580px) {
  .st-rule { padding: 12px; }
  .st-ai-save { width: 100%; padding-left: 0; justify-content: flex-end; }
}
@container (max-width: 275px) {
  .st-rule fieldset { gap: 5px; }
  .st-rule fieldset input[type="number"] { appearance: textfield; width: 49px; padding-inline: 4px; }
  .st-rule fieldset input::-webkit-inner-spin-button { appearance: none; }
  .st-rule fieldset select { width: 58px; padding-left: 5px; }
  .st-rule fieldset input[type="time"] { padding-inline: 4px; }
}
@container (max-width: 228px) {
  .st-rule fieldset { gap: 3px; }
  .st-rule fieldset input[type="number"] { width: 42px; padding-inline: 2px; }
  .st-rule fieldset select { width: 54px; background-position: right 3px center; padding-inline: 4px 17px; }
  .st-rule fieldset input[type="time"] { padding-inline: 2px; }
}
.st-ai-layout {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  flex-wrap: wrap;
}
.st-ai-fields {
  display: grid;
  grid-template-columns: 1fr 1.5fr 1fr 1.35fr;
  gap: 16px;
  flex: 1;
  min-width: 0;
}
.st-ai-fields .tk-field {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
@media (max-width: 1090px) {
  .st-ai-fields { grid-template-columns: repeat(2,minmax(0,1fr)); }
}
.st-ai-fields .tk-field label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--tk-muted);
}
.st-ai-save {
  display: flex;
  align-items: center;
  flex: none;
  margin-left: auto;
  padding-left: 14px;
}
.st-actions {
  margin-top: 16px;
  margin-bottom: 0;
}
.st-remind-history {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed var(--tk-border);
}
.st-remind-history-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--tk-text);
  margin-bottom: 10px;
}
.st-password { position: relative; }
.st-password .tk-input { padding-right: 42px; }
.st-password input[type='password']::-ms-reveal,
.st-password input[type='password']::-ms-clear {
  display: none;
}
.st-eye {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  border: none;
  background: transparent;
  color: #98a2b3;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  border-radius: 6px;
  transition: color 0.15s ease;
}
.st-eye:hover { color: var(--tk-blue); }
@media (max-width: 700px) {
  .st-table { display: block; overflow-x: auto; white-space: nowrap; }
}
</style>
