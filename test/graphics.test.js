import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveGraphics, savedGraphics } from '../src/utils/graphics.js'

test('graphics auto selects a device-appropriate preset and low disables real-time shadows', () => {
  assert.equal(resolveGraphics('auto', false).shadowSize, 2048)
  assert.equal(resolveGraphics('auto', true).shadowSize, 1024)
  const low = resolveGraphics('low', false)
  assert.equal(low.shadowSize, 0)
  assert.ok(low.dpr[1] < resolveGraphics('high', false).dpr[0])
  assert.deepEqual(resolveGraphics('__proto__', true), resolveGraphics('balanced', true))
  assert.equal(savedGraphics(), 'auto')
})
