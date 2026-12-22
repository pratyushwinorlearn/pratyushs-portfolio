import { useEffect, useRef, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { PointerLockControls } from '@react-three/drei'
import { useRapier } from '@react-three/rapier'
import * as THREE from 'three'
import { groundHeight, outsideRoom } from '../utils/lunarTerrain.js'
import { TERMINAL_FOV, terminalView } from '../utils/workstation.js'

const STAND_EYE_OFFSET = 0.72
const CROUCH_EYE_OFFSET = 0.37
const SIT_EYE_OFFSET = 0.5

const SOFA_EYE_OFFSET = -0.6
const TRANSITION_SPEED = 10.0

const TPP_DISTANCE = 1.5
const TPP_HEIGHT_OFFSET = 0.30

const SOFA_TPP_DISTANCE = 2.8
const SOFA_TPP_HEIGHT_OFFSET = 0.5
const TPP_MIN_DISTANCE = 0.5



export default function CameraRig({ photo, playerState, rigidBodyRef, helmetEnabled, visorRef, onTerminalReady, terminalOpen, playing }) {
  const { camera } = useThree()
  const { world, rapier } = useRapier()
  const currentDistance = useRef(TPP_MIN_DISTANCE)

  const isCrouching = useRef(false)
  const currentEyeOffset = useRef(STAND_EYE_OFFSET)
  const desk = useRef({active:false,exit:false,time:0,position:new THREE.Vector3(),rotation:new THREE.Quaternion(),fov:75})
  const deskRotation = useMemo(()=>new THREE.Quaternion().setFromEuler(new THREE.Euler(0,-Math.PI/2,0,'YXZ')),[])

  const [forward, headPos, dir, finalPos] = useMemo(() => Array.from({ length: 4 }, () => new THREE.Vector3()), [])
  
  // 🚨 NEW: Detect mobile device to disable PointerLock
  const isTouchDevice = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)

  useEffect(() => {
    camera.rotation.order = 'YXZ'
  }, [camera])

  useEffect(() => {
    if (photo || terminalOpen || !playing) { isCrouching.current = false; return }
    const onKeyDown = (e) => {
      if (!e.repeat && e.code === 'KeyV') {
        playerState.mode = playerState.mode === 'fpp' ? 'tpp' : 'fpp'
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        isCrouching.current = true
      }
    }

    const onKeyUp = (e) => {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        isCrouching.current = false
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [playerState, photo, terminalOpen, playing])

  useFrame(({ gl }, delta) => {
    const deskFocus = playerState.mode === 'fpp' && playerState.isSitting && playerState.sitType === 'desk'
    const helmet = helmetEnabled && playerState.mode === 'fpp' && !deskFocus
    gl.domElement.classList.toggle('helmet-camera', helmet)
    if (visorRef.current) visorRef.current.hidden = !helmet
    if (photo) return
    const transition = desk.current
    if (deskFocus) {
      if (!transition.active) {
        transition.active=true;transition.exit=false;transition.time=0
        transition.position.copy(camera.position);transition.rotation.copy(camera.quaternion);transition.fov=camera.fov
        playerState.terminalReady=false
      }
      playerState.touchLookDelta.x=playerState.touchLookDelta.y=0
      const duration=matchMedia('(prefers-reduced-motion: reduce)').matches ? .12 : 1.5
      if (playing || terminalOpen) transition.time=Math.min(duration,transition.time+Math.min(delta,.08))
      const progress=THREE.MathUtils.smoothstep(transition.time,0,duration)
      finalPos.fromArray(terminalView(camera.aspect))
      camera.position.lerpVectors(transition.position,finalPos,progress)
      camera.quaternion.slerpQuaternions(transition.rotation,deskRotation,progress)
      camera.fov=THREE.MathUtils.lerp(transition.fov,TERMINAL_FOV,progress)
      camera.updateProjectionMatrix()
      currentDistance.current=TPP_MIN_DISTANCE
      if (!playerState.terminalReady && transition.time===duration && playing) {
        playerState.terminalReady=true
        onTerminalReady()
      }
      return
    }
    if (transition.active) {
      transition.active=false;transition.exit=true
      playerState.terminalReady=false
    }
    if (camera.fov!==75) {
      camera.fov=transition.exit ? THREE.MathUtils.damp(camera.fov,75,12,delta) : 75
      if(Math.abs(camera.fov-75)<.01)camera.fov=75
      camera.updateProjectionMatrix()
    }
    // 🚨 Mobile Touch Look Math with Anti-Crash Fallbacks
    const deltaX = playerState.touchLookDelta?.x || 0
    const deltaY = playerState.touchLookDelta?.y || 0

    if (deltaX !== 0 || deltaY !== 0) {
      camera.rotation.y -= deltaX
      camera.rotation.x -= deltaY
      
      camera.rotation.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, camera.rotation.x))
      
      if (playerState.touchLookDelta) {
        playerState.touchLookDelta.x = 0
        playerState.touchLookDelta.y = 0
      }
    }

    let targetEyeOffset = STAND_EYE_OFFSET
    let targetTppDistance = TPP_DISTANCE
    let targetTppHeight = TPP_HEIGHT_OFFSET

    if (playerState.isSitting) {
      if (playerState.sitType === 'sofa') {
        targetEyeOffset = SOFA_EYE_OFFSET
        targetTppDistance = SOFA_TPP_DISTANCE
        targetTppHeight = SOFA_TPP_HEIGHT_OFFSET
      } else {
        targetEyeOffset = SIT_EYE_OFFSET
      }
    } else if (isCrouching.current || playerState.isCrouching) {
      targetEyeOffset = CROUCH_EYE_OFFSET
    }

    currentEyeOffset.current = THREE.MathUtils.lerp(
      currentEyeOffset.current,
      targetEyeOffset,
      1 - Math.exp(-TRANSITION_SPEED * delta) 
    )

    headPos.copy(playerState.position)
    headPos.y += currentEyeOffset.current

    if (playerState.mode === 'fpp') {
      if (!playerState.isSitting) {
        // Follow the rig's neck; tilting down moves the eyes forward over the chest.
        headPos.copy(playerState.position).add(playerState.headOffset)
        headPos.y += .17
        forward.set(-Math.sin(camera.rotation.y), 0, -Math.cos(camera.rotation.y))
        let reach = .14 + .23 * Math.max(0, -Math.sin(camera.rotation.x))
        if (rigidBodyRef.current) {
          const hit = world.castRay(new rapier.Ray(headPos, forward), reach + camera.near, true,
            rapier.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, rigidBodyRef.current)
          if (hit) reach = Math.max(0, Math.min(reach, hit.timeOfImpact - camera.near))
        }
        headPos.addScaledVector(forward, reach)
      }
      if (!isNaN(headPos.x) && !isNaN(headPos.y) && !isNaN(headPos.z)) {
        if(transition.exit) {
          camera.position.lerp(headPos,1-Math.exp(-12*delta))
          if(camera.position.distanceToSquared(headPos)<.0001)transition.exit=false
        } else camera.position.copy(headPos)
      }
      currentDistance.current = TPP_MIN_DISTANCE
      return
    }

    camera.getWorldDirection(forward)

    if (isNaN(forward.x) || forward.lengthSq() === 0) {
      forward.set(0, 0, -1)
    }

    let allowedDistance = targetTppDistance

    if (rigidBodyRef.current) {
      try {
        dir.copy(forward).negate()
        const ray = new rapier.Ray(
          { x: headPos.x, y: headPos.y, z: headPos.z },
          { x: dir.x, y: dir.y, z: dir.z }
        )

        const filterFlags = rapier.QueryFilterFlags?.EXCLUDE_KINEMATIC ?? 2
        const hit = world.castRay(ray, targetTppDistance, true, undefined, filterFlags)

        if (hit && hit.toi != null && !isNaN(hit.toi)) {
          allowedDistance = Math.max(TPP_MIN_DISTANCE, hit.toi - 0.15)
        }
      } catch (err) {}
    }

    const nextDistance = THREE.MathUtils.lerp(
      currentDistance.current,
      allowedDistance,
      1 - Math.exp(-25 * delta)
    )

    if (!isNaN(nextDistance)) {
      currentDistance.current = nextDistance
    }

    finalPos.copy(headPos)
      .addScaledVector(forward, -currentDistance.current)

    finalPos.y += targetTppHeight * (currentDistance.current / targetTppDistance)
    if (outsideRoom(headPos)) {
      finalPos.y = Math.max(finalPos.y, groundHeight(finalPos.x, finalPos.z) + .2)
    }

    if (!isNaN(finalPos.x) && !isNaN(finalPos.y) && !isNaN(finalPos.z)) {
      if(transition.exit) {
        camera.position.lerp(finalPos,1-Math.exp(-12*delta))
        if(camera.position.distanceToSquared(finalPos)<.0001)transition.exit=false
      } else camera.position.copy(finalPos)
    }
  })

  // 🚨 FIX: Ensure PointerLock is NEVER mounted on touch devices!
  return !photo && !isTouchDevice && !terminalOpen ? <PointerLockControls /> : null
}
