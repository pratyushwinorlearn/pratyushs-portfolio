import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import { groundHeight } from '../utils/lunarTerrain.js'
import { landingSite } from '../utils/pragyanRoute.js'

export default function Sunlight({direction, playerState}) {
  const light = useRef()
  const target = useMemo(()=>new Vector3(),[])
  const offset = useMemo(()=>new Vector3(...direction),[direction])
  const site = useMemo(()=>new Vector3(landingSite.x,groundHeight(landingSite.x,landingSite.z),landingSite.z),[])
  const touch = typeof window !== 'undefined' && navigator.maxTouchPoints > 0
  const mapSize = touch ? 1024 : 2048

  useFrame(()=>{
    const sun = light.current
    if (!sun) return
    const player = playerState.position
    const view = playerState.photo?.camera?.position ?? player
    target.copy(player)
    const separation = Math.hypot(player.x-site.x,player.z-site.z)
    const nearSite = Math.hypot(view.x-site.x,view.z-site.z)<20
    let radius = 10
    if (separation < 26) {
      target.lerp(site,.5)
      radius = Math.max(10,separation*.6+6)
    } else if (nearSite) {
      target.copy(site)
    }

    // Stabilize the shadow projection on a texel grid while the player moves.
    const texel = 2*radius/mapSize
    target.x = Math.round(target.x/texel)*texel
    target.z = Math.round(target.z/texel)*texel
    sun.target.position.copy(target)
    sun.target.updateMatrixWorld()
    sun.position.copy(target).add(offset)
    const camera = sun.shadow.camera
    if (camera.right !== radius) {
      camera.left = camera.bottom = -radius
      camera.right = camera.top = radius
      camera.updateProjectionMatrix()
    }
  })

  return <directionalLight ref={light} position={direction} intensity={1.5} castShadow
    shadow-mapSize={[mapSize,mapSize]} shadow-normalBias={.014} shadow-bias={-.0001}
    shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10}
    shadow-camera-near={80} shadow-camera-far={170} />
}
