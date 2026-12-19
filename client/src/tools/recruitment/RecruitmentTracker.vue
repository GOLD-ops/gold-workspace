<template>
  <div class="tk">
    <div class="tk-header tool-strip">
      <div class="tk-tabs">
        <button
          v-for="t in tabs"
          :key="t.key"
          :class="{ active: view === t.key }"
          :aria-current="view === t.key ? 'page' : undefined"
          @click="view = t.key"
        >
          <TownGlyph :name="t.key"/>
          {{ t.label }}
        </button>
      </div>
    </div>

    <TrackerList
      v-if="view === 'list'"
      :companies="companies"
      @open-company="openCompany"
      @open-application="openApplication"
      @add-application="addApplication"
      @remove-company="removeCompany"
      @remove-application="removeApplication"
      @reload="reload"
      @notify="notify"
    />
    <TrackerKanban
      v-else-if="view === 'kanban'"
      :companies="companies"
      @open-application="openApplication"
      @move="moveStatus"
      @notify="notify"
    />
    <TrackerDashboard v-else-if="view === 'dashboard'" />
    <TrackerNotes v-else-if="view === 'notes'" @notify="notify" />
    <TrackerSettings v-else @reload="reload" @notify="notify" />

    <CompanyModal
      v-if="companyModal.open"
      :company="companyModal.company"
      @open-application="openApplication"
      @add-application="addApplication"
      @reload="reload"
      @close="companyModal.open = false"
      @saved="onSaved"
      @notify="notify"
    />
    <ApplicationModal
      v-if="appModal.open"
      :application="appModal.application"
      :company-id="appModal.companyId"
      :initial-status="appModal.initialStatus"
      @close="appModal.open = false"
      @saved="onSaved"
      @notify="notify"
    />

    <div v-if="toast" class="tk-toast" :class="{ error: toastType === 'error' }">{{ toast }}</div>
  </div>
</template>

<script setup>
import TownGlyph from '../../ui/TownGlyph.vue'
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { api } from '../../api'
import './tracker.css'
import TrackerList from './TrackerList.vue'
import TrackerKanban from './TrackerKanban.vue'
import TrackerDashboard from './TrackerDashboard.vue'
import TrackerNotes from './TrackerNotes.vue'
import TrackerSettings from './TrackerSettings.vue'
import CompanyModal from './CompanyModal.vue'
import ApplicationModal from './ApplicationModal.vue'

const tabs = [
  { key: 'list', label: '列表' },
  { key: 'kanban', label: '看板' },
  { key: 'dashboard', label: '仪表盘' },
  { key: 'notes', label: '笔记库' },
  { key: 'settings', label: '设置' },
]

const view = ref('list')
watch(view, () => window.scrollTo({ top: 0, behavior: 'instant' }))
const companies = ref([])
const companyModal = ref({ open: false, company: null })
const appModal = ref({ open: false, application: null, companyId: null })
const toast = ref('')
const toastType = ref('')
let toastTimer = null

onMounted(reload)
onUnmounted(() => clearTimeout(toastTimer))

async function reload() {
  try {
    companies.value = await api('/api/recruitment/companies')
  } catch (error) {
    notify(error.message || '公司列表加载失败', 'error')
  }
}

function openCompany(company = null) {
  companyModal.value = { open: true, company }
}

async function openApplication(application, companyId = null) {
  let app = application || null
  if (app && app.id) {
    try {
      // 列表接口不含节点笔记，打开时拉取完整详情（含笔记）
      app = await api(`/api/recruitment/applications/${app.id}`)
    } catch (error) {
      notify(error.message || '投递详情加载失败，请重试', 'error')
      return
    }
  }
  appModal.value = {
    open: true,
    application: app,
    companyId:
      companyId || (app && app.company_id) || null,
  }
}

function addApplication(companyId) {
  appModal.value = { open: true, application: null, companyId }
}

async function onSaved() {
  companyModal.value.open = false
  appModal.value.open = false
  notify('已保存')
  await reload()
}

async function moveStatus({ id, status }) {
  try {
    if (typeof id === 'string' && id.startsWith('virtual-')) {
      const companyId = Number(id.slice(8))
      if (status !== '未投递') {
        appModal.value = { open: true, application: null, companyId, initialStatus: status }
      }
      return
    }
    await api(`/api/recruitment/applications/${id}/status`, {
      method: 'PATCH',
      body: { status },
    })
    notify(`已移动到「${status}」`)
    await reload()
  } catch (e) {
    notify(e.message, 'error')
  }
}

async function removeCompany(id) {
  await api(`/api/recruitment/companies/${id}`, { method: 'DELETE' })
  notify('公司已删除')
  await reload()
}

async function removeApplication(id) {
  await api(`/api/recruitment/applications/${id}`, { method: 'DELETE' })
  notify('投递已删除')
  await reload()
}

function notify(msg, type = '') {
  toast.value = msg
  toastType.value = type
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = ''
  }, 2600)
}
</script>
