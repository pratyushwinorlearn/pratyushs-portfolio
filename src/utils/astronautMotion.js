import { AnimationMixer, MathUtils, Quaternion, Vector3 } from 'three'
import { groundHeight, outsideRoom } from './lunarTerrain.js'

const { damp, clamp, smoothstep } = MathUtils
const up = new Vector3(0, 1, 0)
const forward = new Vector3(0, 0, 1)
const a = new Vector3(), b = new Vector3(), direction = new Vector3(), knee = new Vector3()
const q = new Quaternion(), parent = new Quaternion()

// Rotate in world space, then convert back through the actual rig parent.
function aim(bone, end, target) {
  bone.getWorldPosition(a)
  end.getWorldPosition(b).sub(a).normalize()
  q.setFromUnitVectors(b, a.subVectors(target, a).normalize())
  bone.getWorldQuaternion(parent)
  q.multiply(parent)
  bone.quaternion.copy(bone.parent.getWorldQuaternion(parent).invert().multiply(q))
}

function solve(leg, facing, amount) {
  const { hip, shin, foot, target, upper, lower } = leg
  hip.getWorldPosition(a)
  direction.subVectors(target, a)
  const length = clamp(direction.length(), .2, upper + lower - .001)
  direction.normalize()
  const along = (upper ** 2 - lower ** 2 + length ** 2) / (2 * length)
  knee.copy(facing).addScaledVector(direction, -direction.dot(facing)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0, upper ** 2 - along ** 2))).add(a).addScaledVector(direction, along)
  leg.hipPose.copy(hip.quaternion)
  leg.shinPose.copy(shin.quaternion)
  aim(hip, shin, knee)
  aim(shin, foot, target)
  shin.getWorldQuaternion(parent).invert().multiply(leg.orientation)
  foot.quaternion.slerp(parent, amount)
  hip.quaternion.slerp(leg.hipPose, 1 - amount)
  shin.quaternion.slerp(leg.shinPose, 1 - amount)
}

export function createMotion(model, clips) {
  const mixer = new AnimationMixer(model)
  const actions = clips.map(original => {
    let clip = original
    if (clip.name === 'Idle') {
      // The idle clip bobs the head every 2.5 seconds. Keep a neutral neck while the suit breathes.
      clip = original.clone()
      for (const track of clip.tracks) {
        if (track.name !== 'spine006.quaternion') continue
        for (let i = 4; i < track.values.length; i += 4)
          track.values.set(track.values.subarray(0, 4), i)
      }
    }
    return mixer.clipAction(clip).play().setEffectiveWeight(clip.name === 'Idle' ? 1 : 0)
  })
  const head = model.getObjectByName('spine006')
  const legs = ['L','R'].map((side, i) => {
    const hip = model.getObjectByName('thigh' + side)
    const shin = model.getObjectByName('shin' + side)
    const foot = model.getObjectByName('foot' + side)
    return { hip, shin, foot, sign: i ? -1 : 1, target: new Vector3(), lock: new Vector3(),
      upper: hip.getWorldPosition(a).distanceTo(shin.getWorldPosition(b)),
      lower: shin.getWorldPosition(a).distanceTo(foot.getWorldPosition(b)),
      bind: foot.getWorldQuaternion(new Quaternion()), orientation: new Quaternion(),
      hipPose: new Quaternion(), shinPose: new Quaternion(), planted: false }
  })
  const last = new Vector3(), velocity = new Vector3(), facing = new Vector3(), origin = new Vector3()
  const yawQ = new Quaternion(), normal = new Vector3()
  let phase = 0, yaw = 0, stride = 0, air = 0, seated = 0, land = 0, lower = 0
  let started = false, wasAir = false, time = 0, headPitch = 0

  function update(dt, state, motion, camera) {
    const pos = state.position
    const sitting = state.isSitting
    const sofa = sitting && state.sitType === 'sofa'
    const outside = outsideRoom(pos)
    const floor = outside ? groundHeight(pos.x, pos.z) : .055
    const reset = !started || last.distanceToSquared(pos) > 6
    const jumping = !sitting && !motion.grounded && pos.y - floor > .96
    if (wasAir && !jumping) land = .085
    wasAir = jumping
    land = damp(land, 0, 9, dt)
    air = damp(air, +jumping, 20, dt)
    seated = damp(seated, +sitting, 7, dt)
    camera.getWorldDirection(facing)
    const angle = sitting ? (sofa ? 0 : Math.PI / 2) : Math.atan2(facing.x, facing.z)
    const turn = Math.atan2(Math.sin(angle - yaw), Math.cos(angle - yaw))
    yaw = reset ? angle : yaw + turn * (1 - Math.exp(-dt * (sitting ? 7 : 13)))
    yawQ.setFromAxisAngle(up, yaw)
    facing.copy(forward).applyQuaternion(yawQ)
    direction.subVectors(pos, last).setY(0)
    if (reset || sitting || seated > .15) direction.setScalar(0)
    const distance = Math.min(direction.length(), 2 * dt)
    velocity.lerp(direction.multiplyScalar(1 / dt).clampLength(0, 2), 1 - Math.exp(-16 * dt))
    last.copy(pos)
    if (reset) origin.copy(pos)
    // The chair teleports the capsule. Ease the visible suit independently.
    origin.lerp(pos, sitting || seated > .02 ? 1 - Math.exp(-8 * dt) : 1)
    model.position.subVectors(origin, pos)
    model.position.y -= .9
    model.position.y += seated * (.055 - (sofa ? .5 : .1))
    model.quaternion.copy(yawQ)
    const speed = velocity.length()
    const cycle = motion.low ? .82 : 1.22
    const turning = Math.min(Math.abs(turn), 1)
    const moving = smoothstep(speed + turning, .04, motion.low ? .65 : 1.2)
    stride = damp(stride, moving, 16, dt)
    if (!jumping && !sitting) phase = (phase + (distance + turning * dt * .95) / cycle) % 1
    time += dt
    const strike = motion.attack > 0 && !jumping && !sitting
    const pose = sitting ? (sofa ? 'Sofa' : 'Desk') : jumping ? 'Air' : strike ? 'Strike' : null
    const blend = 1 - Math.exp(-dt * (sitting || seated > .1 ? 7 : 17))
    for (const action of actions) {
      const clip = action.getClip()
      const walk = clip.name === (motion.low ? 'LowWalk' : 'Walk')
      const idle = clip.name === (motion.low ? 'Crouch' : 'Idle')
      const weight = pose ? +(clip.name === pose) : walk ? stride : idle ? 1 - stride : 0
      action.setEffectiveWeight(MathUtils.lerp(action.weight, weight, blend))
      action.enabled = action.weight > .0001
      if (walk) action.time = phase * clip.duration
      else if (clip.name === 'Strike') action.time = Math.min(motion.attack, clip.duration)
      else action.time = time % clip.duration
    }
    // Remove last frame's look offset even when the mixer skips an unchanged idle key.
    head.rotateX(-headPitch)
    mixer.update(0)
    headPitch = clamp(camera.rotation.x, -.65, .65) * .38
    head.rotateX(headPitch)
    started = true
    const ik = (1 - air) * (1 - seated)
    if (ik < .005 || !Number.isFinite(floor)) return

    let sink = 0
    for (const leg of legs) {
      const t = (phase + (leg.sign < 0 ? .5 : 0)) % 1
      const swing = smoothstep(t, .5, 1)
      const lift = Math.sin(Math.PI * swing) * stride
      const travel = (.25 - t + swing) * cycle * stride
      const target = leg.target.set(leg.sign * .15, 0, .025).applyQuaternion(yawQ).add(pos)
      if (speed > .04) target.addScaledVector(direction.copy(velocity).normalize(), travel)
      if (t < .5 && stride > .25 && ik > .9 && !reset) {
        if (!leg.planted || Math.hypot(target.x - leg.lock.x, target.z - leg.lock.z) > .15) leg.lock.copy(target)
        target.copy(leg.lock)
        leg.planted = true
      } else leg.planted = false
      const { x, z } = target
      let height = floor
      normal.copy(up)
      if (outside && Math.max(Math.abs(x), Math.abs(z)) < 499.8) {
        height = groundHeight(x, z)
        normal.set(groundHeight(x - .1, z) - groundHeight(x + .1, z), .2,
          groundHeight(x, z - .1) - groundHeight(x, z + .1)).normalize()
      }
      target.y = height + .117 + .105 * lift
      leg.orientation.setFromUnitVectors(up, normal).multiply(yawQ).multiply(leg.bind)
      leg.hip.getWorldPosition(a)
      sink = Math.max(sink, a.y - target.y - Math.sqrt(Math.max(.1,
        (leg.upper + leg.lower - .004) ** 2 - (a.x - x) ** 2 - (a.z - z) ** 2)))
    }
    lower = damp(lower, Math.min(sink, .225), 26, dt)
    model.position.y -= (lower + land) * ik
    for (const leg of legs) solve(leg, facing, ik)
  }
  return { update, mixer }
}
