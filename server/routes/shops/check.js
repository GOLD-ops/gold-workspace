const { isIP } = require('node:net')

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

const categories = ['实用工具', '学习效率', '创意设计', '游戏娱乐', 'AI 应用', '其他']
const prices = ['免费', '部分收费', '付费']
const localDomain = /\.(?:local|localhost|localdomain|internal|lan|home|arpa|intranet|corp|test|invalid|onion)$/

// Parse without fetching. The approved snapshot and the external anchor must
// use the same canonical URL, including the browser's ASCII hostname.
function productURL(value) {
  const error = '请填写不含账号或密码的 HTTPS 公网网址'
  const address = parseURL(value)
  check(address && /^https:\/\/[^/?#]+/i.test(value) && !/[\s\\\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value) &&
    !address.username && !address.password && !/^https:\/\/[^/?#]*@/i.test(value), 400, error)
  const { hostname, href } = address
  check(hostname.length <= 253 && hostname.includes('.') && !isIP(hostname) &&
    !localDomain.test(hostname) && hostname.split('.').every(label =>
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)), 400, error)
  check(href.length <= 2048, 400, '产品网址过长')
  return href
}

function parseURL(value) {
  try { return new URL(value) } catch { return null }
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
  result.title = text(input.title, '产品或作品名', 24, submitting)
  // Autosave may receive an incomplete URL. Only validated links may enter
  // a review snapshot and the published window. Legacy art-only shops still work.
  const url = text(input.url, '产品网址', 2048)
  if (url) result.url = submitting ? productURL(url) : url
  if (url || input.category || input.pricing) {
    result.category = input.category ?? '其他'
    result.pricing = input.pricing ?? '免费'
    check(categories.includes(result.category), 400, '请选择产品分类')
    check(prices.includes(result.pricing), 400, '请选择收费方式')
  }
  result.description = text(input.description, '产品介绍', 300, submitting && !!url)
  result.prompt = text(input.prompt, '活动说明', 60, submitting && result.activity !== 'none')
  const voting = submitting && result.activity === 'vote'
  check(Array.isArray(input.options) && input.options.length === 2, 400, '请设置两个投票选项')
  result.options = input.options.map(option => text(option, '投票选项', 20, voting))
  check(!voting || result.options[0] !== result.options[1], 400, '两个选项不能相同')
  return result
}

module.exports = { ShopError, check, text, design }
