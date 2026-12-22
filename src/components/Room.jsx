import React, { useRef, useState } from 'react'
import { useGLTF, Html } from '@react-three/drei'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three' 
import { tune } from '../signal'
import InteractiveChair from './InteractiveChair.jsx'
import { DESK_ORIGIN, SCREEN_WORLD, terminalHeightRatio } from '../utils/workstation.js'
import { defaultWallpaper, wallpapers } from '../utils/wallpapers.js'

const loadDesktop = () => import('./PortfolioOS.jsx')
const up = new THREE.Vector3(0, 1, 0)

class DesktopBoundary extends React.Component {
  state = { error: false }
  static getDerivedStateFromError() { return { error: true } }
  render() {
    if (!this.state.error) return this.props.children
    return <button onClick={this.props.close}>Application unavailable. Disconnect and reload to retry.</button>
  }
}

function Connection({ closeUI, wallpaper, setWallpaper, flicker, gallery }) {
  const signal = useRef()
  const [PortfolioOS, setDesktop] = useState(null)
  const [synced, setSynced] = useState(false)
  const [error, setError] = useState(false)
  React.useEffect(() => {
    let live = true
    const image = new Image()
    image.src = (wallpapers.find(theme => theme.value === wallpaper)?.image || defaultWallpaper.image)
    const timer = setTimeout(() => setError(true), 30000)
    Promise.all([loadDesktop(), image.decode()]).then(([module]) => {
      if (live) setDesktop(() => module.default)
    }).catch(() => { if (live) setError(true) }).finally(() => clearTimeout(timer))
    return () => { live = false; clearTimeout(timer) }
  }, [])
  React.useLayoutEffect(() => {
    const container = signal.current
    if (synced || error || !container) return
    container.prepend(flicker)
    const stop = tune(flicker, true)
    return () => { stop(); if (flicker.parentNode === container) flicker.remove() }
  }, [flicker, synced, error])

  if (error) return <button onClick={closeUI}>Signal unavailable. Disconnect to retry.</button>
  return <>
    {PortfolioOS && <DesktopBoundary close={closeUI}>
      <PortfolioOS closeUI={closeUI} wallpaper={wallpaper} setWallpaper={setWallpaper} gallery={gallery} />
    </DesktopBoundary>}
    {!synced && <div ref={signal} className={PortfolioOS ? 'signal color sync' : 'signal color'}
      onAnimationEnd={() => setSynced(true)}>
      <span role="status">{PortfolioOS ? 'SIGNAL LOCKED' : 'SIGNAL ACQUISITION'}</span>
    </div>}
  </>
}

const doorLocation = new THREE.Vector3(1.68, 1, -1.8)
const doorTriggerRadius = 1.5

const hingePosition = new THREE.Vector3(1.24, 0, -2.518)
// The three bulbs share the model's Object_46 emissive mesh.
const ceilingBulbs = [-1.48, .10, 2.2]

export default function Room({ photo, playerState, rigidBodyRef, playing, isUIOpen, closeUI, gallery, isTouchDevice, ...props }) {
  const { nodes, materials } = useGLTF('/control_room_by_amogusstrikesback2/scene.gltf')
  const { width, height } = useThree(state => state.size)
  const signalCanvas = React.useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 320
    canvas.height = 240
    return canvas
  }, [])
  const rotation = React.useMemo(() => new THREE.Quaternion(), [])
  const ceilingTargets = React.useMemo(() => ceilingBulbs.map(() => new THREE.Object3D()), [])

  const doorRigidBodyRef = useRef(null)
  const doorAngle = useRef(0)
  const roomLights = useRef([])
  const nearLight = useRef([])
  const shadowFrame = useRef(0)
  const lamp = useRef(null)

  const [wallpaper, setWallpaper] = useState(defaultWallpaper.value)
  const [isNear, setIsNear] = useState(false)
  const isNearRef = useRef(false)
  const [isDoorOpen, setIsDoorOpen] = useState(false)

  React.useEffect(() => {
    const handleKeyDown = (e) => {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
      if (e.code === 'KeyE' && isNearRef.current) setIsDoorOpen((prev) => !prev)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useFrame(({gl}) => {
    const targetAngle = isDoorOpen ? -Math.PI / 2 : 0
    if (gl.shadowMap.enabled) {
      const doorMoving = !photo && Math.abs(doorAngle.current - targetAngle) > .001
      const frame = shadowFrame.current++
      const {x, z} = playerState.position
      for (let i = 0; i <= ceilingBulbs.length; i++) {
        const light = i === ceilingBulbs.length ? lamp.current : roomLights.current[i]
        if (!light) continue
        const world = light.matrixWorld.elements
        const nearby = Math.hypot(x - world[12], z - world[14]) < light.distance + 1.2
        const leftLight = nearLight.current[i] && !nearby
        nearLight.current[i] = nearby
        // Keep the full maps and alternate their refreshes on touch GPUs.
        if (frame === 0 || !light.shadow.map || leftLight || ((nearby || doorMoving) && (photo || !isTouchDevice || frame % 2 === i % 2))) {
          light.shadow.needsUpdate = true
        }
      }
    } else {
      shadowFrame.current = 0
    }
    if (photo) return
    const distX = playerState.position.x - doorLocation.x
    const distZ = playerState.position.z - doorLocation.z
    const distance = Math.sqrt(distX * distX + distZ * distZ)

    const closeEnough = distance < doorTriggerRadius
    if (closeEnough !== isNearRef.current) {
      isNearRef.current = closeEnough
      setIsNear(closeEnough)
    }

    if (doorRigidBodyRef.current) {
      doorAngle.current = Math.abs(doorAngle.current - targetAngle) < .001 ? targetAngle :
        THREE.MathUtils.lerp(doorAngle.current, targetAngle, .1)
      rotation.setFromAxisAngle(up, doorAngle.current)
      doorRigidBodyRef.current.setNextKinematicTranslation(hingePosition)
      doorRigidBodyRef.current.setNextKinematicRotation(rotation)
    }
  })

  const isSittingAtDesk = playerState.isSitting && playerState.sitType === 'desk'

  return (
    <>
      {ceilingBulbs.map((x, i) => <React.Fragment key={x}>
        <primitive object={ceilingTargets[i]} position={[x, .06, -3.992]}/>
        <spotLight ref={light => {roomLights.current[i] = light}} name="Ceiling fixture" position={[x, 2.405, -3.992]} target={ceilingTargets[i]} color="#f2ece2"
          intensity={5.2} distance={4.5} angle={.96} penumbra={.8} castShadow
          shadow-autoUpdate={false} shadow-camera-near={.08} shadow-mapSize={[1024, 1024]} shadow-bias={-.0002} shadow-normalBias={.004} shadow-radius={3}/>
      </React.Fragment>)}
      <RigidBody type="fixed" colliders="trimesh">
        <group {...props} dispose={null}>
          <mesh castShadow receiveShadow geometry={nodes.Object_4.geometry} material={materials.ControlRoom_Ceiling_P1_02_mobile_0_Baked} position={[23.981, -4.941, 8.461]} scale={0.01} />
          <mesh receiveShadow geometry={nodes.Object_6.geometry} material={materials.ControlRoom_Floor_P1_02_mobile_0_Baked} position={[23.981, -4.941, 8.461]} scale={0.01} />
          <mesh castShadow receiveShadow geometry={nodes.Object_8.geometry} material={materials.ControlRoom_FloorTrim_4_P1_01_mobile_0_Baked} position={[23.981, -4.941, 8.461]} scale={0.01} />
          <mesh castShadow receiveShadow geometry={nodes.Object_10.geometry} material={materials.ControlRoom_GreenTube_P1_02_mobile_0_Baked} position={[23.981, -4.941, 8.461]} scale={0.01} />
          <mesh castShadow receiveShadow geometry={nodes.Object_12.geometry} material={materials.ControlRoom_Pipe_3_P1_02_mobile_0_Baked} position={[23.981, -4.941, 8.461]} scale={0.01} />
          <mesh castShadow receiveShadow geometry={nodes.Object_14.geometry} material={materials.ControlRoom_Vent_P1_02_mobile_0_Baked} position={[-1.362, -0.741, -5.584]} scale={0.01} />
          <mesh castShadow receiveShadow geometry={nodes.Object_16.geometry} material={materials.ControlRoom_Wall_1_P1_01_mobile_0_Baked} position={[23.981, -4.941, 8.461]} scale={0.01} />
          <mesh castShadow receiveShadow geometry={nodes.Object_18.geometry} material={materials.ControlRoom_Wall_2_P1_01_mobile_0_Baked} position={[23.981, -4.941, 8.461]} scale={0.01} />
          <mesh castShadow receiveShadow geometry={nodes.Object_20.geometry} material={materials.ControlRoom_Wall_3_P1_01_mobile_0_Baked} position={[23.981, -4.941, 8.461]} scale={0.01} />
          <mesh castShadow receiveShadow geometry={nodes.Object_22.geometry} material={materials.ControlRoom_WallTrim_1_P1_01_mobile_0_Baked} position={[23.981, -4.941, 8.461]} scale={0.01} />
          <mesh castShadow receiveShadow geometry={nodes.Object_24.geometry} material={materials.IS4_MDL_SalaControl_CajaCarton__1__1_SalaControl_Props_Mobi} position={[-1.546, 0.068, -2.933]} rotation={[Math.PI, -1.434, Math.PI]} scale={0.01} />
          <mesh castShadow receiveShadow geometry={nodes.Object_26.geometry} material={materials.IS4_MDL_SalaControl_CajaCarton__1__SalaControl_Props_Mobile_0_B} position={[3.103, 0.424, -5.619]} rotation={[0, 1.422, 0]} scale={0.01} />

          <mesh castShadow receiveShadow geometry={nodes.Object_30.geometry} material={materials.IS4_MDL_SalaControl_Estanteria_SalaControl_Props_Mobile_0_Baked} position={[2.794, 0.053, -5.64]} scale={0.01} />
          <mesh castShadow receiveShadow geometry={nodes.Object_32.geometry} material={materials.IS4_MDL_SalaControl_Interruptor_SalaControl_Props_Mobile_0_Bake} position={[0.835, 1.474, -2.647]} scale={0.01} />

          <mesh castShadow receiveShadow geometry={nodes.Object_36.geometry} material={materials.IS4_MDL_SalaControl_Sofa_SalaControl_Props_Mobile_0_Baked} position={[-0.742, 0.053, -5.626]} scale={0.01} />
          
          <mesh castShadow receiveShadow geometry={nodes.Object_40.geometry} material={materials.IS4_SalaControl_ArchivadorT2_1__1__SalaControl_Props_Mobile_0_B} position={[2.905, 1.249, -5.628]} scale={0.01} />

          <mesh castShadow receiveShadow geometry={nodes.Object_44.geometry} material={materials.IS4_SalaControl_LamparaTecho_2_SalaControl_Props_Mobile_0_Baked} position={[-1.48, 3.175, -3.992]} scale={0.01} />
          <mesh castShadow receiveShadow geometry={nodes.Object_46.geometry} material={materials.IS4_SalaControl_LamparaTecho_Luz_SalaControl_Props_Emision} position={[2.2, 2.513, -3.992]} scale={0.01} />

          <mesh castShadow receiveShadow geometry={nodes.Object_60.geometry} material={materials.Office_CubicleBoard_IS8_TXT_Office_Props_Mobile_0_Baked} position={[-1.659, 1.346, -2.623]} rotation={[-Math.PI, 0, -Math.PI]} scale={0.01} />
          <mesh castShadow receiveShadow geometry={nodes.Object_62.geometry} material={materials.Office_FilesCabinet_3_1_IS8_TXT_Office_Props_Mobile_0_Baked} position={[-0.5, 0.233, -2.914]} rotation={[-Math.PI, 0, -Math.PI]} scale={0.011} />
          <mesh castShadow receiveShadow geometry={nodes.Object_64.geometry} material={materials.Office_FilesCabinet_3_IS8_TXT_Office_Props_Mobile_0_Baked} position={[0, 0.233, -2.914]} rotation={[-Math.PI, 0, -Math.PI]} scale={0.011} />
          <mesh castShadow receiveShadow geometry={nodes.Object_66.geometry} material={materials.Office_FilesCabinet_IS8_TXT_Office_Props_Mobile_0_Baked} position={[0, 0.065, -2.884]} rotation={[-Math.PI, 0, -Math.PI]} scale={0.011} />
          <mesh castShadow receiveShadow geometry={nodes.Object_68.geometry} material={materials.OfficeChair_IS8_TXT_Office_Props_Mobile_0_Baked} position={[-2.107, 0.059, -4.029]} rotation={[-Math.PI, 1.137, -Math.PI]} scale={0.01} />
          <mesh castShadow receiveShadow geometry={nodes.Object_70.geometry} material={materials.OfficeWoodTable_IS8_TXT_Office_Props_Mobile_0_Baked} position={[-2.089, 0.059, -3.337]} rotation={[0, -Math.PI / 2, 0]} scale={[0.007, 0.01, 0.01]} />

        </group>
      </RigidBody>

      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[.51,.44,1.09]} position={[DESK_ORIGIN[0],.44,DESK_ORIGIN[2]]} disabled={isSittingAtDesk} />
      </RigidBody>

      {/* 🚨 DOOR RIGIDBODY (OBJECT_84 REMOVED FROM HERE) 🚨 */}
      <RigidBody type="kinematicPosition" ref={doorRigidBodyRef} colliders="hull" position={[1.24, 0, -2.518]}>
        <group position={[-1.24, 0, 2.518]}>
          <mesh castShadow receiveShadow geometry={nodes.Object_38.geometry} material={materials.IS4_P1_PuertaControl_4_IS4_TXT_P1_03_0_Baked} position={[1.242, 1.102, -2.572]} scale={0.01} />
          <mesh castShadow receiveShadow geometry={nodes.Object_72.geometry} material={materials.P1_Puerta_Granate__3__P1_02_mobile_0_Baked} position={[1.689, 0.064, -2.518]} scale={0.01} />
          {/* Object_84 was here causing a massive invisible hull over the desk! Removed successfully. */}
        </group>
      </RigidBody>

      {!photo && isNear && (
        <Html center position={[doorLocation.x, doorLocation.y + 0.6, doorLocation.z]}>
          <div style={{
            background: 'rgba(0,0,0,0.8)', color: 'white', padding: '8px 16px',
            borderRadius: '8px', border: '2px solid white', fontFamily: 'monospace',
            fontWeight: 'bold', pointerEvents: 'none', whiteSpace: 'nowrap'
          }}>
            {isDoorOpen ? '[E] Close Door' : '[E] Open Door'}
          </div>
        </Html>
      )}

      <InteractiveChair active={playing && !isUIOpen} connected={isUIOpen} playerState={playerState} rigidBodyRef={rigidBodyRef} wallpaper={wallpaper} lamp={lamp}/>
      {isUIOpen && <Html position={SCREEN_WORLD} wrapperClass="terminal-overlay" style={{inset:0, display:'grid', placeItems:'center'}}>
        <div id="THE-MISSING-OS" onClick={e => e.stopPropagation()} style={{
          position:'relative', overflow:'clip', width:1000, height:750, borderRadius:30, background:'#0a0a0a',
          zoom:height * terminalHeightRatio(width / height) / 750, pointerEvents:'auto',
        }}>
          <Connection closeUI={closeUI} wallpaper={wallpaper} setWallpaper={setWallpaper} flicker={signalCanvas} gallery={gallery}/>
        </div>
      </Html>}
    </>
  )
}

useGLTF.preload('/control_room_by_amogusstrikesback2/scene.gltf')
