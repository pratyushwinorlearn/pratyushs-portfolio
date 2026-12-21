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
  const contacts=[]
  const contactFrame=()=>motion.update(1/60,state,input,camera,event=>contacts.push(event))
  camera.rotation.y=Math.PI
  for(let i=0;i<150;i++) {
    body.position.z+=1.6/60
    body.position.y=groundHeight(body.position.x,body.position.z)+.98
    contactFrame()
  }
  assert.ok(contacts.length>=3 && contacts.length<=12)
  assert.ok(contacts.some(event=>event.side===1) && contacts.some(event=>event.side===-1))
  assert.ok(contacts.every(event=>event.outside && Number.isFinite(event.heading)))
  for(let i=0;i<90;i++) contactFrame()
  const settled=contacts.length
  for(let i=0;i<120;i++) contactFrame()
  assert.equal(contacts.length,settled)
  // Keep the neck stable over more than two full idle cycles with a fixed camera.
  const head = scene.getObjectByName('spine006')
  camera.rotation.x = -.65
  for (let i = 0; i < 90; i++) frame()
  const neckPose = head.quaternion.clone()
  for (let i = 0; i < 660; i++) {
    frame()
    assert.ok(head.quaternion.angleTo(neckPose) < .004)
  }
  const shoulder = scene.getObjectByName('upper_armR')
  const hand = scene.getObjectByName('handR')
  const original = hand.getWorldPosition(new Vector3())
  const session = {settings:{pose:'Wave',facing:'Camera',phase:.5,animate:false},camera,posePhase:.5}
  motion.photoPose(session,state,1/60)
  assert.ok(hand.getWorldPosition(new Vector3()).y > shoulder.getWorldPosition(new Vector3()).y)
  const wave = hand.getWorldPosition(new Vector3())
  session.settings.animate = true
  motion.photoPose(session,state,.1)
  assert.ok(hand.getWorldPosition(new Vector3()).distanceTo(wave) > .01)
  session.settings.pose = 'Kneel'
  session.settings.animate = false
  motion.photoPose(session,state,1/60)
  const knee = scene.getObjectByName('shinR').getWorldPosition(new Vector3())
  assert.ok(Math.abs(knee.y - groundHeight(knee.x,knee.z) - .11) < .02)
  session.settings.pose = 'Current'
  motion.photoPose(session,state,1/60)
  assert.ok(hand.getWorldPosition(new Vector3()).distanceTo(original) < .00001)
  motion.restorePhoto()
  frame()
  assert.ok(head.quaternion.angleTo(neckPose) < .004)
  state.mode = 'fpp'
  camera.rotation.set(-1.4, -Math.PI / 3, 0, 'YXZ')
  frame()
  const heading = camera.getWorldDirection(new Vector3()).setY(0).normalize()
  assert.ok(new Vector3(0,0,1).applyQuaternion(scene.quaternion).distanceTo(heading) < .001)
  state.mode = 'tpp'
  input.grounded = false
  body.position.y += 1
  for (let i = 0; i < 30; i++) frame()
  assert.ok(motion.mixer.existingAction(animations.find(c => c.name === 'Air')).weight > .95)
  input.grounded = true
  body.position.y = groundHeight(body.position.x,body.position.z)+.98
  for (let i = 0; i < 40; i++) contactFrame()
  assert.equal(contacts.filter(event=>event.landing).length,2)
  state.isSitting = true
  for (let i = 0; i < 70; i++) frame()
  assert.ok(motion.mixer.existingAction(animations.find(c => c.name === 'Desk')).weight > .95)
  assert.equal(scene.position.x, 0)
})
