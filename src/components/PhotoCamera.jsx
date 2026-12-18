import { useLayoutEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { MathUtils, Quaternion, Vector3 } from 'three'
import { groundHeight, outsideRoom } from '../utils/lunarTerrain'
import { photoRenderer } from './photoRender'

const { clamp, damp, degToRad } = MathUtils

export function Viewfinder({session, playerState, body}) {
  const camera = useThree(state=>state.camera)
  const {world, rapier} = useRapier()
  useLayoutEffect(() => {
    const lens = session.camera = camera.clone()
    lens.near = .045
    const sphere = new rapier.Ball(.105)
    const identity = new Quaternion()
    const velocity = new Vector3(), move = new Vector3(), back = new Vector3()
    const center = playerState.position.clone()
    const target = new Vector3()
    const axis = (a,b) => Number(session.keys.has(a))-Number(session.keys.has(b))
    let orbit, radius, pull
    session.reset = () => {
      lens.position.copy(camera.position)
      lens.rotation.copy(camera.rotation)
      session.yaw = camera.rotation.y
      session.pitch = camera.rotation.x
      session.panX = session.panY = 0
      velocity.setScalar(0)
      orbit = false
      pull = playerState.mode === 'fpp' ? 2.7 : 1.1
    }
    session.reset()
    session.update = (dt) => {
      const s = session.settings
      if (s.orbit !== orbit) {
        orbit = s.orbit
        pull = 0
        velocity.setScalar(0)
        if (orbit) {
          target.copy(center)
          back.subVectors(lens.position,target)
          radius = Math.max(1,back.length())
          session.pitch = -Math.asin(back.y/radius)
          const angle = Math.atan2(back.x,back.z) - lens.rotation.y
          session.yaw = lens.rotation.y + Math.atan2(Math.sin(angle),Math.cos(angle))
        }
      }
      const speed = s.speed * (session.keys.has('ControlLeft') || session.keys.has('ControlRight') ? .15 :
        session.keys.has('ShiftLeft') || session.keys.has('ShiftRight') ? 4 : 1)
      move.set(axis('KeyD','KeyA'),axis('KeyE','KeyQ'),axis('KeyS','KeyW')).normalize().multiplyScalar(speed)
      velocity.lerp(move,1-Math.exp(-12*dt))
      if (orbit) {
        radius = clamp(radius+velocity.z*dt,.6,500)
        session.yaw += velocity.x*dt/radius
        session.pitch -= velocity.y*dt/radius
      }
      session.pitch = clamp(session.pitch,-1.56,1.56)
      const rot = lens.rotation
      rot.set(damp(rot.x,session.pitch,18,dt),damp(rot.y,session.yaw,18,dt),degToRad(s.roll),'YXZ')
      lens.fov = damp(lens.fov,s.fov,14,dt)
      lens.aspect = camera.aspect
      lens.updateProjectionMatrix()
      move.set(session.panX,session.panY,0).applyQuaternion(lens.quaternion)
      session.panX = session.panY = 0
      if (orbit) {
        target.add(move)
        move.set(0,0,radius).applyQuaternion(lens.quaternion).add(target).sub(lens.position)
      } else {
        const step = pull*(1-Math.exp(-7*dt))
        pull -= step
        back.set(velocity.x*dt,0,velocity.z*dt+step).applyQuaternion(lens.quaternion)
        move.add(back)
        move.y += velocity.y*dt
      }
      const pos = lens.position
      if (move.lengthSq()>1e-12) {
        const hit = world.castShape(pos,identity,move,sphere,0,1,false,rapier.QueryFilterFlags.EXCLUDE_SENSORS,
          undefined,undefined,body.current)
        pos.addScaledVector(move,hit ? Math.max(0,hit.time_of_impact-.001) : 1)
        pos.x = clamp(pos.x,-499,499)
        pos.z = clamp(pos.z,-499,499)
        pos.y = Math.max(pos.y,(outsideRoom(pos) ? groundHeight(pos.x,pos.z) : 0)+.12)
      }
    }
    return () => {
      session.renderer?.dispose()
      session.renderer = null
    }
  },[camera,world,rapier,body,playerState,session])

  // Take over this canvas only while the photography camera is mounted.
  useFrame(({gl,scene},delta) => {
    session.update(Math.min(delta,.1))
    const renderer = session.renderer ??= photoRenderer(gl,scene,session.camera)
    renderer.render(session.settings)
    if (session.snap) {
      const done = session.snap
      session.snap = null
      try { renderer.capture(session.settings,done) } catch { done(null) }
    }
  },1)
  return null
}
