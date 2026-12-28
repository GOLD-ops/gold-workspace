// Positions are the character's feet in image percentages. The two plaza
// layouts have different clearances once the stalls are set up.
export const gates = {
  town: [
    { to:'plaza', x:69, y:96, enterX:28, enterY:46, marketEnterX:39, marketEnterY:59 },
  ],
  plaza: [
    { to:'town', x:24, y:31, enterX:71, enterY:89 },
    { to:'street', x:84, y:41, enterX:21, enterY:91 },
  ],
  market: [
    { to:'town', x:36, y:50, enterX:71, enterY:89 },
    { to:'street', x:84, y:41, enterX:21, enterY:91 },
  ],
  street: [
    { to:'plaza', x:12, y:82, enterX:84, enterY:52, marketEnterX:91, marketEnterY:55 },
  ],
}

const cell = (x,y) => y * 100 + x
const col = k => k % 100
const row = k => Math.floor(k / 100)
const grids = {}

// Each cross-section is [y, left edge, right edge]. Interpolating the edges
// lets a bend follow the river or a wall without filling in the gaps between
// separate paths. A zero cost cuts an obstacle out of the walkable ground.
function strip(area, sections, cost = 1) {
  const grid = grids[area] ??= new Float32Array(10000)
  for (let i = 1; i < sections.length; i++) {
    const [top, left, right] = sections[i - 1]
    const [bottom, endLeft, endRight] = sections[i]
    for (let y = top; y <= bottom; y++) {
      const t = (y - top) / (bottom - top)
      const a = Math.round(left + t * (endLeft - left))
      const b = Math.round(right + t * (endRight - right))
      grid.fill(cost, cell(a, y), cell(b, y) + 1)
    }
  }
}

// 楠栖镇. Both meadows are open to exploration, with a cheaper walking
// surface along the paths to the doors and the new downhill turn.
strip('town', [[63,28,42],[67,7,44],[74,5,43],[81,5,41],[86,13,40],[97,20,40]], 2.45)
strip('town', [[64,57,74],[68,56,80],[69,56,95],[79,57,95],[87,58,86],[97,62,79]], 2.45)
strip('town', [[76,45,53],[77,41,57],[80,40,58]], 2.45) // bridge deck
strip('town', [[73,67,73],[75,67,73]], 0)
strip('town', [[74,73,74],[79,73,74]], 0) // wind chime post
strip('town', [[75,9,15],[77,9,15]], 0)
strip('town', [[89,30,34],[92,25,34],[94,25,27]], 0)
strip('town', [[88,81,83],[91,76,83],[94,76,78]], 0)
const paths = [
  [[8,81],[16,80],[26,80],[36,79],[41,79],[46,77],[50,77],[57,79],[64,80],[77,80],[89,81]],
  [[18,68],[21,71],[19,75],[20,80]],
  [[40,65],[41,66],[37,70],[36,73],[38,79]],
  [[63,65],[60,68],[61,71],[63,74],[61,79]],
  [[83,69],[81,72],[82,76],[82,80]],
  [[80,80],[74,85],[70,90],[69,96]],
]
for (const path of paths) {
  for (let i = 1; i < path.length; i++) {
    const [x,y] = path[i - 1], [u,v] = path[i]
    const steps = Math.max(Math.abs(u - x), Math.abs(v - y))
    for (let j = 0; j <= steps; j++) {
      const k = cell(Math.round(x + (u-x)*j/steps), Math.round(y + (v-y)*j/steps))
      if (grids.town[k]) grids.town[k] = 1
    }
  }
}

// 溪畔广场. Leave the bench, tree trunk and stream out of the paved area.
strip('plaza', [[31,23,25],[35,26,28],[40,24,27],[45,26,31],[52,25,36],[55,22,39]])
strip('plaza', [[49,64,71],[54,60,92],[56,57,95]])
strip('plaza', [[40,83,87],[47,81,87],[51,79,89],[54,73,93]])
strip('plaza', [[55,22,94],[62,17,98],[72,14,97],[86,20,90],[94,25,78],[97,37,69]])
strip('plaza', [[53,18,22],[56,17,22],[58,8,19],[59,11,15]]) // jetty

// 溪畔集市. The stalls leave a wide central aisle and a second passage
// behind the art and fruit stalls to get to the pergola.
strip('market', [[50,36,37],[54,35,39],[57,34,42]])
strip('market', [[55,35,62],[59,34,70],[63,34,65],[68,36,60],[78,33,55],[83,30,55],
  [88,27,55],[90,26,57],[91,26,72],[94,29,76],[97,35,67]])
strip('market', [[40,83,86],[45,81,87],[49,83,89],[53,89,93],[57,92,96],
  [64,94,98],[73,92,96],[80,88,92],[85,81,87],[91,75,79]])
strip('market', [[84,81,86],[88,77,83],[91,66,79],[94,62,70]])

// 风铃街. The four doors are on different levels of a narrow hillside
// street. Trace the actual paving around the florist and through the arch.
strip('street', [[20,95,97],[23,95,97],[26,87,94],[28,78,89],[30,71,78],
  [32,69,74],[34,65,68],[35,63,65],[36,61,63],[37,58,62]])
strip('street', [[37,55,62],[40,56,60],[44,57,58],[48,53,56],[53,51,55],
  [59,47,53],[64,37,50],[71,32,45],[77,29,44],[83,28,46],[88,23,55],[91,18,88]])
strip('street', [[62,31,44],[64,34,44],[66,34,41]])
strip('street', [[82,11,13],[85,10,17],[89,10,23],[93,14,30]])
strip('street', [[91,14,91],[93,15,97],[97,14,90]])

export function isWalkable(area, k) {
  return Number.isInteger(k) && !!grids[area]?.[k]
}

export function nearest(area, x, y) {
  const grid = grids[area]
  const u = Math.round(x), v = Math.round(y)
  if (u >= 0 && u < 100 && grid[cell(u, v)]) return cell(u, v)
  let best, distance = Infinity
  for (let k = 0; k < grid.length; k++) {
    if (!grid[k]) continue
    const d = ((col(k) - x) * 16/9) ** 2 + (row(k) - y) ** 2
    if (d < distance) {
      best = k
      distance = d
    }
  }
  return best
}

// A* on the same grid used by keyboard movement. An octile heuristic
// keeps the path on affordable footpaths, even on the long route uphill.
export function routeTo(area, from, to) {
  if (!isWalkable(area, from) || !isWalkable(area, to)) return []
  if (from === to) return [to]
  const grid = grids[area]
  const queue = new Map([[from, 0]])
  const previous = new Uint16Array(grid.length)
  const cost = new Float64Array(grid.length).fill(Infinity)
  const spanX = col(to) - col(from), spanY = row(to) - row(from)
  cost[from] = 0
  while (queue.size) {
    let k, min = Infinity
    for (const [candidate, score] of queue) {
      if (score < min) {
        k = candidate
        min = score
      }
    }
    if (k === to) {
      const route = []
      for (; k !== from; k = previous[k]) route.push(k)
      return route.reverse()
    }
    queue.delete(k)
    for (const step of [1,-1,100,-100,101,-101,99,-99]) {
      const next = k + step
      if (!grid[next]) continue
      const diagonal = Math.abs(step) === 99 || Math.abs(step) === 101
      // No slipping through diagonal gaps between stalls or river banks.
      if (diagonal && (!grid[cell(col(k),row(next))] || !grid[cell(col(next),row(k))])) continue
      const distance = cost[k] + grid[next] * (diagonal ? 14 : 10)
      if (distance >= cost[next]) continue
      cost[next] = distance
      previous[next] = k
      const dx = col(to) - col(next), dy = row(to) - row(next)
      const remaining = 10 * Math.max(Math.abs(dx),Math.abs(dy)) + 4 * Math.min(Math.abs(dx),Math.abs(dy))
      // Equal-length choices on the open plaza should follow the click
      // direction instead of walking horizontally and then turning 45°.
      const offset = Math.abs(dx * spanY - dy * spanX) / 10000
      queue.set(next, distance + remaining + offset)
    }
  }
  return []
}
