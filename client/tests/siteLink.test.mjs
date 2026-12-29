import test from 'node:test'
import assert from 'node:assert/strict'
import { siteLink } from '../src/ui/siteLink.js'

test('站内旧链接保留路径、查询参数和锚点，其他域名与相对路径保持原样', () => {
  const site = 'goldsm.site'
  for (const suffix of ['', '/tools/poem?q=月&n=2#/list', '?a=1', '#/list']) {
    assert.equal(siteLink('http://' + site + suffix), 'https://' + site + suffix)
    assert.equal(siteLink('HTTP://' + site.toUpperCase() + ':80' + suffix), 'https://' + site + suffix)
  }
  for (const other of ['/login', 'https://' + site, 'http://' + site + '.example/test',
    'http://' + site + '@example.org/', 'http://example.org/?to=http://' + site]) {
    assert.equal(siteLink(other), other)
  }
})
