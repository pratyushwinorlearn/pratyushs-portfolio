import { useLayoutEffect, useRef } from 'react'
import { RigidBody, TrimeshCollider, useRapier } from '@react-three/rapier'
import * as THREE from 'three'
import { ground, rocks, seededRandom, terrainRenderTiles } from '../utils/lunarTerrain.js'
import LunarEffects from './LunarEffects.jsx'

// Periodic grain and embedded pebbles, with normals from the same relief.
function regolith() {
  const random = seededRandom(493)
  const size = 1024
  const index = (x, y) => (x & (size - 1)) + (y & (size - 1)) * size
  const height = Float32Array.from({ length: size * size }, () => random() - .5)
  for (let n = 0; n < 28500; n++) {
    const cx = Math.floor(random() * size), cy = Math.floor(random() * size)
    const radius = 1 + 12 * random() ** 5
    const depth = (random() - .32) * radius * 1.55
    const r = Math.ceil(radius)
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        height[index(cx + x, cy + y)] += depth * Math.max(0, 1 - Math.max(Math.abs(x + .33*y), Math.abs(y - .24*x), .75*Math.abs(x-y)) / radius)
      }
    }
  }

  const dust = new Uint8ClampedArray(height.length * 4)
  const normals = new Uint8ClampedArray(dust.length)
  for (let i = 0; i < height.length; i++) {
    const x = i % size, y = Math.floor(i / size)
    const dx = height[index(x - 1, y)] - height[index(x + 1, y)]
    const dy = height[index(x, y - 1)] - height[index(x, y + 1)]
    // Bake short shadows along the same azimuth as the terrain light.
    let occlusion = 0
    for (let step = 1; step <= 20; step++) {
      const rise = height[index(x + step, y - (step >> 1))] - height[i]
      occlusion = Math.max(occlusion, rise - .42 * step)
    }
    const shade = Math.max(24, 183 + 29 * height[i] - 66 * dx + 33 * dy - 97 * occlusion)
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
const stone = new THREE.IcosahedronGeometry(1, 0)
const points = stone.attributes.position
for (let i = 0; i < points.count; i++) {
  const scale = 1 + .22 * Math.sin(7 * points.getX(i) + 13 * points.getZ(i))
  points.setXYZ(i, points.getX(i) * scale, points.getY(i) * scale, points.getZ(i) * scale)
}
stone.computeVertexNormals()

function lunarLighting(shader, terrain = false) {
  if (terrain) {
    shader.vertexShader = 'attribute float terrainSun; varying float vTerrainSun;\n' + shader.vertexShader
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vTerrainSun = terrainSun;')
    shader.fragmentShader = 'varying float vTerrainSun;\n' + shader.fragmentShader
  }
  const sunShadow = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap'
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <lights_fragment_begin>',
      'float sunVisibility = '+(terrain?'vTerrainSun':'1.0')+';\n' + THREE.ShaderChunk.lights_fragment_begin
        .replace(sunShadow, 'sunVisibility = min(sunVisibility, ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap')
        .replace('vDirectionalShadowCoord[ i ] ) : 1.0;\n\t\t#endif',
          'vDirectionalShadowCoord[ i ] ) : 1.0);\n\t\t#endif\n directLight.color *= sunVisibility;'))
    .replace('#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      // The Moon has almost no scattered sky light in the shadow of the Sun.
      reflectedLight.indirectDiffuse *= 0.48 * mix(0.10, 1.0, sunVisibility);
      reflectedLight.indirectSpecular *= mix(0.10, 1.0, sunVisibility);
      reflectedLight.directDiffuse *= 1.40;`)
}
const groundLighting = shader => lunarLighting(shader, true)
const rockLighting = shader => lunarLighting(shader)
const terrainTiles = terrainRenderTiles()
const terrainMaterial = new THREE.MeshStandardMaterial({vertexColors:true, color:'#808080', map:dust,
  roughness:1, shadowSide:THREE.FrontSide, normalMap:normals, envMapIntensity:.08, onBeforeCompile:groundLighting})

const shadowFrustum = new THREE.Frustum()
const shadowProjection = new THREE.Matrix4()
const shadowView = new THREE.Matrix4()
const shadowClip = new THREE.Matrix4()
let lastShadowCamera

function cullTerrainShadow(renderer, object, camera, shadowCamera, tile) {
  if (shadowCamera !== lastShadowCamera || !shadowProjection.equals(shadowCamera.projectionMatrix) ||
      !shadowView.equals(shadowCamera.matrixWorldInverse)) {
    lastShadowCamera = shadowCamera
    shadowProjection.copy(shadowCamera.projectionMatrix)
    shadowView.copy(shadowCamera.matrixWorldInverse)
    shadowClip.multiplyMatrices(shadowProjection, shadowView)
    shadowFrustum.setFromProjectionMatrix(shadowClip, shadowCamera.coordinateSystem, shadowCamera.reversedDepth)
  }
  // A wide terrain tile can overlap a small light's frustum by sphere but miss it by box.
  if (!shadowFrustum.intersectsBox(tile.boundingBox)) tile.setDrawRange(0, 0)
}

function restoreTerrainRange(renderer, object, camera, shadowCamera, tile) {
  if (tile.drawRange.count === 0) tile.setDrawRange(0, Infinity)
}

export default function LunarSurface({playerState,audio}) {
  const { rapier } = useRapier()
  const instances = useRef()
  useLayoutEffect(() => {
    rocks.forEach((matrix, i) => instances.current.setMatrixAt(i, matrix))
    instances.current.instanceMatrix.needsUpdate = true
  }, [])

  return <>
    <RigidBody type="fixed" colliders={false}>
      <TrimeshCollider args={[ground.attributes.position.array, ground.index.array, rapier.TriMeshFlags.FIX_INTERNAL_EDGES]} />
      {terrainTiles.map(tile => <mesh key={tile.id} name="Lunar surface tile" geometry={tile} material={terrainMaterial}
        castShadow receiveShadow onBeforeShadow={cullTerrainShadow} onAfterShadow={restoreTerrainRange}/>)}
      <instancedMesh ref={instances} args={[stone, undefined, rocks.length]} castShadow receiveShadow>
        <meshStandardMaterial color="#434343" roughness={1} flatShading envMapIntensity={.08} onBeforeCompile={rockLighting} />
      </instancedMesh>
    </RigidBody>
    <LunarEffects playerState={playerState} audio={audio} groundLighting={groundLighting}/>
  </>
}
