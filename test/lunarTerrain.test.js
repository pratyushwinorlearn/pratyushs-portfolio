import assert from 'node:assert/strict'
import test from 'node:test'
import { Triangle, Vector3 } from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { ground, groundHeight, rocks } from '../src/utils/lunarTerrain.js'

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

test('every triangle faces up and stays under the controller slope limit', () => {
  const triangle = new Triangle()
  const normal = new Vector3()
  const indices = ground.index.array
  for (let i = 0; i < indices.length; i += 3) {
    triangle.setFromAttributeAndIndices(ground.attributes.position, indices[i], indices[i + 1], indices[i + 2])
    assert.ok(triangle.getNormal(normal).y > Math.SQRT1_2)
  }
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
