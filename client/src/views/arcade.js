export const games = [
  { id:'boat', title:'逆流纸舟', skill:'数字倒背', metric:'倒背位数', prompt:'记住数字，倒着输入', u:43, v:68,
    tip:'读出纸舟上的数字，等它漂走后倒着输入。比如 2345 要写成 5432，每轮多一位。' },
  { id:'tea', title:'一盏茶时', skill:'时间感知', metric:'平均误差', prompt:'凭感觉泡 3 秒，再点「出汤」', u:90, v:75, timed:true,
    tip:'点「开始泡茶」，凭感觉过了 3 秒就点「出汤」。连泡三盏，平均误差越小越好。' },
  { id:'windows', title:'窗灯寻异', skill:'观察力', metric:'通过轮数', prompt:'灯再亮时，找出变化的那一扇', u:76, v:64,
    tip:'记住窗灯的颜色和花纹。灯灭再亮时，找出变了模样的那一扇。' },
  { id:'bells', title:'檐下听铃', skill:'旋律记忆', metric:'通过轮数', prompt:'照着亮起的顺序敲铃', u:8, v:64,
    tip:'看亮起的铃，记住顺序再复奏。每轮多一声。' },
  { id:'flowers', title:'花田拾忆', skill:'空间记忆', metric:'通过轮数', prompt:'记住花开的位置，花落后点出来', u:29, v:76,
    tip:'记住短暂出现的花朵，再找出全部位置，顺序不限。' },
  { id:'fire', title:'流萤一瞬', skill:'反应速度', metric:'平均反应', prompt:'萤火虫一亮，就点画面', u:61, v:85, timed:true,
    tip:'等萤火虫亮起再点，抢先点击算失败。取三次平均反应时间。' },
]

export function formatScore(id, value) {
  if (value == null) return '未挑战'
  if (id === 'tea') return (value/1000).toFixed(3) + ' 秒'
  if (id === 'fire') return value + ' 毫秒'
  return value + (id === 'boat' ? ' 位' : ' 轮')
}

// 游客和离线练习直接在本机出题，不上传成绩。
export function practice(id, round, previous) {
  const random = n => Math.floor(Math.random()*n)
  const draw = (length,n) => Array.from({length},()=>random(n))
  if (id === 'bells') return {cards:round ? [...previous,random(5)] : draw(3,5)}
  if (id === 'flowers') {
    const cells = Array.from({length:16},(_,i)=>i)
    return {cards:Array.from({length:Math.min(12,3+round)},()=>cells.splice(random(cells.length),1)[0])}
  }
  if (id === 'boat') return {cards:draw(round+4,10)}
  if (id === 'windows') {
    const count = Math.min(5,3+Math.floor(round/3))**2
    return {cards:draw(count,4),changed:random(count)}
  }
  return {}
}
