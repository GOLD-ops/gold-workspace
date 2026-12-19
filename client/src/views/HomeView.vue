<template>
  <TownScene :tools="builtinTools" :admin="isAdmin" @journey="historyDialog.showModal()"/>
  <dialog class="parchment" v-if="isAdmin" ref="historyDialog" aria-label="过往经历">
    <button @click="historyDialog.close()">关闭</button>
    <h2>我的冒险手记</h2>
      <div class="timeline">
        <div class="timeline-item" v-for="(item, i) in journey" :key="i">
          <img class="timeline-dot" :src="builtinTools[i].iconPath" alt=""/>
          <div class="timeline-card">
            <span class="timeline-date">{{ item.date }}</span>
            <h3>{{ item.title }}</h3>
            <p>{{ item.desc }}</p>
          </div>
        </div>
      </div>

  </dialog>
</template>
<script setup>
import TownScene from './TownScene.vue'
import { ref, computed } from 'vue'
import { getStoredUser } from '../api'
import { builtinTools } from '../tools'

const historyDialog = ref(null)
const isAdmin = computed(() => !!(getStoredUser() && getStoredUser().is_admin))

// 过往经历数据（后续可改为从API读取）
const journey = ref([
  {
    date: '2026.07 - 至今',
    title: 'GOLD Workspace · AI 效率工具站（独立产品）',
    desc: '以自身秋招求职与文献阅读的真实场景切入，以 AI 协作方式独立完成产品定义、设计与开发上线：秋招追踪器提供“公司—投递—节点”全流程管理与阶段提醒；文献分析工具支持自定义字段、AI 批量抽取与一键导出，两款工具均在真实使用中持续迭代。',
  },
  {
    date: '2026.06 - 2026.08',
    title: '美的集团 · 企业数字平台 ｜ 产品经理实习',
    desc: '专注 AI 产品从设计到落地的完整闭环：主导 4 个经营分析 Agent 的设计，将专家经验沉淀为标准化分析能力并推动上线；梳理 20 余张报表口径构建 AI 知识库，实现口径查询秒级自助响应；独立完成 Canva MCP 接入方案，并以 100 余条用例推动 AI 输出测试与闭环优化。',
  },
  {
    date: '2026.02 - 2026.05',
    title: '武汉智创未来教育科技有限公司 ｜ AI 产品经理实习',
    desc: '主导编程类 AI 学伴产品：设计 Agent 工作流并接入信奥知识库与题库，上线后答疑工作量降低约 60%；基于用户行为数据设计 AI 激励策略，搭建管理员看板与“拔尖创新人才”评价体系，支撑产品迭代。',
  },
  {
    date: '2023.10 - 2024.02',
    title: '用友网络科技股份有限公司 ｜ 产品经理实习',
    desc: '参与 YonSuite 企业客户实施，协助 3 家中型企业将采购、销售、库存等业务流程转化为系统配置方案；识别 6 项产品体验痛点并协同研发优化，使客户关键操作步骤平均减少 24%。',
  },
])

</script>

<style scoped>
dialog { width:min(92vw,760px); padding:clamp(16px,4vw,36px); color:#402c34; background:repeating-linear-gradient(#fff9e7 0 29px,#f4e6cb 29px 30px); border:3px solid; box-shadow:0 6px #492e36,inset 0 0 0 5px #ffdf9d; border-radius:20px }
dialog::backdrop { backdrop-filter:blur(5px); background:#13163580 }
button { position:absolute; right:12px; top:15px; cursor:pointer; padding:7px 14px; background:#ffd560; border:2px solid; border-radius:10px; box-shadow:0 2px #382639 }
h2 { margin:0 0 28px }
.timeline { margin:0 0 0 16px; border-left:2px dashed #bd8964 }
.timeline-item { position:relative; padding:0 0 16px 32px }
.timeline-dot { position:absolute; width:36px; left:-19px; background:#fff9e7 }
.timeline-date { font:bold 14px monospace; color:#914527 }
h3 { margin:8px 0; font-size:17px }
p { font-size:15px; line-height:2; margin:0 0 12px; color:#614838 }
</style>
