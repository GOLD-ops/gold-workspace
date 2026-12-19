// 地图上的称呼与各工具内的正式名称分开维护
export const townName = '楠栖镇'
export const builtinTools = [
  { id:'tang-poetry', name:'听雨书院', title:'整本书阅读学习工具', iconPath:'/scroll.svg', path:'/tools/poem',
    desc:'旅人，屋檐下有个空位。挑一本书慢慢读，或是留半句诗，听听你能不能接上下一句。', u:16,v:32,door:[18,68] },
  { id:'recruitment', name:'求职事务所', title:'秋招追踪器', iconPath:'/target.svg', path:'/tools/recruitment',
    desc:'把想去的公司钉上软木板吧！每投一份简历，就往前挪一枚小旗子。面试前我会提醒你，回来咱们再聊聊哪一关最难。', u:36,v:34,door:[40,65] },
  { id:'literature', name:'星灯文献馆', title:'文献分析', iconPath:'/books.svg', path:'/tools/literature',
    desc:'灯还亮着呢。把论文放在桌上，AI 馆员会替你夹好「研究方法」和「关键结论」两枚书签，还能装进一张 Excel 表带走。', u:63,v:30,door:[63,65] },
  { id:'roomie', name:'暖灯合租屋', title:'合租生活管家', iconPath:'/cottage.svg', path:'/tools/roomie',
    desc:'欢迎回家！冰箱上贴着这周的值日表，水电费已经可以摊开算啦。别忘了和室友一起写下小屋公约，给夜归的人留盏灯。', u:86,v:39,door:[83,69] },
]
