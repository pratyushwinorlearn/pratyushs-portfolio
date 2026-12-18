import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group, PerspectiveCamera, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createMotion } from '../src/utils/astronautMotion.js'
import { groundHeight } from '../src/utils/lunarTerrain.js'

test('flight rig follows the capsule and plants both boots across a slope', async () => {
  const data = readFileSync(new URL('../public/astronaut.glb', import.meta.url))
  const start = data.readUInt32LE(12) + 20
  const json = JSON.parse(data.toString('utf8', 20, start))
  assert.equal(json.images.length, 3)
  // Exercise the exported skeleton and animation data without a browser image decoder.
  for (const node of json.nodes) {
    delete node.mesh
    delete node.skin
  }
  data.write(JSON.stringify(json).padEnd(start - 20), 20)
  const { scene, animations } = await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), '')
  const body = new Group()
  const camera = new PerspectiveCamera()
  const motion = createMotion(scene, animations)
  body.add(scene)
  const state = { position: body.position, isSitting: false }
  const input = { grounded: true, low: false, attack: 0 }
  const frame = () => motion.update(1 / 60, state, input, camera)
  body.position.set(1.7, groundHeight(1.7, 9) + .98, 9)
  camera.rotation.y = Math.PI / 2
  for (let i = 0; i < 90; i++) frame()
  for (const side of ['L', 'R']) {
    const foot = scene.getObjectByName('foot' + side).getWorldPosition(new Vector3())
    assert.ok(Math.abs(foot.y - groundHeight(foot.x, foot.z) - .117) < .02)
  }
  for (const clip of animations) {
    assert.ok(clip.validate())
    for (const track of clip.tracks) assert.ok(scene.getObjectByName(track.name.split('.')[0]))
  }
  // Keep the neck stable over more than two full idle cycles with a fixed camera.
  const head = scene.getObjectByName('spine006')
  camera.rotation.x = -.65
  for (let i = 0; i < 90; i++) frame()
  const neckPose = head.quaternion.clone()
  for (let i = 0; i < 660; i++) {
    frame()
    assert.ok(head.quaternion.angleTo(neckPose) < .004)
  }
  input.grounded = false
  body.position.y += 1
  for (let i = 0; i < 30; i++) frame()
  assert.ok(motion.mixer.existingAction(animations.find(c => c.name === 'Air')).weight > .95)
  state.isSitting = true
  for (let i = 0; i < 70; i++) frame()
  assert.ok(motion.mixer.existingAction(animations.find(c => c.name === 'Desk')).weight > .95)
  assert.equal(scene.position.x, 0)
})
