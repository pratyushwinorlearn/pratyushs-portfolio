import { useEffect, useRef, useState, Suspense, useMemo, lazy } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Physics, RigidBody } from '@react-three/rapier'
import { useTexture, Environment, useGLTF, Text, AdaptiveDpr, AdaptiveEvents, useProgress } from '@react-three/drei' 
import * as THREE from 'three'


import Room from './components/Room.jsx'
import LunarSurface from './components/LunarSurface.jsx'
import Chandrayaan from './components/Chandrayaan.jsx'
import Sunlight from './components/Sunlight.jsx'
import Player from './components/Player.jsx'
import CameraRig from './components/CameraRig.jsx'
import { createPlayerState } from './utils/playerState.js'
import { SUN_DIRECTION as sunlight, EARTH_DIRECTION } from './utils/lunarTerrain.js'
import InteractiveChair from './components/InteractiveChair'
import InteractiveSofa from './components/InteractiveSofa'
import UserCursor from './components/UserCursor.jsx' 
import InteractiveCrowbar from './components/InteractiveCrowbar.jsx'
import MobileGamepad from './components/MobileGamepad.jsx'
import MobileFullscreen from './components/MobileFullscreen.jsx'
import { resolveGraphics, savedGraphics } from './utils/graphics.js'
import { useSuitAudio } from './utils/suitAudio.js'
import './components/quick-access.css'

import { advance, fail, ready } from './boot'

const gallery = new THREE.Vector3(-2.6, 0, -4.4)
const QuickAccess = lazy(() => import('./components/QuickAccess.jsx'))

function LoadingProgress() {
  const { loaded, total, active, errors } = useProgress()
  useEffect(() => {
    if (errors.length) return fail()
    // 10% module startup, 75% managed resources, 15% scene commit and rendering.
    advance(10 + Math.floor(75 * loaded / Math.max(total, 1)),
      active ? 'LOADING ENVIRONMENT' : 'INITIALIZING SYSTEMS')
  }, [loaded, total, active, errors])
  return null
}

function FirstFrame({ start }) {
  useEffect(() => {
    let frame
    advance(90, 'INITIALIZING SYSTEMS')
    const check = () => {
      if (useProgress.getState().active) frame = requestAnimationFrame(check)
      else ready(start)
    }
    frame = requestAnimationFrame(() => { frame = requestAnimationFrame(check) })
    return () => cancelAnimationFrame(frame)
  }, [start])
  return null
}

function setText(node, value) {
  if (node && node.textContent !== value) node.textContent = value
}

const sunOffset = new THREE.Vector3(...sunlight).setLength(620)

function Sun({ playerState }) {
  const sprite = useRef()
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d')
    const glow = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
    glow.addColorStop(0, '#ffffff')
    glow.addColorStop(.105, '#fffbe6')
    glow.addColorStop(.115, '#ffe0a890')
    glow.addColorStop(.2, '#ffd89a35')
    glow.addColorStop(.48, '#ffdfb010')
    glow.addColorStop(1, '#ffdfb000')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 256, 256)
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    return map
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  // Keep the Sun at optical infinity while allowing terrain and walls to occlude it.
  useFrame(({ camera }) => sprite.current.position.copy(playerState.photo?.camera?.position ?? camera.position).add(sunOffset))
  return (
    <sprite ref={sprite} scale={[182, 182, 1]}>
      <spriteMaterial map={texture} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </sprite>
  )
}

const earthOffset = new THREE.Vector3(...EARTH_DIRECTION)

function Earth({ playerState }) {
  const globe = useRef()
  const map = useTexture('/earth-texture.jpg')
  const uniforms = useMemo(() => ({ atlas: { value: map } }), [map])
  useFrame(({ camera, clock }) => {
    globe.current.position.copy(playerState.photo?.camera?.position ?? camera.position).add(earthOffset)
    globe.current.rotation.y = clock.elapsedTime * .001
  })
  return (
    <mesh ref={globe}>
      <sphereGeometry args={[152, 72, 48]} />
      <shaderMaterial uniforms={uniforms} vertexShader={`
        varying vec2 atlasUv;
        varying vec3 surface, eye;
        void main() {
          atlasUv = uv;
          surface = mat3(modelMatrix) * normal;
          vec4 world = modelMatrix * vec4(position, 1.);
          eye = cameraPosition - world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `} fragmentShader={`
        uniform sampler2D atlas;
        varying vec2 atlasUv;
        varying vec3 surface, eye;
        void main() {
          vec3 n = normalize(surface);
          float sun = dot(n, normalize(vec3(.27, .92, -.55)));
          float day = smoothstep(-.08, .19, sun);
          float rim = pow(1. - clamp(dot(n, normalize(eye)), 0., 1.), 3.);
          vec3 land = texture2D(atlas, atlasUv).rgb;
          vec3 light = land * vec3(.6,.67,.87) * (.12 + 1.08 * max(sun,0.));
          light += vec3(.09,.29,.68) * rim * (.6 + max(sun,0.));
          gl_FragColor = vec4(mix(.0015 * land, light, day),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `} />
    </mesh>
  )
}
function RoomWall() {
  const tex1 = useTexture('/india-today-intern.jpg')
  const tex2 = useTexture('/moon-texture.jpg')
  const tex3 = useTexture('/earth-texture.jpg')
  const circleTexture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 16; canvas.height = 16; const context = canvas.getContext('2d')
    context.beginPath(); context.arc(8, 8, 8, 0, 2 * Math.PI); context.fillStyle = 'white'; context.fill()
    return new THREE.CanvasTexture(canvas)
  }, [])

  const starCount = 200;
  const [starPositions, starPhases, starSpeeds, initialColors] = useMemo(() => {
    const positions = new Float32Array(starCount * 3); const phases = new Float32Array(starCount); const speeds = new Float32Array(starCount); const colors = new Float32Array(starCount * 3).fill(1); 
    for (let i = 0; i < starCount; i++) {
      positions[i * 3] = -2.57; positions[i * 3 + 1] = 1.45 + (Math.random() - 0.5) * 3.4; positions[i * 3 + 2] = -4.4 + (Math.random() - 0.5) * 3.5; 
      phases[i] = Math.random() * Math.PI * 2; speeds[i] = 0.5 + Math.random() * 2.0; 
    }
    return [positions, phases, speeds, colors];
  }, []);

  const starsRef = useRef();

  useFrame((state) => {
    if (starsRef.current) {
      const time = state.clock.getElapsedTime(); const colors = starsRef.current.geometry.attributes.color.array;
      for (let i = 0; i < starCount; i++) {
        let brightness = (Math.sin(time * starSpeeds[i] + starPhases[i]) + 1) / 2; brightness = Math.pow(brightness, 2.5); 
        colors[i * 3] = brightness; colors[i * 3 + 1] = brightness; colors[i * 3 + 2] = brightness; 
      }
      starsRef.current.geometry.attributes.color.needsUpdate = true;
    }
  });

  return (
    <group>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-2.6, 1.45, -4.4]}><boxGeometry args={[0.05, 3.5, 3.6]} /><meshBasicMaterial color="#000000" /></mesh>
      </RigidBody>
      <points ref={starsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={starCount} array={starPositions} itemSize={3} />
          <bufferAttribute attach="attributes-color" count={starCount} array={initialColors} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial size={0.015} map={circleTexture} vertexColors={true} transparent={true} alphaTest={0.01} sizeAttenuation={true} depthWrite={false} />
      </points>
      <group position={[-2.55, 1.6, -4.4]} rotation={[0, Math.PI / 2, 0]}>
        <group position={[-0.9, 0, 0]}>
          <mesh position={[0, 0, 0.015]}><planeGeometry args={[0.6, 0.8]} /><meshStandardMaterial map={tex1} /></mesh>
          <mesh position={[0, 0, 0]}><boxGeometry args={[0.7, 0.9, 0.02]} /><meshStandardMaterial color="#000000" /></mesh>
        </group>
        <group position={[0, 0, 0]}>
          <mesh position={[0, 0, 0.015]}><planeGeometry args={[0.6, 0.8]} /><meshStandardMaterial map={tex2} /></mesh>
          <mesh position={[0, 0, 0]}><boxGeometry args={[0.7, 0.9, 0.02]} /><meshStandardMaterial color="#000000" /></mesh>
        </group>
        <group position={[0.9, 0, 0]}>
          <mesh position={[0, 0, 0.015]}><planeGeometry args={[0.6, 0.8]} /><meshStandardMaterial map={tex3} /></mesh>
          <mesh position={[0, 0, 0]}><boxGeometry args={[0.7, 0.9, 0.02]} /><meshStandardMaterial color="#000000" /></mesh>
        </group>
      </group>
    </group>
  )
}

function SkyboxModel() {
  const { scene } = useGLTF('/skybox_of_constellations/scene.gltf')
  useEffect(() => {
    scene.traverse(node => {
      if (node.isMesh) {
        node.material.emissiveIntensity = .58
        node.material.envMapIntensity = 0
      }
    })
  }, [scene])
  return <primitive object={scene} scale={[150, 150, 150]} position={[0, 0, 0]} />
}

function CreditsWhiteboard() {
  const { scene } = useGLTF('/whiteboard/scene.gltf')
  return (
    <RigidBody type="fixed" colliders="hull">
      <primitive object={scene} position={[-0.289, 1.805, -2.616]} rotation={[0, -0.3, 0]} scale={0.003} />
      <Text position={[-0.289, 1.805, -2.645]} rotation={[0, 3.15, 0]} fontSize={0.03} color="#030303" font="/fonts/PasseroOne-Regular.ttf" lineHeight={1.4} textAlign="center" anchorX="center" anchorY="middle">
        CREDITS{"\n\n"}3D ASSETS (Sketchfab):{"\n\n"}Control Room by amogusstrikesback2{"\n"}Skybox of Constellations by tiunov.se{"\n"}Earth Texture{"\n"}Whiteboard by Reflex_Entertainment{"\n"}Old Chair by KZNYKN{"\n"}Character and its animations from Mixamo{"\n\n"}Designed & Developed by Shekhar Pratyush{"\n"}
      </Text>
    </RigidBody>
  )
}

function UIManager({ playing, playerState, setIsUIOpen, setIsGalleryOpen, isUIOpen, isTouchDevice }) {
  useEffect(() => {
    if (isUIOpen) playerState.hasUsedTerminal = true;
  }, [isUIOpen, playerState]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const key = e.key.toLowerCase()
      
      if (key === 'i' && !e.repeat) {
        if (playerState.isSitting && playerState.sitType === 'desk' && playerState.mode === 'fpp') {
          if (document.pointerLockElement) document.exitPointerLock() 
          setIsUIOpen(true) 
        }
      }

      if (key === 'f') {
        const dist = playerState.position.distanceTo(gallery)
        if (dist < 1.5 && !playerState.isSitting) {
          if (document.pointerLockElement) document.exitPointerLock() 
          setIsGalleryOpen(true) 
        }
      }

      if (key === 'e') {
        if (!playerState.isSitting && playerState.hasUsedTerminal && !playerState.hasOpenedDoor) {
          const doorDist = playerState.position.distanceTo(new THREE.Vector3(3.5, 0, -1.0))
          if (doorDist < 5.0) {
            playerState.hasOpenedDoor = true; 
          }
        }
      }

      if (['w', 'a', 's', 'd'].includes(key) && playerState.isSitting) {
        const warning = document.getElementById('warning-message')
        if (warning) {
          warning.style.display = 'block'
          if (window.movementWarningTimer) clearTimeout(window.movementWarningTimer)
          window.movementWarningTimer = setTimeout(() => { warning.style.display = 'none' }, 2000)
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      clearTimeout(window.movementWarningTimer)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [playerState, setIsUIOpen, setIsGalleryOpen])

  useFrame(() => {
    if (playerState.photo) return
    const isGameActive = !isUIOpen && playing

    const prompt = document.getElementById('interact-prompt')
    const canUseTerminal = playerState.isSitting && playerState.sitType === 'desk' && isGameActive
    if (prompt) {
      prompt.style.display = canUseTerminal ? 'block' : 'none'
      if (canUseTerminal) {
        setText(prompt, playerState.mode === 'fpp'
          ? (isTouchDevice ? 'TAP [ OS ] TO INTERACT' : '[ I ] INTERACT WITH TERMINAL') 
          : (isTouchDevice ? 'TAP [ V ] TO ENTER FPP MODE' : 'PRESS [ V ] TO ENTER FPP MODE TO INTERACT'))
      }
    }

    const galleryPrompt = document.getElementById('gallery-prompt')
    const distToGallery = playerState.position.distanceTo(gallery)
    const canViewGallery = distToGallery < 1.5 && !playerState.isSitting && isGameActive
    if (galleryPrompt) {
      galleryPrompt.style.display = (canViewGallery && !isTouchDevice) ? 'block' : 'none'
    }

    const welcomeHint = document.getElementById('welcome-hint')
    const dropPrompt = document.getElementById('drop-prompt')
    
    const mobileBtnAction = document.getElementById('mobile-btn-action')
    const mobileBtnDrop = document.getElementById('mobile-btn-drop')

    let showWelcomeText = false
    let canDrop = false

    let actionLabel = ''
    let actionColor = ''
    let actionKey = ''
    let showMobileAction = false

    if (isGameActive) {
      if (playerState.isSitting) playerState.hasSatDown = true

      canDrop = playerState.hasCrowbar

      if (playerState.isSitting && playerState.sitType === 'desk') {
        if (playerState.mode === 'fpp') {
          showMobileAction = true; actionKey = 'i'; actionLabel = 'OS'; actionColor = '#ff2a5f';
        }
      } else if (distToGallery < 1.5 && !playerState.isSitting) {
        showMobileAction = true; actionKey = 'f'; actionLabel = 'VIEW'; actionColor = '#ffb703';
      } 

      if (!playerState.hasSatDown) {
        showWelcomeText = true
        setText(welcomeHint, isTouchDevice ? 'OBJECTIVE: Approach the main desk and tap [ E ] to sit.' : 'OBJECTIVE: Approach the main desk and press [ E ] to sit.')
      } else if (playerState.hasSatDown && playerState.hasUsedTerminal && !playerState.hasOpenedDoor) {
        showWelcomeText = true
        setText(welcomeHint, isTouchDevice ? 'OBJECTIVE: Go to the door and tap [ E ] to open it.' : 'OBJECTIVE: Go to the door and press [ E ] to open it.')
      }
    }

    if (welcomeHint) welcomeHint.style.display = showWelcomeText ? 'block' : 'none'
    if (dropPrompt) dropPrompt.style.display = (canDrop && !isTouchDevice) ? 'block' : 'none'

    if (mobileBtnDrop) mobileBtnDrop.style.display = canDrop ? 'flex' : 'none'
    
    if (mobileBtnAction) {
      mobileBtnAction.style.display = showMobileAction ? 'flex' : 'none'
      if (showMobileAction && mobileBtnAction.dataset.key !== actionKey) {
        setText(mobileBtnAction, actionLabel)
        mobileBtnAction.style.borderColor = actionColor
        mobileBtnAction.style.color = actionColor
        mobileBtnAction.style.boxShadow = `0 0 10px ${actionColor}80`
        mobileBtnAction.setAttribute('data-key', actionKey)
      }
    }
  })

  return null
}

function RespawnTrigger({ rigidBodyRef, playerState }) {
  useFrame(() => {
    if (rigidBodyRef.current) {
      try {
        const pos = rigidBodyRef.current.translation()
        if (pos.y < -30) {
          playerState.isSitting = false
          playerState.sitType = null
          rigidBodyRef.current.setTranslation({ x: 0, y: 1.2, z: -4 }, true)
          rigidBodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true)
          rigidBodyRef.current.setAngvel({ x: 0, y: 0, z: 0 }, true)
        }
      } catch (e) {}
    }
  })
  return null
}

export default function App() {
  const [hasLoaded, setHasLoaded] = useState(false) 
  const [isTouchDevice, setIsTouchDevice] = useState(false)
  const [isPortrait, setIsPortrait] = useState(false)
  const [quality, setQuality] = useState(savedGraphics)
  const [panel, setPanel] = useState(null)
  const panelLock = useRef(null)
  const graphics = resolveGraphics(quality, isTouchDevice)
  useEffect(() => {
    try { localStorage.setItem('portfolio.graphics', quality) } catch {}
  }, [quality])

  const [playerState] = useState(createPlayerState)
  const rigidBodyRef = useRef(null)
  const colliderRef = useRef(null)
  const visorRef = useRef(null)
  
  const [isUIOpen, setIsUIOpen] = useState(false)
  const [isGalleryOpen, setIsGalleryOpen] = useState(false) 
  // Before the first pointer capture the scene is playable with the keyboard.
  const [isLocked, setIsLocked] = useState(null)
  const [photo, setPhoto] = useState(null)
  const gallery = useRef([])
  const [photoError, setPhotoError] = useState(false)
  useEffect(() => () => gallery.current.forEach(item => URL.revokeObjectURL(item.url)), [])
  useEffect(() => {
    if (!hasLoaded || isUIOpen || isGalleryOpen || photo || panel) return
    let live = true
    async function enter(e) {
      if (e.code !== 'KeyP' || e.repeat || e.ctrlKey || e.metaKey || e.altKey ||
          e.target.closest?.('input,textarea,select,[contenteditable=true],#THE-MISSING-OS')) return
      e.preventDefault()
      try {
        const tools = await import('./components/PhotoMode.jsx')
        if (!live || playerState.photo) return
        const lock = document.pointerLockElement
        const session = tools.createSession(playerState.isSitting)
        playerState.photo = session
        if (lock) document.exitPointerLock()
        setPhotoError(false)
        setPhoto({ ...tools, session, lock, previous: isLocked })
      } catch {
        setPhotoError(true)
      }
    }
    window.addEventListener('keydown', enter)
    return () => { live = false; window.removeEventListener('keydown', enter) }
  }, [hasLoaded, isUIOpen, isGalleryOpen, photo, panel, isLocked, playerState])

  function openPanel(page) {
    if (!hasLoaded || isUIOpen || isGalleryOpen || photo || panel) return
    panelLock.current = isLocked
    if (document.pointerLockElement) document.exitPointerLock()
    Object.assign(playerState.moveVector,{x:0,y:0})
    Object.assign(playerState.touchLookDelta,{x:0,y:0})
    setPanel(page)
  }

  function closePanel() {
    setPanel(null)
    setIsLocked(panelLock.current === true ? null : panelLock.current)
  }

  useEffect(() => {
    const shortcut = e => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey ||
        e.target.closest?.('input,textarea,select,[contenteditable=true]')) return
      if (e.code === 'KeyK') openPanel('projects')
      if (e.code === 'KeyO') openPanel('graphics')
    }
    window.addEventListener('keydown',shortcut)
    return () => window.removeEventListener('keydown',shortcut)
  }, [hasLoaded, isUIOpen, isGalleryOpen, photo, panel, isLocked, playerState])

  function exitPhoto() {
    playerState.photo = null
    setPhoto(null)
    setIsLocked(photo.lock ? null : photo.previous)
    if (photo.lock) {
      // Browsers may require another click after Escape.
      try { photo.lock.requestPointerLock()?.catch(() => setIsLocked(null)) } catch { setIsLocked(null) }
    }
  }

  const [showCameraHint, setShowCameraHint] = useState(false)

  useEffect(() => {
    const checkTouchAndOrientation = () => {
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0
      setIsTouchDevice(hasTouch)
      setIsPortrait(window.innerHeight > window.innerWidth)
    }

    checkTouchAndOrientation() 
    window.addEventListener('resize', checkTouchAndOrientation)
    window.addEventListener('orientationchange', checkTouchAndOrientation)
    return () => {
      window.removeEventListener('resize', checkTouchAndOrientation)
      window.removeEventListener('orientationchange', checkTouchAndOrientation)
    }
  }, [])

  useEffect(() => {

    const onChange = () => {
      if (!('ontouchstart' in window)) {
        setIsLocked(!!document.pointerLockElement)
      } else {
        setIsLocked(true) 
      }
    }
    document.addEventListener('pointerlockchange', onChange)
    return () => document.removeEventListener('pointerlockchange', onChange)
  }, [])

  useEffect(() => {
    let timer;
    if (isUIOpen && !isLocked) {
      setShowCameraHint(true) 
      timer = setTimeout(() => setShowCameraHint(false), 10000)
    } else {
      setShowCameraHint(false) 
    }
    return () => clearTimeout(timer)
  }, [isUIOpen, isLocked])

  useEffect(() => {
    const handleEsc = (e) => {
      if (playerState.photo || panel) return
      if (e.key === 'Escape' && hasLoaded && isLocked === null && !isUIOpen && !isGalleryOpen) setIsLocked(false)
      if (e.key === 'Escape') setIsGalleryOpen(false)
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [hasLoaded, isLocked, isUIOpen, isGalleryOpen, panel])

  useEffect(() => {
    if (hasLoaded && !isUIOpen && !panel) return
    // Ignore shortcuts even while the desktop itself (outside an input) has focus.
    const shield = e => {
      if (!e.target.closest?.('#THE-MISSING-OS,.portfolio-panel')) e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', shield, true)
    return () => window.removeEventListener('keydown', shield, true)
  }, [isUIOpen, hasLoaded, panel])

  const rotate = isTouchDevice && isPortrait && hasLoaded
  const {audio,enabled:audioEnabled,toggle:toggleAudio}=useSuitAudio(hasLoaded && !photo && !panel && !isUIOpen &&
    !isGalleryOpen && !rotate && (isTouchDevice || isLocked!==false))
  const orientationHint = rotate && (
      <div style={{ position: 'absolute', inset: 0, zIndex: 2147483647, boxSizing: 'border-box', width: '100%', height: '100%', backgroundColor: '#050403', color: '#00ffcc', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: '"Sarpanch", monospace', textAlign: 'center', padding: '20px', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: 'linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.4) 50%)', backgroundSize: '100% 4px', pointerEvents: 'none' }} />
        
        <div style={{ zIndex: 2, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{
            width: '50px', height: '80px', border: '3px solid #00ffcc', borderRadius: '8px', marginBottom: '30px',
            position: 'relative', animation: 'rotatePhone 2s infinite ease-in-out',
            display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 15px rgba(0,255,204,0.3)'
          }}>
            <div style={{ width: '20px', height: '3px', backgroundColor: '#00ffcc', position: 'absolute', bottom: '6px', borderRadius: '2px' }} />
          </div>
          
          <h2 style={{ letterSpacing: '3px', margin: '0 0 10px 0', fontSize: '1.8rem', textShadow: '0 0 10px rgba(0,255,204,0.5)' }}>ORIENTATION LOCK</h2>
          <p style={{ color: '#888', fontSize: '0.9rem', letterSpacing: '1px', maxWidth: '80%', lineHeight: '1.5' }}>
            CRITICAL: LANDSCAPE MODE REQUIRED FOR NEURAL LINK.
          </p>
        </div>

        <style>{`
          @keyframes rotatePhone {
            0% { transform: rotate(0deg); }
            40% { transform: rotate(-90deg); }
            60% { transform: rotate(-90deg); }
            100% { transform: rotate(0deg); }
          }
        `}</style>
      </div>
    )

  const cleanPromptStyle = {
    position: 'absolute', bottom: isTouchDevice ? '10%' : '15%', left: '50%', transform: 'translateX(-50%)', 
    color: '#ffffff', fontFamily: 'sans-serif', fontWeight: 'bold', fontSize: isTouchDevice ? '0.85rem' : '1.2rem', 
    backgroundColor: 'rgba(0,0,0,0.85)', padding: isTouchDevice ? '8px 16px' : '10px 24px', border: '2px solid #ffffff', 
    borderRadius: '8px', display: 'none', zIndex: 100, pointerEvents: 'none', boxShadow: '0 4px 10px rgba(0,0,0,0.5)',
    textAlign: 'center', whiteSpace: 'nowrap'
  }

  return (
    <div className="portfolio-viewport">
      
      {photo && <photo.Panel session={photo.session} gallery={gallery.current} exit={exitPhoto}/>}
      {panel && <Suspense fallback={<div className="scene-shortcuts"><button onClick={closePanel}>Opening… Cancel</button></div>}>
        <QuickAccess key={panel} page={panel} close={closePanel} quality={quality} setQuality={setQuality}/>
      </Suspense>}
      {photoError && <div role="alert" style={{position:'absolute', zIndex:2000, color:'white'}}>Photo Mode unavailable. Press P to retry.</div>}
      <div hidden={!!photo}>
      {orientationHint}
      {isTouchDevice && hasLoaded && <MobileFullscreen />}
      {!hasLoaded && <LoadingProgress />}
      {hasLoaded && !isUIOpen && !isGalleryOpen && !panel && <div className="scene-shortcuts" onClick={e => e.stopPropagation()}>
        <button onClick={() => openPanel('projects')}>Quick access <kbd>[K]</kbd></button>
        <button onClick={() => openPanel('graphics')}>Graphics <kbd>[O]</kbd></button>
        <button aria-pressed={audioEnabled} onClick={toggleAudio}>Audio {audioEnabled?'on':'off'} <kbd>[M]</kbd></button>
      </div>}

      {isTouchDevice && !isPortrait && hasLoaded && !isUIOpen && !isGalleryOpen && !panel && (
        <MobileGamepad playerState={playerState} />
      )}
      
      {isGalleryOpen && (!isLocked || isTouchDevice) && (
        <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(5, 4, 3, 0.97)', zIndex: 99999, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <h2 style={{ color: '#ffb703', fontFamily: '"Sarpanch", monospace', fontSize: '1.8rem', marginTop: '20px', marginBottom: '10px', letterSpacing: '2px', flexShrink: 0 }}>ARCHIVED MEMORIES</h2>
          
          <div style={{ 
            display: 'flex', gap: '20px', alignItems: 'center', overflowX: 'auto', 
            width: '90vw', maxWidth: '1000px', padding: '10px 0', marginBottom: '20px',
            scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch' 
          }}>
            {[ '/india-today-intern.jpg', '/moon-texture.jpg', '/earth-texture.jpg' ].map((src, i) => (
              <div key={i} style={{ 
                flex: '0 0 auto', scrollSnapAlign: 'center', padding: '10px', 
                backgroundColor: '#111', border: '1px solid #333', boxShadow: '0 10px 30px rgba(0,0,0,0.8)',
                margin: 'auto'
              }}>
                <img src={src} style={{ width: 'auto', height: '55vh', minHeight: '200px', objectFit: 'contain' }} alt={`Gallery ${i}`} />
              </div>
            ))}
          </div>

          <button 
            onClick={() => setIsGalleryOpen(false)} 
            style={{ padding: '10px 30px', backgroundColor: 'transparent', color: '#ff2a5f', border: '2px solid #ff2a5f', fontFamily: 'monospace', fontSize: '1.2rem', cursor: 'pointer', transition: 'all 0.2s', flexShrink: 0, marginBottom: '20px' }}
            onMouseOver={(e) => e.target.style.backgroundColor = 'rgba(255, 42, 95, 0.1)'}
            onMouseOut={(e) => e.target.style.backgroundColor = 'transparent'}
          >
            [ ESC ] CLOSE GALLERY
          </button>
        </div>
      )}

      {isUIOpen && !isLocked && !isTouchDevice && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 2147483647 }}>
          <UserCursor name="प्रत्युष" color="#ffffff" size={28} />
        </div>
      )}

      {isUIOpen && !isLocked && !isTouchDevice && showCameraHint && (
        <div style={{ position: 'absolute', top: '8%', left: '50%', transform: 'translateX(-50%)', color: '#ff2a5f', fontFamily: 'monospace', fontSize: '1rem', backgroundColor: 'rgba(0,0,0,0.85)', padding: '10px 20px', border: '1px solid #ff2a5f', borderRadius: '4px', zIndex: 100, pointerEvents: 'none', boxShadow: '0 0 10px rgba(255, 42, 95, 0.3)', animation: 'pulse 2s infinite', textAlign: 'center' }}>
          Click outside the screen to move the camera <br/>
          <span style={{ fontSize: '0.85rem', color: '#888' }}>Press [ ESC ] anytime to unlock cursor</span>
        </div>
      )}

      {(isUIOpen || isGalleryOpen) && isLocked && !isTouchDevice && (
        <div style={{ position: 'absolute', bottom: '15%', left: '50%', transform: 'translateX(-50%)', color: '#00ffcc', fontFamily: 'monospace', fontSize: '1.2rem', backgroundColor: 'rgba(0,0,0,0.85)', padding: '10px 20px', border: '1px solid #00ffcc', borderRadius: '4px', zIndex: 100, pointerEvents: 'none', boxShadow: '0 0 10px rgba(0, 255, 204, 0.3)', animation: 'pulse 1.5s infinite' }}>
          PRESS [ ESC ] TO UNLOCK CURSOR
        </div>
      )}
      
      {!isUIOpen && !isGalleryOpen && (
        <div id="interact-prompt" style={cleanPromptStyle}>
          [ I ] INTERACT WITH TERMINAL
        </div>
      )}

      {!isUIOpen && !isGalleryOpen && !isTouchDevice && (
        <div id="gallery-prompt" style={cleanPromptStyle}>
          [ F ] VIEW GALLERY
        </div>
      )}

      <div id="welcome-hint" style={{...cleanPromptStyle, display: 'none', borderColor: '#00ffcc', color: '#00ffcc', animation: 'pulse 2s infinite', top: '10%', bottom: 'auto'}}>
        OBJECTIVE: Approach the main desk and press [ E ] to sit.
      </div>

      <div id="warning-message" style={{ ...cleanPromptStyle, top: '20%', bottom: 'auto', color: '#ff4444', borderColor: '#ff4444' }}>
        {isTouchDevice ? 'TAP [ E ] TO STAND UP FIRST' : 'PRESS [ E ] TO STAND UP FIRST'}
      </div>

      {!isTouchDevice && (
        <div id="drop-prompt" style={{ ...cleanPromptStyle, right: '5%', left: 'auto', transform: 'none' }}>
          [ G ] DROP CROWBAR
        </div>
      )}

      {isLocked && !isUIOpen && !isGalleryOpen && !isTouchDevice && (
        <div style={{ position: 'absolute', bottom: '20px', right: '20px', color: 'rgba(255, 255, 255, 0.4)', fontFamily: 'monospace', fontSize: '0.85rem', zIndex: 50, pointerEvents: 'none' }}>
          [ P ] Photo Mode　 [ ESC ] Controls Menu
        </div>
      )}

      {!isTouchDevice && isLocked === false && !isUIOpen && !isGalleryOpen && !panel && hasLoaded && (
        <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0, 0, 0, 0.85)', zIndex: 90, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#fff', fontFamily: 'monospace', pointerEvents: 'none' }}>
          <h2 style={{ color: '#00ffcc', letterSpacing: '2px', marginBottom: '40px', fontSize: '2rem' }}>SYSTEM CONTROLS</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px 40px', textTransform: 'uppercase', fontSize: '1.1rem' }}>
            <div style={{ textAlign: 'right', color: '#888' }}>[ W, A, S, D ]</div><div>Move</div>
            <div style={{ textAlign: 'right', color: '#888' }}>[ Mouse ]</div><div>Look Around</div>
            <div style={{ textAlign: 'right', color: '#888' }}>[ Shift ]</div><div>Crouch / Sneak</div>
            <div style={{ textAlign: 'right', color: '#888' }}>[ Space ]</div><div>Jump</div>
            <div style={{ textAlign: 'right', color: '#888' }}>[ V ]</div><div>Toggle Camera (FPP / TPP)</div>
            <div style={{ textAlign: 'right', color: '#888' }}>[ E ]</div><div>Sit / Stand / Open</div>
            <div style={{ textAlign: 'right', color: '#888' }}>[ I ]</div><div>Access Terminal</div>
            <div style={{ textAlign: 'right', color: '#888' }}>[ F ]</div><div>View Gallery</div>
            <div style={{ textAlign: 'right', color: '#888' }}>[ P ]</div><div>Photo Mode</div>
            <div style={{ textAlign: 'right', color: '#888' }}>[ ESC ]</div><div>Pause / Release Mouse</div>
          </div>
          <div style={{ marginTop: '60px', color: '#ff2a5f', fontSize: '1.2rem', animation: 'pulse 1.5s infinite' }}>CLICK ANYWHERE TO RESUME</div>
        </div>
      )}

      </div>
      <div ref={visorRef} className="helmet-visor" hidden aria-hidden="true" />
      <Canvas onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', fail, { once: true })} shadows={graphics.shadowSize > 0} dpr={graphics.dpr} camera={{ fov: 75, near: 0.1, far: 2000 }}>
        <color attach="background" args={['#000000']} />
        
        <Suspense fallback={null}>
          <Environment preset="city" />

          <UIManager playing={hasLoaded && isLocked !== false && !isGalleryOpen && !panel} playerState={playerState} setIsUIOpen={setIsUIOpen} setIsGalleryOpen={setIsGalleryOpen} isUIOpen={isUIOpen} isTouchDevice={isTouchDevice} />
          
          <SkyboxModel />
          <Earth playerState={playerState} />
          <Sun playerState={playerState} />
          
          <AdaptiveDpr pixelated />
          <AdaptiveEvents />
          
          <ambientLight intensity={1.5} />
          <pointLight position={[0, 2.6, 0]} intensity={2} />
          <Sunlight key={graphics.shadowSize} direction={sunlight} playerState={playerState} shadowSize={graphics.shadowSize}/>

          <Physics gravity={[0, -9.81, 0]} paused={!!photo || !!panel || rotate || !hasLoaded || isUIOpen || isGalleryOpen || (isLocked === false && !isTouchDevice)}>
            
            {!hasLoaded && <FirstFrame start={() => setHasLoaded(true)} />}
            <LunarSurface playerState={playerState} audio={audio} />
            <Chandrayaan playerState={playerState} />
            <RoomWall />
            
            <RespawnTrigger rigidBodyRef={rigidBodyRef} playerState={playerState} />
            <CreditsWhiteboard />
            <Room photo={!!photo} playerState={playerState} isUIOpen={isUIOpen} closeUI={() => setIsUIOpen(false)} />
            <InteractiveChair photo={!!photo} playerState={playerState} rigidBodyRef={rigidBodyRef} />
            <InteractiveSofa photo={!!photo} playerState={playerState} rigidBodyRef={rigidBodyRef} />
            
            <InteractiveCrowbar photo={!!photo} playerState={playerState} />
            
            <Player playerState={playerState} rigidBodyRef={rigidBodyRef} colliderRef={colliderRef} />
            <CameraRig playerState={playerState} rigidBodyRef={rigidBodyRef} photo={!!photo || !!panel}
              visorRef={visorRef} helmetEnabled={hasLoaded && !photo && !panel && !isUIOpen && !isGalleryOpen && !rotate}/>
            {photo && <photo.Viewfinder session={photo.session} playerState={playerState} body={rigidBodyRef}/>}
          </Physics>
        </Suspense>
      </Canvas>
    </div>
  )
}

useTexture.preload('/earth-texture.jpg')
useTexture.preload('/moon-texture.jpg')
useTexture.preload('/india-today-intern.jpg')
useGLTF.preload('/skybox_of_constellations/scene.gltf')
useGLTF.preload('/whiteboard/scene.gltf')
