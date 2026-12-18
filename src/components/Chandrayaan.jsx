import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody, useRapier } from '@react-three/rapier'
import { mergeBufferGeometries } from 'three-stdlib'
import * as THREE from 'three'
import { groundHeight, seededRandom } from '../utils/lunarTerrain.js'
import { PRAGYAN_SPEED, pragyanRoute, routeLength } from '../utils/pragyanRoute.js'

function texture(size, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  paint(canvas.getContext('2d'))
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

const foil = texture(128, ctx => {
  const rng = seededRandom(232023)
  ctx.fillStyle = '#a7772f'
  ctx.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 740; i++) {
    ctx.strokeStyle = rng() < .5 ? '#fff0af29' : '#36270136'
    const x = rng()*128, y = rng()*128, w = 2+rng()*18
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x+w, y+5*rng())
    ctx.lineTo(x+.4*w, y+1)
    ctx.stroke()
  }
})

const cells = texture(128, ctx => {
  ctx.fillStyle = '#344358'
  ctx.fillRect(0, 0, 128, 128)
  for (let y = 2; y < 125; y += 9) for (let x = 2; x < 125; x += 8) {
    ctx.fillStyle = (x+y)%5 < 2 ? '#172c60' : '#243871'
    ctx.fillRect(x, y, 7, 8)
    ctx.fillStyle = '#6e8bb0'
    ctx.fillRect(x+5, y, .5, 7)
  }
})

const materials = {
  gold: new THREE.MeshStandardMaterial({map:foil, roughness:.66, metalness:.44, envMapIntensity:.48}),
  silver: new THREE.MeshStandardMaterial({color:'#9eacb7', roughness:.55, metalness:.61, envMapIntensity:.45}),
  frame: new THREE.MeshStandardMaterial({color:'#34363b', roughness:.87}),
  iron: new THREE.MeshStandardMaterial({color:'#181d24', roughness:.83, metalness:.28}),
  blue: new THREE.MeshStandardMaterial({map:cells, roughness:.52, metalness:.23, envMapIntensity:.2}),
  white: new THREE.MeshStandardMaterial({color:'#e4e6dd', roughness:.8})
}

function assembly(build) {
  const parts = new Map()
  const add = (mat, geometry) => {
    if (!parts.has(mat)) parts.set(mat, [])
    parts.get(mat).push(geometry)
  }
  const box = (mat, w, h, d, x, y, z, rx = 0, ry = 0) => {
    add(mat, new THREE.BoxGeometry(w,h,d).rotateX(rx).rotateY(ry).translate(x,y,z))
  }
  const rod = (mat, start, end, radius, endRadius = radius, sides = 16) => {
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end)
    const diff = b.clone().sub(a)
    const q = new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP,diff.clone().normalize())
    add(mat, new THREE.CylinderGeometry(endRadius,radius,diff.length(),sides)
      .applyQuaternion(q).translate(...a.lerp(b,.5)))
  }
  build({add, box, rod})
  return [...parts].map(([mat, pieces]) => {
    const geometry = mergeBufferGeometries(pieces)
    pieces.forEach(piece => piece.dispose())
    return {mat, geometry}
  })
}

function Parts({model}) {
  return model.map(({mat,geometry}) => <mesh key={mat} geometry={geometry} material={materials[mat]} castShadow receiveShadow />)
}

const site = {x:-4.2, z:13.45, yaw:2.43}
const floor = groundHeight(site.x,site.z)
const lightTarget = new THREE.Object3D()
lightTarget.position.set(site.x, floor, site.z-2)
function heightAt(x,z) {
  const c = Math.cos(site.yaw), s = Math.sin(site.yaw)
  return groundHeight(site.x+c*x+s*z, site.z-s*x+c*z) - floor
}
const lander = assembly(({add,box,rod}) => {
  box('gold',1.92,1.15,1.7,0,1.38,0)
  box('silver',2.02,.10,1.82,0,.81,0)
  box('gold',2.08,.073,1.83,0,2,0)
  add('gold', new THREE.SphereGeometry(.39,48,24,0,2*Math.PI,0,Math.PI/2).translate(0,2.04,-.17))
  for(const x of [-1,1]) {
    box('blue',1.39,.99,.055, x*.98,1.37,-.028,0,Math.PI/2)
    box('silver',.09,.11,1.48,x*.92,2.02,0)
    for(const z of [-1,1]) {
      const fx=x*1.53, fz=z*1.32
      const fy=heightAt(fx,fz)
      rod('iron',[fx,fy-.008,fz],[fx,fy+.062,fz],.19,.19,32)
      rod('silver',[fx,fy+.062,fz],[fx,fy+.107,fz],.177,.106,32)
      rod('gold',[fx,fy+.08,fz],[x*.84,1.56,z*.7],.056,.076)
      rod('frame',[x*.88,1.46,z*.74],[x*1.02,1.14,z*.86],.082,.062)
      rod('silver',[fx,fy+.15,fz],[x*.50,.84,z*.72],.038)
      rod('silver',[fx,fy+.19,fz],[x*.82,.86,z*.40],.037)
      rod('iron',[x*.59,.49,z*.55],[x*.59,.82,z*.55],.18,.071,28)
      add('frame',new THREE.TorusGeometry(.171,.012,8,32).rotateX(Math.PI/2).translate(x*.59,.49,z*.55))
      rod('silver',[x*.45,2.02,z*.57],[x*.29,2.61,z*.32],.016)
      for(let i=0;i<5;i++){
        rod('silver',[x*(.37+i*.125),2.038,z*.82],[x*(.37+i*.125),2.075,z*.82],.012)
      }
    }
    rod('silver',[x*.29,2.61,-.32],[x*.29,2.61,.32],.016)
  }
  rod('silver',[-.29,2.61,-.32],[.29,2.61,-.32],.016)
  rod('silver',[-.29,2.61,.32],[.29,2.61,.32],.016)
  rod('silver',[.67,2.03,.5],[.67,2.74,.5],.018)
  rod('silver',[.56,2.65,.5],[.78,2.65,.5],.012)
  box('frame',.68,.48,.045,0,1.11,.865)
  box('white',.25,.10,.052,-.60,1.85,.866)
  box('blue',.52,.65,.041,-.63,1.4,.9,-.13)
  for(let y of [1.16,1.29,1.42,1.55]){
    box('frame',.22,.035,.047,.65,y,.874)
  }
  box('iron',.13,.11,.13,.63,1.66,.88)
  rod('silver',[-.7,2.02,.41],[-.72,2.27,.47],.027)
  const dish = new THREE.LatheGeometry([[0,0],[.065,.007],[.12,.021],[.16,.047],[.18,.067]]
    .map(([r,y])=>new THREE.Vector2(r,y)),48)
  add('silver',dish.rotateX(1.06).translate(-.72,2.28,.47))
  rod('gold',[-.72,2.28,.47],[-.72,2.37,.61],.019,.012,20)
  const top = .88, end = 3.2, lip = heightAt(0,end)+.045
  const ramp = new THREE.Vector3(0,lip-top,end-.89)
  const angle = Math.atan2(top-lip,end-.89)
  const mid = (end+.89)/2
  box('frame',.68,.055,ramp.length(),0,(top+lip)/2,mid,angle)
  for(const x of [-.29,.29]) rod('silver',[x,top+.045,.89],[x,lip+.045,end],.027)
  for(let i=1;i<=12;i++) {
    const f=i/13
    box('silver',.54,.019,.038,0,THREE.MathUtils.lerp(top,lip,f)+.035,THREE.MathUtils.lerp(.89,end,f),angle)
  }
})

const rover = assembly(({add,box,rod})=>{
  box('gold',.56,.22,.74,0,.23,0)
  box('silver',.58,.038,.75,0,.354,0)
  box('silver',.66,.56,.038,0,.58,-.274,-.31)
  box('blue',.619,.52,.042,0,.58,-.272,-.31)
  for (const x of [-.24,.24]) {
    rod('silver',[x,.32,-.27],[x,.55,-.265],.017)
    rod('frame',[x-.031,.36,-.267],[x+.031,.36,-.267],.032)
    box('iron',.089,.082,.088,x,.39,.333)
    box('silver',.062,.050,.019,x,.397,.386)
    rod('iron',[x,.397,.38],[x,.397,.409],.022,.019,24)
    add('blue',new THREE.SphereGeometry(.016,16,8,0,2*Math.PI,0,Math.PI/2)
      .rotateX(Math.PI/2).translate(x,.397,.403))
    for(let i=0;i<5;i++)
      box('frame',.014,.055,.022,Math.sign(x)*.284,.225,i*.087-.15)
  }
  rod('silver',[.1,.36,-.2],[.26,.71,-.24],.009)
  box('iron',.11,.094,.067,0,.26,.393)
})

const wheelRadius=.113
const wheel = assembly(({add,rod})=>{
  add('iron',new THREE.TorusGeometry(.086,.023,16,48).rotateY(Math.PI/2))
  for(const x of [-.024,.024]){
    add('frame',new THREE.TorusGeometry(.080,.007,8,48).rotateY(Math.PI/2).translate(x,0,0))
  }
  for(let i=0;i<20;i++){
    const a = i*Math.PI/10
    add('iron',new THREE.BoxGeometry(.053,.018,.019)
      .rotateY((i%2 ? 1 : -1)*.24).translate(0,.104,0).rotateX(a))
  }
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3
    rod('silver',[0,0,0],[0,.085*Math.cos(a),.085*Math.sin(a)],.008)
  }
  rod('frame',[-.032,0,0],[.032,0,0],.027)
  for(const x of [-1,1])rod('silver',[x*.03,0,0],[x*.048,0,0],.017,.012,20)
})

const wheelPositions = [-.265,.265].flatMap(x=>[-.344,0,.344].map(z=>[x,z]))
const suspension = assembly(({rod}) => {
  for(const x of [-.265,.265]){
    rod('silver',[x,0,-.344],[x,.107,-.145],.014)
    rod('frame',[x,.107,-.145],[x,0,0],.014)
    rod('frame',[x,.13,-.03],[x,0,.344],.017)
  }
})

function Pragyan() {
  const base = useRef(), chassis = useRef(), wheelRefs = useRef([])
  const distance = useRef(.65)
  const {isPaused} = useRapier()
  const start = pragyanRoute.getPointAt(distance.current/routeLength)
  const scratch = useRef(null)
  scratch.current ??= [new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()]

  useFrame((_,delta) => {
    if (!isPaused && delta < 1) distance.current += delta*PRAGYAN_SPEED
    const d = distance.current % routeLength
    const [p, before, after] = scratch.current
    pragyanRoute.getPointAt(d/routeLength,p)
    pragyanRoute.getPointAt((d+routeLength-.12)%routeLength/routeLength,before)
    pragyanRoute.getPointAt((d+.12)%routeLength/routeLength,after)
    const yaw = Math.atan2(after.x-before.x,after.z-before.z)
    base.current.position.set(p.x,0,p.z)
    base.current.rotation.y = yaw
    const c=Math.cos(yaw), s=Math.sin(yaw)
    let sum=0, across=0, along=0
    wheelPositions.forEach(([x,z],i) => {
      const y=groundHeight(p.x+c*x+s*z,p.z-s*x+c*z)+wheelRadius
      const wheelGroup=wheelRefs.current[i]
      wheelGroup.position.y=y
      wheelGroup.rotation.x=distance.current/wheelRadius
      sum+=y
      across+=i<3 ? -y : y
      along+=Math.sign(z)*y
    })
    chassis.current.position.y=sum/6
    chassis.current.rotation.set(-Math.atan2(along/2,.688),0,Math.atan2(across/3,.53))
  })

  return <group ref={base} name="Pragyan" position={[start.x,0,start.z]}>
    <group ref={chassis} position={[0,start.y+wheelRadius,0]}>
      <Parts model={rover}/>
      <Parts model={suspension}/>
    </group>
    {wheelPositions.map(([x,z],i)=><group key={i} ref={node=>{wheelRefs.current[i]=node}} position={[x,start.y+wheelRadius,z]}>
      <Parts model={wheel}/>
    </group>)}
  </group>
}

export default function Chandrayaan({sunlight}) {
  return <>
    {/* Offset the light and target together to keep the visible Sun's direction. */}
    <primitive object={lightTarget}/>
    <directionalLight target={lightTarget} intensity={1.5} castShadow
      position={sunlight.map((v,i)=>v+lightTarget.position.getComponent(i))}
      shadow-mapSize={[1024,1024]} shadow-normalBias={.018} shadow-bias={-.00012}
      shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9}
      shadow-camera-near={109} shadow-camera-far={137}/>
    <group name="Vikram" position={[site.x,floor,site.z]} rotation-y={site.yaw}>
      <Parts model={lander}/>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider position={[0,1.38,0]} args={[.96,.58,.85]}/>
      </RigidBody>
    </group>
    <Pragyan/>
  </>
}
