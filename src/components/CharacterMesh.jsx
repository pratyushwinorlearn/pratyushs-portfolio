import { useEffect, useMemo, useRef } from 'react'
import { useFrame, createPortal } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { useRapier } from '@react-three/rapier'
import { SkeletonUtils } from 'three-stdlib'
import { ShaderChunk, Vector3 } from 'three'
import { createMotion } from '../utils/astronautMotion.js'

function suitMaterial(original) {
  const material = original.clone()
  if (original.name !== 'Flight suit') return material
  material.metalness = .08
  material.roughness = .88
  material.normalScale.set(1.22,1.22)
  for (const map of [material.map,material.normalMap,material.roughnessMap]) {
    if (map && map.anisotropy < 8) {
      map.anisotropy = 8
      map.needsUpdate = true
    }
  }
  material.onBeforeCompile = shader => {
    // Layer a fine fabric weave over the suit's original normal atlas.
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>',
      ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', `
        mapN.xy *= normalScale;
        vec2 clothUV = vNormalMapUv * 1450.0;
        vec2 waves = vec2(sin(clothUV.x * 6.283185), sin(clothUV.y * 6.283185));
        float footprint = max(fwidth(clothUV.x), fwidth(clothUV.y));
        float weave = (1.0 - smoothstep(0.22, 0.62, footprint));
        float cloth = smoothstep(0.12, 0.35, min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b));
        mapN.xy += waves * weave * cloth * 0.19;
      `))
  }
  return material
}

export default function CharacterMesh({ motion, playerState }) {
  const {isPaused} = useRapier()
  const { scene, animations } = useGLTF('/astronaut.glb')
  const { nodes, materials } = useGLTF('/control_room_by_amogusstrikesback2/scene.gltf')
  const {model, meshes, materialsToDispose} = useMemo(() => {
    const model = SkeletonUtils.clone(scene)
    const pairs = new Map()
    const meshes = []
    model.traverse(mesh => {
      if (!mesh.isMesh) return
      if (!pairs.has(mesh.material)) {
        const surface = suitMaterial(mesh.material)
        const invisible = mesh.material.clone()
        invisible.colorWrite = invisible.depthWrite = false
        pairs.set(mesh.material,{surface,invisible})
      }
      const pair = pairs.get(mesh.material)
      meshes.push({mesh,...pair,helmet:mesh.name === 'helmet' || mesh.name === 'glass001'})
      mesh.material = pair.surface
      mesh.castShadow = mesh.receiveShadow = true
      mesh.frustumCulled = false
    })
    return {model, meshes, materialsToDispose:[...pairs.values()].flatMap(pair=>[pair.surface,pair.invisible])}
  }, [scene])
  useEffect(() => () => materialsToDispose.forEach(material=>material.dispose()),[materialsToDispose])
  const controller = useMemo(() => createMotion(model, animations), [model, animations])
  const bodyOrigin = useMemo(() => new Vector3(), [])
  const head = model.getObjectByName('spine006')
  const weapon = useRef()
  const emit = useMemo(() => contact => playerState.contacts.push(contact), [playerState])

  useFrame(({ camera }, delta) => {
    const firstPerson = !playerState.photo && playerState.mode === 'fpp'
    const atTerminal = firstPerson && playerState.isSitting && playerState.sitType === 'desk'
    model.visible = !playerState.photo?.settings.hide
    for (const {mesh,surface,invisible,helmet} of meshes)
      mesh.material = atTerminal || (firstPerson && helmet) ? invisible : surface
    if (weapon.current) weapon.current.visible = playerState.hasCrowbar && !playerState.isSitting &&
      (!playerState.photo || playerState.photo.settings.pose === 'Current')
    if (playerState.photo) {
      controller.photoPose(playerState.photo, playerState, delta)
      return
    }
    controller.restorePhoto()
    controller.update(Math.max(.001, Math.min(.08, delta)), playerState, motion, camera, isPaused ? null : emit)
    if (firstPerson) {
      head.getWorldPosition(playerState.headOffset)
      model.parent.getWorldPosition(bodyOrigin)
      playerState.headOffset.sub(bodyOrigin)
    }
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
