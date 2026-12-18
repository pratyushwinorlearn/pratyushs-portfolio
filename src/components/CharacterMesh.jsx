import { useMemo, useRef } from 'react'
import { useFrame, createPortal } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { SkeletonUtils } from 'three-stdlib'
import { createMotion } from '../utils/astronautMotion.js'

export default function CharacterMesh({ motion, playerState }) {
  const { scene, animations } = useGLTF('/astronaut.glb')
  const { nodes, materials } = useGLTF('/control_room_by_amogusstrikesback2/scene.gltf')
  const model = useMemo(() => SkeletonUtils.clone(scene), [scene])
  const controller = useMemo(() => createMotion(model, animations), [model, animations])
  const weapon = useRef()

  useFrame(({ camera }, delta) => {
    if (playerState.photo) {
      model.visible = !playerState.photo.settings.hide
      return
    }
    model.visible = playerState.mode === 'tpp'
    if (weapon.current) weapon.current.visible = playerState.hasCrowbar && !playerState.isSitting
    controller.update(Math.max(.001, Math.min(.08, delta)), playerState, motion, camera)
  })

  return (
    <>
      <primitive object={model} />
      {createPortal(
        <mesh ref={weapon} geometry={nodes.Object_58.geometry}
          material={materials.Item_Crowbar_IS8_TXT_Office_Props_Mobile_0_Baked}
          position={[0, .08, -.05]} rotation={[Math.PI / 2, -Math.PI / 2, 0]} scale={.012} />,
        model.getObjectByName('handR')
      )}
    </>
  )
}

useGLTF.preload('/astronaut.glb')
