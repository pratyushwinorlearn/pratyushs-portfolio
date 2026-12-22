import React, { useCallback, useState, useEffect, useRef } from 'react'
import { Html, useGLTF } from '@react-three/drei'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { useFrame } from '@react-three/fiber'
import Workstation from './Workstation.jsx'

const chairX = 2.7
const chairZ = -4.1

export default function InteractiveChair({ active, connected, playerState, rigidBodyRef, wallpaper, lamp }) {
  const [isNear, setIsNear] = useState(false)
  const [isSitting, setIsSitting] = useState(false)
  
  const [justStoodUp, setJustStoodUp] = useState(false)
  
  const isNearRef = useRef(false) 
  const lastPressTime = useRef(0)

  const { scene } = useGLTF('/chair/scene.gltf')
  useEffect(() => {
    scene.traverse(object => {
      if (object.isMesh) object.castShadow = object.receiveShadow = true
    })
  }, [scene])

  const canUseDesk = useCallback(() => active && isNearRef.current && !playerState.photo &&
    (!playerState.isSitting || playerState.sitType === 'desk'), [active, playerState])

  const setSeated = useCallback(next => {
    setIsSitting(next)
    playerState.isSitting = next
    setJustStoodUp(!next)
    playerState.sitType = next ? 'desk' : null
    if (next) {
      rigidBodyRef.current?.setNextKinematicTranslation({x: chairX + .1, y: 1, z: chairZ + .01})
      import('./PortfolioOS.jsx').catch(() => {})
    }
  }, [playerState, rigidBodyRef])

  const powerOn = useCallback(() => {
    if (!canUseDesk()) return
    if (!playerState.isSitting) setSeated(true)
    playerState.mode = 'fpp'
  }, [canUseDesk, playerState, setSeated])

  useEffect(() => {
    const handleKeyDown = e => {
      if (e.repeat || !canUseDesk() || document.activeElement?.matches('input,textarea,select,[contenteditable=true]')) return
      if (e.code === 'KeyE' && Date.now() - lastPressTime.current >= 500) {
        lastPressTime.current = Date.now()
        setSeated(!playerState.isSitting)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [canUseDesk, playerState, setSeated])

  useFrame(() => {
    const distX = playerState.position.x - chairX
    const distZ = playerState.position.z - chairZ
    const distance = Math.sqrt(distX * distX + distZ * distZ) 

    const closeEnough = distance < 1
    if (closeEnough !== isNearRef.current) {
      isNearRef.current = closeEnough
      setIsNear(closeEnough)
      
      if (!closeEnough) {
        setJustStoodUp(false)
      }
    }

  })

  return (
    <>
    <Workstation connected={connected} wallpaper={wallpaper} lamp={lamp} onPower={active && isNear ? powerOn : undefined} />
    <group position={[chairX, 0, chairZ]}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider 
          args={[0.35, 0.5, 0.35]} 
          disabled={isSitting || justStoodUp} 
        />
      </RigidBody>

      <primitive 
        object={scene} 
        scale={0.011} 
        position={[0, 0, 0]} 
        rotation={[0, -Math.PI / 2, 0]} 
      />

      {active && isNear && !isSitting && (
        <Html center position={[0, 1.2, 0]}>
          <div style={{
            background: 'rgba(0,0,0,0.8)',
            color: 'white',
            padding: '8px 16px',
            borderRadius: '8px',
            border: '2px solid white',
            fontFamily: 'monospace',
            fontWeight: 'bold',
            pointerEvents: 'none',
            whiteSpace: 'nowrap'
          }}>
            [E] Sit at desk
          </div>
        </Html>
      )}
    </group>
    </>
  )
}

useGLTF.preload('/chair/scene.gltf')
