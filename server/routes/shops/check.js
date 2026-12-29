class ShopError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function check(condition, status, message) {
  if (!condition) throw new ShopError(status, message)
}

function text(value, label, max, required = false) {
  if (value == null && !required) return ''
  check(typeof value === 'string', 400, label + '需要填写文字')
  const clean = value.trim()
  check(clean || !required, 400, '请填写' + label)
  check(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(clean), 400, label + '含有不可显示的字符')
  check(clean.length <= max * 2 && [...clean].length <= max, 400, label + '最多' + max + '字')
  return clean
}

const colors = ['rose', 'sage', 'blue', 'honey']
const presets = {
  template: ['garden', 'studio', 'library'],
  sign: ['wood', 'cream', 'dark'],
  awning: colors,
  pattern: ['stripe', 'solid'],
  plant: ['tulip', 'daisy', 'fern'],
  curtain: colors,
  activity: ['name', 'vote', 'none'],
}

// Only these fields can travel from a private draft into the public window.
function design(input, submitting = false) {
  check(input && typeof input === 'object', 400, '请填写店铺资料')
  const result = {}
  for (const [key, values] of Object.entries(presets)) {
    check(values.includes(input[key]), 400, '请选择已提供的装修和活动')
    result[key] = input[key]
  }
  const { art } = input
  if (!['bouquet', 'sunset', 'book', 'cat'].includes(art)) {
    check(typeof art === 'string' && /^px:[0-9a-f]{256}$/.test(art), 400, '请选择作品或提交一幅 16 × 16 的像素画')
    check(/[1-9a-f]/.test(art), 400, '像素画至少要涂一格颜色')
  }
  result.art = art
  const slots = new Set()
  result.furniture = {}
  for (const key of ['display', 'board', 'bell', 'guestbook', 'shelf', 'plant']) {
    const value = input.furniture?.[key]
    check(Number.isInteger(value) && value >= -1 && value <= 7, 400, '请重新选择家具位置')
    check(value === -1 || !slots.has(value), 400, '同一个位置只能摆一件家具')
    slots.add(value)
    result.furniture[key] = value
  }
  result.name = text(input.name, '店名', 12, submitting)
  result.title = text(input.title, '作品名', 24, submitting)
  result.description = text(input.description, '作品介绍', 300)
  result.prompt = text(input.prompt, '活动说明', 60, submitting && result.activity !== 'none')
  const voting = submitting && result.activity === 'vote'
  check(Array.isArray(input.options) && input.options.length === 2, 400, '请设置两个投票选项')
  result.options = input.options.map(option => text(option, '投票选项', 20, voting))
  check(!voting || result.options[0] !== result.options[1], 400, '两个选项不能相同')
  return result
}

module.exports = { ShopError, check, text, design }
