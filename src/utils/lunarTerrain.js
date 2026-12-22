import * as THREE from 'three'
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js'

const { smoothstep, lerp } = THREE.MathUtils
export const SUN_DIRECTION = [100, 50, 50]
export const EARTH_DIRECTION = [48, 124, 700]

export function outsideRoom({ x, z }) {
  return z > -1.5 || x > 4.5 || x < -3 || z < -6.5
}

export function seededRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// A single indexed grid avoids cracks where the sample spacing changes.
const half = 150
const stride = 2 * half + 1
const axis = Float32Array.from({ length: stride }, (_, i) => {
  const n = Math.abs(i - half)
  const distance = n <= 90 ? n / 5 : 18 + 482 * Math.expm1((n - 90) / 11) / Math.expm1(60 / 11)
  return Math.sign(i - half) * distance
})

function cell(x) {
  let lo = 0, hi = stride - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (axis[mid] > x) hi = mid
    else lo = mid
  }
  return lo
}

function foundation(x, z) {
  return smoothstep(Math.hypot(Math.max(0, Math.abs(x - .75) - 4.25),
    Math.max(0, Math.abs(z + 2.25) - 4.85)), 0, 3.5)
}

function buildTerrain() {
  const random = seededRandom(19690720)
  const simplex = new SimplexNoise({ random })
  const noise = (x, z, scale) => simplex.noise(x / scale, z / scale)
  const ground = new THREE.PlaneGeometry(1000, 1000, stride - 1, stride - 1)
  const { position, uv, normal } = ground.attributes
  const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3)
  ground.setAttribute('color', colors)
  const sunVisibility = new THREE.BufferAttribute(new Float32Array(position.count), 1)
  ground.setAttribute('terrainSun', sunVisibility)

  for (let i = 0; i < position.count; i++) {
    const x = axis[i % stride], z = axis[Math.floor(i / stride)]
    const far = smoothstep(Math.hypot(x, z), 14, 85)
    const h = far * (3.8 * noise(x, z, 95) + 1.1 * noise(x, z, 38))
      + .32 * noise(x, z, 15) + .075 * noise(x, z, 3.7) + .016 * noise(x, z, .95)
    position.setXYZ(i, x, h, z)
    uv.setXY(i, x / 5.4 + .035 * noise(x, z, 2.2), -z / 5.4 + .035 * noise(z, x, 2.2))
  }

  function impact(cx, cz, r, depth) {
    const stretch = .88 + random() * .24
    const reach = 1.65 * r
    for (let j = cell(cz - reach); j < stride && axis[j] < cz + reach; j++) {
      for (let k = cell(cx - reach); k < stride && axis[k] < cx + reach; k++) {
        const i = j * stride + k
        const x = axis[k], z = axis[j]
        const d = Math.hypot(x - cx, (z - cz) * stretch) / r
          + .055 * noise(x, z, r * .85) + .019 * noise(x, z, r * .32)
        const bowl = smoothstep(d, .16, .99) - 1
        const rim = smoothstep(d, .65, .98) * (1 - smoothstep(d, .98, 1.42))
        position.setY(i, position.getY(i) + r * depth * (bowl + rim * (.27 + .08 * noise(x, z, r))))
      }
    }
  }

  // Keep a walkable chain of impacts in the vista from the door.
  impact(2.4, 11.2, 4.55, .226)
  impact(6.25, 8.4, 1.48, .16)
  impact(-3.9, 7.1, 2.25, .155)
  impact(-10, 18, 6.8, .18)
  impact(12, 24, 8, .19)
  for (let i = 0; i < 260; i++) {
    const angle = random() * Math.PI * 2
    const distance = 5 + 410 * random() ** 3
    const r = (.55 + distance * .065) * (1 + 1.7 * random() ** 3)
    const x = Math.cos(angle) * distance, z = Math.sin(angle) * distance
    if (Math.hypot(x - 2.4, z - 11.2) > r + 4) impact(x, z, r, .07 + .14 * random())
  }

  for (let i = 0; i < position.count; i++) {
    position.setY(i, -.004 + position.getY(i) * foundation(position.getX(i), position.getZ(i)))
  }
  ground.computeVertexNormals()

  // Preserve terrain shadows outside the moving real-time shadow map.
  const rise = SUN_DIRECTION[1] / SUN_DIRECTION[0]
  const azimuth = SUN_DIRECTION[2] / SUN_DIRECTION[0]
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i)
    const incidence = normal.getX(i) + azimuth * normal.getZ(i) + rise * normal.getY(i)
    let shade = 0
    for (let step = 1; step <= 28 && i % stride + step < stride; step++) {
      const dx = axis[i % stride + step] - x
      const rayZ = z + azimuth * dx
      if (rayZ > axis[stride-1]) break
      const row = cell(rayZ)
      const next = row * stride + i % stride + step
      const y = lerp(position.getY(next), position.getY(next + stride),
        Math.min(1, (rayZ - axis[row]) / (axis[row + 1] - axis[row])))
      shade = Math.max(shade, (y - position.getY(i)) / dx - rise)
    }
    sunVisibility.setX(i, 1 - smoothstep(shade, .015, .065))
    const dust = 1 + .17 * noise(x, z, 6) + .12 * noise(x, z, 1.4) + .095 * noise(x, z, .47)
    const light = .074 + .8216 * Math.max(0, incidence)
    const value = dust * light
    colors.setXYZ(i, value, value, value)
  }

  const rocks = []
  for (let n = 0; n < 2600; n++) {
    const i = Math.floor(random() * position.count)
    const x = position.getX(i), z = position.getZ(i)
    if (foundation(x, z) < .25 || Math.abs(x - 1.7) < 1.1 || Math.hypot(x, z) > 65) continue
    const size = .022 + .22 * random() ** 5
    const rock = new THREE.Object3D()
    rock.position.fromBufferAttribute(position, i)
    rock.scale.set(size, size * (.4 + .5 * random()), size * (.6 + .6 * random()))
    rock.rotation.set(random() * .6, random() * 6.28, random() * .5)
    rock.updateMatrix()
    rocks.push(rock.matrix)
    const spacing = Math.max(axis[i % stride + 1] - x, axis[Math.floor(i / stride) + 1] - z)
    const contact = colors.getX(i) * (1 - .85 * smoothstep(size / spacing, .2, .95))
    colors.setXYZ(i, contact, contact, contact)
  }
  return { ground, rocks }
}

export const { ground, rocks } = buildTerrain()

export function terrainRenderTiles() {
  const cuts = [0, .2, .4, .5, .6, .8, 1].map(fraction => Math.round(fraction * (stride - 1)))
  const tiles = []
  const { position } = ground.attributes
  const point = new THREE.Vector3()
  const source = ground.index.array

  // Keep the collision grid intact and let each camera cull the same triangles in smaller regions.
  for (let row = 0; row < cuts.length - 1; row++) for (let col = 0; col < cuts.length - 1; col++) {
    const x0 = cuts[col], x1 = cuts[col + 1], z0 = cuts[row], z1 = cuts[row + 1]
    const rowLength = (x1 - x0) * 6
    const indices = new Uint32Array((z1 - z0) * rowLength)
    const bounds = new THREE.Box3()
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) bounds.expandByPoint(point.fromBufferAttribute(position, z * stride + x))
      if (z < z1) {
        const start = (z * (stride - 1) + x0) * 6
        indices.set(source.subarray(start, start + rowLength), (z - z0) * rowLength)
      }
    }
    const tile = new THREE.BufferGeometry()
    for (const [name, attribute] of Object.entries(ground.attributes)) tile.setAttribute(name, attribute)
    tile.setIndex(new THREE.BufferAttribute(indices, 1))
    tile.boundingBox = bounds
    tile.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere())
    tiles.push(tile)
  }
  return tiles
}

// Match PlaneGeometry's diagonal exactly, including on the coarser outer cells.
function terrainSample(x, z, attribute, component) {
  if (Math.abs(x) > 500 || Math.abs(z) > 500) return -Infinity
  const col = cell(x), row = cell(z)
  const u = (x - axis[col]) / (axis[col + 1] - axis[col])
  const v = (z - axis[row]) / (axis[row + 1] - axis[row])
  const i = row * stride + col
  const p = attribute.array, size = attribute.itemSize
  const n = i * size + component, rowSize = stride * size
  const b = p[n + rowSize], d = p[n + size]
  return u + v <= 1
    ? p[n] * (1 - u - v) + b * v + d * u
    : p[n + rowSize + size] * (u + v - 1) + b * (1 - u) + d * (1 - v)
}

export function groundHeight(x, z) {
  return terrainSample(x,z,ground.attributes.position,1)
}

export function groundShade(x,z) {
  return terrainSample(x,z,ground.attributes.color,0)
}

export function groundSun(x,z) {
  return terrainSample(x,z,ground.attributes.terrainSun,0)
}
