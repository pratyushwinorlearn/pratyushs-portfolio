import assert from 'node:assert/strict'
import test from 'node:test'
import { groundHeight } from '../src/utils/lunarTerrain.js'
import { PRAGYAN_SPEED, pragyanRoute, routeLength } from '../src/utils/pragyanRoute.js'

test('Pragyan follows the surface along a continuous loop at 1 cm/s', () => {
  assert.equal(PRAGYAN_SPEED, .01)
  assert.ok(pragyanRoute.getPointAt(0).distanceTo(pragyanRoute.getPointAt(1)) < 1e-6)
  const step = 5 * PRAGYAN_SPEED / routeLength
  for (let u = 0; u < 1 - step; u += step) {
    const start = pragyanRoute.getPointAt(u)
    const end = pragyanRoute.getPointAt(u + step)
    assert.equal(start.y, groundHeight(start.x, start.z))
    assert.ok(Math.abs(start.distanceTo(end) - .05) < .009)
    assert.ok(Math.abs(end.y - start.y) < .026)
  }
})
