import { AnimationMixer, MathUtils, Quaternion, Vector3 } from 'three'
import { EARTH_DIRECTION, groundHeight, outsideRoom } from './lunarTerrain.js'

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
    return { hip, shin, foot, heel: model.getObjectByName('heel02'+side), toe: model.getObjectByName('toe'+side),
      sign: i ? -1 : 1, target: new Vector3(), lock: new Vector3(),
      upper: hip.getWorldPosition(a).distanceTo(shin.getWorldPosition(b)),
      lower: shin.getWorldPosition(a).distanceTo(foot.getWorldPosition(b)),
      bind: foot.getWorldQuaternion(new Quaternion()), orientation: new Quaternion(),
      hipPose: new Quaternion(), shinPose: new Quaternion(), planted: false, contact: null }
  })
  const last = new Vector3(), velocity = new Vector3(), facing = new Vector3(), origin = new Vector3()
  const yawQ = new Quaternion(), normal = new Vector3()
  let phase = 0, yaw = 0, stride = 0, air = 0, seated = 0, land = 0, lower = 0
  let started = false, wasAir = false, time = 0, headPitch = 0
  let landingContact = false

  const bones = [model]
  model.traverse(node => { if (node.isBone) bones.push(node) })
  const snapshot = () => bones.map(bone => [bone.position.clone(), bone.quaternion.clone(), bone.scale.clone()])
  function restore(values) {
    bones.forEach((bone, i) => {
      bone.position.copy(values[i][0])
      bone.quaternion.copy(values[i][1])
      bone.scale.copy(values[i][2])
    })
  }
  const bindPose = snapshot()
  const photoClips = new Map(clips.filter(clip => ['Idle','Walk'].includes(clip.name)).map(clip => [clip.name, {
    duration: clip.duration,
    tracks: clip.tracks.map(track => {
      const [name, property] = track.name.split('.')
      return { value: model.getObjectByName(name)[property], sample: track.createInterpolant() }
    })
  }]))
  const arm = ['upper_armR','forearmR','handR'].map(name => model.getObjectByName(name))
  const fingers = ['index','middle','ring','pinky'].map(name => [1,2,3].map(i => model.getObjectByName(`f_${name}0${i}R`)))
  const worldRotation = new Quaternion()
  const point = new Vector3(), offset = new Vector3()
  let photoSession, savedPose

  function restorePhoto() {
    if (!savedPose) return
    restore(savedPose)
    savedPose = photoSession = null
  }

  function direct(bone, end, x, y, z, amount = 1) {
    const original = bone.quaternion.clone()
    bone.getWorldPosition(point).add(offset.set(x, y, z).applyQuaternion(worldRotation))
    aim(bone, end, point)
    bone.quaternion.slerp(original, 1 - amount)
  }

  function photoPose(session, state, dt) {
    if (photoSession !== session) {
      restorePhoto()
      savedPose = snapshot()
      photoSession = session
    }
    const { pose, facing: face, phase: frame, animate } = session.settings
    if (pose === 'Current' || state.isSitting || !pose) {
      restore(savedPose)
      return
    }
    session.posePhase = animate ? (session.posePhase + Math.min(dt, .1) / (pose === 'Walking' ? 1.2 : 2.8)) % 1 : frame
    const progress = session.posePhase
    restore(bindPose)
    const clip = photoClips.get(pose === 'Walking' ? 'Walk' : 'Idle')
    for (const {value, sample} of clip.tracks) value.fromArray(sample.evaluate(pose === 'Walking' ? clip.duration * progress : 0))

    model.position.copy(savedPose[0][0])
    model.quaternion.copy(savedPose[0][1])
    if (face === 'Earth') model.quaternion.setFromAxisAngle(up, Math.atan2(EARTH_DIRECTION[0], EARTH_DIRECTION[2]))
    else if (face === 'Camera' && session.camera) {
      model.getWorldPosition(point)
      offset.subVectors(session.camera.position, point)
      if (offset.x ** 2 + offset.z ** 2 > .0001) model.quaternion.setFromAxisAngle(up, Math.atan2(offset.x, offset.z))
    }
    model.getWorldQuaternion(worldRotation)
    const [shoulder, elbow, hand] = arm
    const amount = Math.sin(Math.PI * progress)
    if (pose === 'Wave') {
      direct(shoulder, elbow, -.91, -.23, .22, amount)
      direct(elbow, hand, .24 * Math.sin(2 * Math.PI * progress), .96, .26, amount)
    } else if (pose === 'Salute') {
      direct(shoulder, elbow, -.84, .18, .45, amount)
      direct(elbow, hand, .8, .42, .3, amount)
      direct(hand, fingers[1][0], 1, .08, .2, amount)
    } else if (pose === 'Point') {
      direct(shoulder, elbow, -.45, .55, .82, amount)
      direct(elbow, hand, -.43, .58, .82, amount)
      for (const finger of fingers[0]) finger.rotateX(-.22 * amount)
      for (const digit of fingers.slice(1)) for (const finger of digit) finger.rotateX(.75 * amount)
    } else if (pose === 'Earth gaze') {
      head.rotateX(.24)
    }

    const height = ({x,z}) => outsideRoom({x,z}) ? groundHeight(x,z) : .055
    if (pose === 'Kneel') {
      const [front, rear] = legs
      direct(rear.hip, rear.shin, 0, -1, .15)
      direct(rear.shin, rear.foot, 0, .05, -1)
      direct(front.hip, front.shin, .1, -.23, .95)
      direct(front.shin, front.foot, 0, -1, 0)
      rear.shin.getWorldPosition(point)
      model.position.y += height(point) + .11 - point.y
      front.foot.getWorldPosition(front.target)
      front.target.y = height(front.target) + .117
      front.orientation.copy(worldRotation).multiply(front.bind)
      facing.copy(forward).applyQuaternion(worldRotation)
      solve(front, facing, 1)
      direct(arm[0], arm[1], -.2, -.9, .4)
      direct(arm[1], arm[2], .2, -.4, .9)
    } else {
      // Keep the lowest boot on the terrain when scrubbing the walking clip.
      let rise = -Infinity
      for (const leg of legs) {
        leg.foot.getWorldPosition(point)
        rise = Math.max(rise, height(point) + .117 - point.y)
      }
      model.position.y += rise
      if (pose !== 'Walking') {
        facing.copy(forward).applyQuaternion(worldRotation)
        let sink = 0
        for (const leg of legs) {
          leg.foot.getWorldPosition(leg.target)
          const {x,z} = leg.target
          leg.target.y = height(leg.target) + .117
          leg.hip.getWorldPosition(point)
          sink = Math.max(sink, point.y - leg.target.y - Math.sqrt(Math.max(.1,
            (leg.upper + leg.lower - .004) ** 2 - (point.x - x) ** 2 - (point.z - z) ** 2)))
          normal.set(height({x:x-.1,z}) - height({x:x+.1,z}), .2,
            height({x,z:z-.1}) - height({x,z:z+.1})).normalize()
          leg.orientation.setFromUnitVectors(up, normal).multiply(worldRotation).multiply(leg.bind)
        }
        model.position.y -= sink
        for (const leg of legs) solve(leg, facing, 1)
      }
    }
  }

  function update(dt, state, motion, camera, emit) {
    const pos = state.position
    const sitting = state.isSitting
    const sofa = sitting && state.sitType === 'sofa'
    const outside = outsideRoom(pos)
    const floor = outside ? groundHeight(pos.x, pos.z) : .055
    const reset = !started || last.distanceToSquared(pos) > 6
    const jumping = !sitting && !motion.grounded && pos.y - floor > .96
    if (wasAir && !jumping) {
      land = .085
      landingContact = !reset && !sitting
    }
    if (reset || sitting || jumping) landingContact = false
    wasAir = jumping
    land = damp(land, 0, 9, dt)
    air = damp(air, +jumping, 20, dt)
    seated = damp(seated, +sitting, 7, dt)
    camera.getWorldDirection(facing)
    const angle = sitting ? (sofa ? 0 : Math.PI / 2) : Math.atan2(facing.x, facing.z)
    const turn = Math.atan2(Math.sin(angle - yaw), Math.cos(angle - yaw))
    yaw = reset || (!sitting && state.mode === 'fpp') ? angle : yaw + turn * (1 - Math.exp(-dt * (sitting ? 7 : 13)))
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
    if (jumping || sitting || reset) for (const leg of legs) leg.planted = false
    if (ik < .005 || !Number.isFinite(floor)) return

    let sink = 0
    for (const leg of legs) {
      leg.justPlanted = false
      const t = (phase + (leg.sign < 0 ? .5 : 0)) % 1
      const swing = smoothstep(t, .5, 1)
      const lift = Math.sin(Math.PI * swing) * stride
      const travel = (.25 - t + swing) * cycle * stride
      const target = leg.target.set(leg.sign * .15, 0, .025).applyQuaternion(yawQ).add(pos)
      if (speed > .04) target.addScaledVector(direction.copy(velocity).normalize(), travel)
      if (t < .5 && stride > .25 && ik > .9 && !reset) {
        leg.justPlanted = !leg.planted && !jumping && !sitting && speed + turning > .12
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
    const landed = landingContact && ik > .8 && pos.y - floor < 1.08
    for (const leg of legs) {
      solve(leg, facing, ik)
      if (!emit || (!leg.justPlanted && !landed)) continue
      leg.heel.getWorldPosition(point)
      leg.toe.getWorldPosition(offset)
      const heading = Math.atan2(offset.x - point.x, offset.z - point.z)
      point.add(offset).multiplyScalar(.5)
      const x = point.x, z = point.z
      if (!landed && leg.contact && Math.hypot(x-leg.contact.x,z-leg.contact.z) < .13 &&
          Math.cos(heading-leg.contact.heading) > .94) continue
      const contact = {kind:'boot',x,z,heading,side:leg.sign,outside:outside && outsideRoom(point),landing:landed,
        strength:landed ? 1 : Math.min(.88,.4+speed*.28),vx:velocity.x,vz:velocity.z}
      leg.contact = contact
      emit(contact)
    }
    if (landed) landingContact = false
  }
  return { update, mixer, photoPose, restorePhoto }
}
