import assert from 'node:assert/strict'
import test from 'node:test'
import { Triangle, Vector3 } from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { ground, groundHeight, rocks, terrainRenderTiles } from '../src/utils/lunarTerrain.js'

test('the foundation stays flat and the door route crosses a bowl between two rims', () => {
  for (const [x, z] of [[.6, -4.2], [-3, -6.5], [4.5, -1.5], [1.68, -2.52], [1.7, 2.4]]) {
    assert.ok(Math.abs(groundHeight(x, z) + .004) < 1e-6)
  }
  assert.ok(groundHeight(1.7, 6.5) > .2 && groundHeight(1.7, 16) > .1)
  assert.ok(groundHeight(1.7, 11) < -.9)
  for (const rock of rocks) {
    const [x, y, z] = rock.elements.slice(12)
    assert.ok(Math.abs(x - 1.7) > 1 && Math.abs(y - groundHeight(x, z)) < 1e-5)
  }
})

test('the crater has both sunlit ground and occluded rim shadows', () => {
  const {position, terrainSun} = ground.attributes
  assert.equal(terrainSun.count, position.count)
  let lit = 0, shaded = 0
  for (let i = 0; i < position.count; i++) {
    const sun = terrainSun.getX(i)
    assert.ok(sun >= 0 && sun <= 1)
    if (Math.hypot(position.getX(i)-2.4,position.getZ(i)-11.2)>4.55) continue
    if (sun > .99) lit++
    if (sun < .05) shaded++
  }
  assert.ok(lit > 100 && shaded > 20)
})

test('every triangle faces up and stays under the controller slope limit', () => {
  const triangle = new Triangle()
  const normal = new Vector3()
  const indices = ground.index.array
  for (let i = 0; i < indices.length; i += 3) {
    triangle.setFromAttributeAndIndices(ground.attributes.position, indices[i], indices[i + 1], indices[i + 2])
    assert.ok(triangle.getNormal(normal).y > Math.SQRT1_2)
  }
})

test('render tiles share the collision grid vertices and preserve every triangle', () => {
  const triangles = new Set()
  const original = ground.index.array
  for (let i = 0; i < original.length; i += 3) triangles.add(`${original[i]},${original[i + 1]},${original[i + 2]}`)
  for (const tile of terrainRenderTiles()) {
    assert.equal(tile.attributes.position, ground.attributes.position)
    assert.equal(tile.attributes.normal, ground.attributes.normal)
    const indices = tile.index.array
    for (let i = 0; i < indices.length; i += 3) assert.ok(triangles.delete(`${indices[i]},${indices[i + 1]},${indices[i + 2]}`))
  }
  assert.equal(triangles.size, 0)
})

test('terrain samples match Rapier on both triangles and the widening outer grid', async () => {
  await RAPIER.init()
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  try {
    world.createCollider(RAPIER.ColliderDesc.trimesh(ground.attributes.position.array,
      ground.index.array, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES))
    world.step()
    for (const [x, z] of [[1.71, 8.03], [1.74, 8.17], [-19.5, 48.7], [341, -304], [-499, 499]]) {
      const ray = new RAPIER.Ray({ x, y: 30, z }, { x: 0, y: -1, z: 0 })
      const hit = world.castRay(ray, 60, true)
      assert.ok(Math.abs(30 - hit.timeOfImpact - groundHeight(x, z)) < .0001)
    }
  } finally {
    world.free()
  }
})
