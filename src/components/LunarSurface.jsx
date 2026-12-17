import { useLayoutEffect, useRef } from 'react'
import { RigidBody, TrimeshCollider, useRapier } from '@react-three/rapier'
import * as THREE from 'three'
import { ground, rocks, seededRandom } from '../utils/lunarTerrain.js'

// Periodic grain and embedded pebbles, with normals from the same relief.
function regolith() {
  const random = seededRandom(493)
  const size = 1024
  const index = (x, y) => (x & (size - 1)) + (y & (size - 1)) * size
  const height = Float32Array.from({ length: size * size }, () => random() - .5)
  for (let n = 0; n < 16000; n++) {
    const cx = Math.floor(random() * size), cy = Math.floor(random() * size)
    const radius = 1 + 7 * random() ** 6
    const depth = (random() - .46) * radius
    const r = Math.ceil(radius)
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        height[index(cx + x, cy + y)] += depth * Math.max(0, 1 - (x * x + y * y) / (radius * radius)) ** 2
      }
    }
  }

  const dust = new Uint8ClampedArray(height.length * 4)
  const normals = new Uint8ClampedArray(dust.length)
  for (let i = 0; i < height.length; i++) {
    const x = i % size, y = Math.floor(i / size)
    const dx = height[index(x - 1, y)] - height[index(x + 1, y)]
    const dy = height[index(x, y - 1)] - height[index(x, y + 1)]
    const shade = Math.max(165, 209 + 24 * height[i] + 30 * dx + 12 * dy)
    const j = 4 * i
    dust[j] = dust[j + 1] = dust[j + 2] = shade
    normals[j] = 128 + dx * 53
    normals[j + 1] = 128 + dy * 53
    dust[j + 3] = normals[j + 2] = normals[j + 3] = 255
  }
  return [dust, normals].map(data => {
    const texture = new THREE.DataTexture(new Uint8Array(data.buffer), size, size)
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.generateMipmaps = true
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.anisotropy = 4
    texture.needsUpdate = true
    return texture
  })
}

const [dust, normals] = regolith()
const stone = new THREE.DodecahedronGeometry(1, 0)
const points = stone.attributes.position
for (let i = 0; i < points.count; i++) {
  const scale = 1 + .22 * Math.sin(7 * points.getX(i) + 13 * points.getZ(i))
  points.setXYZ(i, points.getX(i) * scale, points.getY(i) * scale, points.getZ(i) * scale)
}
stone.computeVertexNormals()

export default function LunarSurface() {
  const { rapier } = useRapier()
  const instances = useRef()
  useLayoutEffect(() => {
    rocks.forEach((matrix, i) => instances.current.setMatrixAt(i, matrix))
    instances.current.instanceMatrix.needsUpdate = true
  }, [])

  return (
    <RigidBody type="fixed" colliders={false}>
      <TrimeshCollider args={[ground.attributes.position.array, ground.index.array, rapier.TriMeshFlags.FIX_INTERNAL_EDGES]} />
      <mesh geometry={ground}>
        <meshStandardMaterial vertexColors color="#8e8e8e" map={dust} roughnessMap={dust}
          normalMap={normals} envMapIntensity={.08} />
      </mesh>
      <instancedMesh ref={instances} args={[stone, undefined, rocks.length]}>
        <meshStandardMaterial color="#474747" roughness={1} flatShading envMapIntensity={.08} />
      </instancedMesh>
    </RigidBody>
  )
}
