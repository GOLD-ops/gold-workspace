import test from 'node:test'
import assert from 'node:assert/strict'
import { gates, isWalkable, nearest, routeTo } from '../src/views/townPaths.js'
import { games } from '../src/views/arcade.js'
import { builtinTools } from '../src/tools/index.js'
import { arrival, exits, sights } from '../src/views/destinations.js'

const at = (x,y) => y * 100 + x

function checkRoute(area, from, to) {
  const route = routeTo(area, from, to)
  assert.equal(route.at(-1), to, `${area} ${from} → ${to}`)
  let last = from
  for (const k of route) {
    assert.ok(isWalkable(area, k))
    const dx = k % 100 - last % 100
    const dy = Math.floor(k / 100) - Math.floor(last / 100)
    assert.equal(Math.max(Math.abs(dx), Math.abs(dy)), 1)
    assert.ok(isWalkable(area, last + dx) && isWalkable(area, last + dy * 100))
    last = k
  }
  return route
}

test('every exit and arrival is on connected ground in both plaza layouts', () => {
  for (const [area, exits] of Object.entries(gates)) {
    const start = at(exits[0].x, exits[0].y)
    const reachable = new Set([start])
    for (const k of reachable) {
      for (const step of [1, -1, 100, -100]) {
        if (isWalkable(area, k + step)) reachable.add(k + step)
      }
    }
    for (let k = 0; k < 10000; k++) {
      assert.equal(reachable.has(k), isWalkable(area, k), `${area} cell ${k}`)
    }
    for (const gate of exits) {
      assert.ok(isWalkable(area, at(gate.x, gate.y)))
      assert.ok(isWalkable(gate.to, at(gate.enterX, gate.enterY)))
      if (gate.to === 'plaza') {
        assert.ok(isWalkable('market', at(gate.marketEnterX, gate.marketEnterY)))
      }
    }
    if (exits.length === 2) {
      const other = at(exits[1].x, exits[1].y)
      checkRoute(area, start, other)
      checkRoute(area, other, start)
    }
  }
})

test('town preserves the bridge spawn, building doors and game stops', () => {
  const stops = [
    ...builtinTools.map(t => t.door),
    ...games.map(g => [Math.max(10, g.u), Math.max(68, g.v + 1)]),
  ]
  for (const [x,y] of stops) checkRoute('town', at(49,78), at(x,y))
  const crossing = checkRoute('town', at(18,68), at(69,96))
  assert.ok(crossing.some(k => k % 100 === 49 && k >= 7600 && k < 8100))
})

test('visitors can walk to all four shops, five stalls and other points of interest', () => {
  assert.equal(sights.street.length,4)
  assert.equal(sights.market.length,5)
  for (const [area, places] of Object.entries(sights)) {
    for (const place of places) checkRoute(area,at(...arrival[area]),at(...place.door))
  }
})

test('every road sign has a matching exit, with a way back to the same district', () => {
  for (const [area, signs] of Object.entries(exits)) {
    for (const sign of signs) {
      const gate = gates[area].find(g=>g.to===sign.to)
      assert.ok(gate)
      checkRoute(area,at(...arrival[area]),at(gate.x,gate.y))
      const back = gates[sign.to].find(g=>g.to===(area==='market'?'plaza':area))
      assert.ok(back)
      checkRoute(sign.to,at(gate.enterX,gate.enterY),at(back.x,back.y))
    }
  }
})

test('off-path clicks snap to land, never into the stream, tree, shops or stalls', () => {
  for (const [area,x,y] of [
    ['town',49,88], ['plaza',9,43], ['plaza',48,50], ['street',72,76],
    ['market',24,47], ['market',26,71], ['market',70,50],
    ['market',84,69], ['market',70,81],
  ]) {
    assert.equal(isWalkable(area, at(x,y)), false)
    const land = nearest(area, x, y)
    assert.ok(isWalkable(area, land))
    assert.deepEqual(routeTo(area, land, land), [land])
  }
})
