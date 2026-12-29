import * as T from 'three'
import { bridge, bench, lamp, fence, boat } from './props/carpentry.js'
import { arch, sign, vacancy } from './props/windchimes.js'
import { stall } from './props/stalls.js'

const builders = { bridge, arch, sign, vacancy, bench, lamp, fence, boat }
const models = new Map()
const ordinary = new T.MeshLambertMaterial({ vertexColors:true, flatShading:true })
const luminous = new T.MeshLambertMaterial({ vertexColors:true, flatShading:true })
ordinary.name = 'props-timber'
luminous.name = 'props-lanterns'
luminous.userData.lit = true

// Bake rigid parts into local space once. One draw for the unlit structure
// and, where present, a second for the glass that responds to nightfall.
function batch(id, assembly) {
  const batches = new Map()
  const p = new T.Vector3(), normalMatrix = new T.Matrix3()
  assembly.updateMatrixWorld(true)
  assembly.traverse(object => {
    if (!object.isMesh) return
    const { geometry, material, matrixWorld } = object
    const finish = material.userData.lit ? luminous : ordinary
    if (!batches.has(finish)) batches.set(finish,{ position:[], normal:[], color:[], uv:[], index:[] })
    const output = batches.get(finish)
    const { position, normal, uv } = geometry.attributes
    const offset = output.position.length / 3
    normalMatrix.getNormalMatrix(matrixWorld)
    for (let i=0; i<position.count; i++) {
      p.fromBufferAttribute(position,i).applyMatrix4(matrixWorld)
      output.position.push(p.x,p.y,p.z)
      p.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix)
      output.normal.push(p.x,p.y,p.z)
      output.color.push(material.color.r,material.color.g,material.color.b)
      output.uv.push(uv.getX(i),uv.getY(i))
    }
    if (geometry.index) {
      for (const i of geometry.index.array) output.index.push(offset+i)
    } else {
      for (let i=0; i<position.count; i++) output.index.push(offset+i)
    }
  })
  const model = new T.Group()
  model.name = id
  for (const [material,data] of batches) {
    const geometry = new T.BufferGeometry()
    for (const attr of ['position','normal','color','uv']) {
      geometry.setAttribute(attr,new T.Float32BufferAttribute(data[attr],attr==='uv'?2:3))
    }
    geometry.setIndex(data.index)
    const mesh = new T.Mesh(geometry, material)
    mesh.name = id + (material.userData.lit ? '-light' : '-body')
    mesh.castShadow = mesh.receiveShadow = true
    model.add(mesh)
  }
  return model
}

export function createProp(id) {
  if (!models.has(id)) {
    const assembly = new T.Group()
    if (/^stall[0-4]$/.test(id)) stall(assembly,Number(id.at(-1)))
    else if (Object.hasOwn(builders,id)) builders[id](assembly)
    else throw new RangeError('Unknown town prop: ' + id)
    models.set(id,batch(id,assembly))
  }
  return models.get(id).clone()
}
