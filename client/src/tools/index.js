// 内置工具注册清单：新增工具 = 新建目录 + 在此登记一行
// 主页工具卡片会从这里渲染，路由在 router.js 中按 path 挂载
export const builtinTools = [
  { id: 'tang-poetry', name: '唐诗三百首', icon: '📜', desc: '诗词全文检索、诗人和题材分类、单字查找与背诵练习，支持离线下载', path: '/tools/poem' },
  {
    id: 'recruitment',
    name: '秋招追踪器',
    icon: '🎯',
    desc: '求职投递进度管理：记录、追踪、复盘、分析与提醒全流程',
    path: '/tools/recruitment',
  },
  {
    id: 'literature',
    name: '文献分析',
    icon: '📚',
    desc: '上传文献，AI 自动提取研究方法、核心结论等，一键导出 Excel',
    path: '/tools/literature',
  },
  {
    id: 'roomie',
    name: '合租生活管家',
    icon: '🏠',
    desc: '费用 AA 分摊、值日排班、公共物品登记提醒与室友公约管理',
    path: '/tools/roomie',
  },
]
