import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody, useRapier } from '@react-three/rapier'
import { mergeBufferGeometries, SimplexNoise } from 'three-stdlib'
import * as THREE from 'three'
import { groundHeight, seededRandom } from '../utils/lunarTerrain.js'
import { landingSite as site, PRAGYAN_SPEED, pragyanRoute, routeLength } from '../utils/pragyanRoute.js'

function texture(size, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  paint(canvas.getContext('2d'))
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

const foil = texture(256, ctx => {
  const rng = seededRandom(232023)
  ctx.fillStyle = '#d0a849'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 850; i++) {
    ctx.strokeStyle = rng() < .5 ? '#fff4b025' : '#60400120'
    const x = rng()*256, y = rng()*256, w = 2+rng()*20
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x+w, y+5*rng())
    ctx.lineTo(x+.4*w, y+1)
    ctx.stroke()
  }
})

const cells = texture(128, ctx => {
  ctx.fillStyle = '#353d45'
  ctx.fillRect(0, 0, 128, 128)
  for (let y = 2; y < 125; y += 9) for (let x = 2; x < 125; x += 8) {
    ctx.fillStyle = (x+y)%5 < 2 ? '#151922' : '#212936'
    ctx.fillRect(x, y, 7, 8)
    ctx.fillStyle = '#718091'
    ctx.fillRect(x+5, y, .5, 7)
  }
})

const materials = {
  gold: new THREE.MeshStandardMaterial({map:foil, roughness:.38, metalness:.79, envMapIntensity:.65, flatShading:true}),
  silver: new THREE.MeshStandardMaterial({color:'#9eacb7', roughness:.55, metalness:.61, envMapIntensity:.45}),
  frame: new THREE.MeshStandardMaterial({color:'#34363b', roughness:.87}),
  iron: new THREE.MeshStandardMaterial({color:'#181d24', roughness:.83, metalness:.28}),
  blue: new THREE.MeshStandardMaterial({map:cells, roughness:.52, metalness:.23, envMapIntensity:.2}),
  white: new THREE.MeshStandardMaterial({color:'#e4e6dd', roughness:.8}),
  lens: new THREE.MeshStandardMaterial({color:'#253631', roughness:.19, metalness:.45})
}

const wrinkle = new SimplexNoise({random: seededRandom(3018)})
function blanket(w, h, d, phase) {
  const segments = size => Math.max(1,Math.ceil(size/.028))
  const geometry = new THREE.BoxGeometry(w,h,d,segments(w),segments(h),segments(d))
  const {position, normal} = geometry.attributes
  const depth = Math.min(.036,Math.min(w,h,d)*.55)
  // Let adjacent faces meet at the seams while the faces buckle between their edges.
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i)
    const nx=normal.getX(i), ny=normal.getY(i), nz=normal.getZ(i)
    const seam=Math.min(nx ? 1 : w/2-Math.abs(x),ny ? 1 : h/2-Math.abs(y),nz ? 1 : d/2-Math.abs(z))
    const fold = wrinkle.noise4d(x*19+y*8+phase,y*5,z*13+x*4,.8)
    const crimp = wrinkle.noise4d(x*33-y*12,y*27+phase,z*29,.3)
    const ridge = Math.max(0,1-Math.abs(fold)/.75)
    const relief = depth*THREE.MathUtils.smoothstep(seam,0,.045)*
      (.70*ridge**2+.24*crimp-.29)
    position.setXYZ(i,x+nx*relief,y+ny*relief,z+nz*relief)
  }
  geometry.computeVertexNormals()
  return geometry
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
  const wrap = (w,h,d,x,y,z,rx=0,ry=0) =>
    add('gold',blanket(w,h,d,x*13+z*7).rotateX(rx).rotateY(ry).translate(x,y,z))
  const rod = (mat, start, end, radius, endRadius = radius, sides = 16) => {
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end)
    const diff = b.clone().sub(a)
    const q = new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP,diff.clone().normalize())
    add(mat, new THREE.CylinderGeometry(endRadius,radius,diff.length(),sides)
      .applyQuaternion(q).translate(...a.lerp(b,.5)))
  }
  const cable = (mat, points, radius=.006) => {
    const path = new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)))
    add(mat,new THREE.TubeGeometry(path,24,radius,8))
  }
  build({add, box, rod, wrap, cable})
  return [...parts].map(([mat, pieces]) => {
    const geometry = mergeBufferGeometries(pieces)
    pieces.forEach(piece => piece.dispose())
    return {mat, geometry}
  })
}

function Parts({model}) {
  return model.map(({mat,geometry}) => <mesh key={mat} geometry={geometry} material={materials[mat]} castShadow receiveShadow />)
}

const floor = groundHeight(site.x,site.z)
function heightAt(x,z) {
  const c = Math.cos(site.yaw), s = Math.sin(site.yaw)
  return groundHeight(site.x+c*x+s*z, site.z-s*x+c*z) - floor
}
const lander = assembly(({add,box,rod,wrap,cable}) => {
  box('frame',1.87,1.16,1.58,0,1.39,-.05)
  wrap(1.97,.073,1.83,0,2.003,0)
  wrap(1.84,1.11,.14,0,1.39,-.877)
  wrap(1.05,1.05,.112,0,1.44,.812)
  wrap(1.72,.39,1.41,0,.69,-.05)
  box('white',1.95,.091,1.78,0,.828,0)
  box('silver',1.85,.035,1.72,0,.765,0)
  const dome = new THREE.SphereGeometry(.43,56,32,0,2*Math.PI,0,Math.PI/2)
  const skin = dome.attributes.position
  for (let i=0;i<skin.count;i++) {
    const x=skin.getX(i), y=skin.getY(i), z=skin.getZ(i)
    const ripple=1+.04*wrinkle.noise4d(x*31,y*19,z*29,0)*Math.min(1,10*y)
    skin.setXYZ(i,x*ripple,y*ripple,z*ripple)
  }
  dome.computeVertexNormals()
  add('gold',dome.scale(1.22,1.17,1.10).translate(.12,2.045,-.27))
  add('silver',new THREE.TorusGeometry(.43,.014,12,64)
    .rotateX(Math.PI/2).scale(1.22,1,1.1).translate(.12,2.045,-.27))
  for(const x of [-1,1]) {
    wrap(.16,1.18,1.73,x*.905,1.40,0)
    wrap(.36,1.18,.22,x*.69,1.43,.86)
    for (const z of [-.41,.37]) {
      box('iron',.72,1.16,.06,x*1.045,1.368,z,.16,Math.PI/2*x)
      box('blue',.67,1.106,.066,x*1.067,1.366,z,.16,Math.PI/2*x)
      for(const y of [.968,1.365,1.78])
        box('silver',.055,.028,.095,x*(1.075+(.16*(1.36-y))),y,z+.32)
    }
    box('silver',.078,.093,1.68,x*.9,2.02,0)
    for(const z of [-1,1]) {
      const fx=x*1.53, fz=z*1.32
      const fy=heightAt(fx,fz)
      const lower = [fx,fy+.10,fz], upper = [x*.82,1.62,z*.67]
      rod('iron',[fx,fy-.008,fz],[fx,fy+.052,fz],.202,.208,44)
      rod('silver',[fx,fy+.05,fz],lower,.20,.11,40)
      rod('silver',lower,upper,.046,.049,24)
      const strut = new THREE.Vector3(...upper).sub(new THREE.Vector3(...lower))
      const hinge = new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP,strut.clone().normalize())
      add('gold',blanket(.116,strut.length()*.72,.116,fx*fz).applyQuaternion(hinge)
        .translate(...new THREE.Vector3(...lower).addScaledVector(strut,.59)))
      rod('white',[fx,fy+.16,fz],[x*.48,.87,z*.66],.044,.063,24)
      rod('white',[fx,fy+.17,fz],[x*.83,.89,z*.39],.043,.059,24)
      add('iron',new THREE.LatheGeometry([[.064,.82],[.072,.72],[.113,.59],[.173,.425],
        [.169,.405],[.153,.406],[.128,.52],[.065,.7]].map(([r,y])=>new THREE.Vector2(r,y)),56)
        .translate(x*.55,0,z*.54))
      add('silver',new THREE.TorusGeometry(.166,.012,12,52).rotateX(Math.PI/2).translate(x*.55,.418,z*.54))
      rod('gold',[x*.62,2.016,z*.54],[x*.28,2.69,z*.21],.038,.026,22)
      for(let i=0;i<5;i++){
        rod('silver',[x*(.37+i*.125),2.038,z*.82],[x*(.37+i*.125),2.075,z*.82],.012)
      }
    }
    for(const y of [1.19,1.69]){
      box('silver',.155,.129,.07,x*.715,y,.981)
      rod('iron',[x*.72,y,.99],[x*.72,y,1.055],.046,.039,32)
      rod('lens',[x*.72,y,1.055],[x*.72,y,1.06],.033,.032,32)
    }
    wrap(.215,.23,.25,x*.91,1.59,.62)
    wrap(.185,.24,.24,x*.98,1.82,.39,.22)
    cable('iron',[[x*.24,2.71,.19],[x*.27,2.49,.31],[x*.35,2.26,.53],[x*.51,2.03,.61],[x*.7,1.96,.86],[x*.7,1.72,1.005]])
    cable('silver',[[x*.82,2.02,-.65],[x*1.024,1.8,-.73],[x*1.11,1.53,-.78],[x*1.047,1.17,-.69]],.009)
    cable('frame',[[x*.71,1.19,1.04],[x*.85,1.01,1.16],[x*.73,.99,1.05],[x*.62,1.11,.89]])
  }
  wrap(.74,.07,.46,0,2.71,0)
  for(const x of [-.28,-.09,.09,.28])rod('white',[x,2.75,-.08],[x,2.95,-.08],.023,.02,20)
  wrap(.24,.14,.28,-.73,2.082,.28,.18)
  box('white',.144,.088,.15,-.795,2.17,.32,.23)
  wrap(.20,.13,.22,.69,2.07,-.50)
  rod('silver',[.69,2.13,-.50],[.74,2.36,-.53],.027,.02,24)
  rod('white',[.74,2.33,-.53],[.75,2.43,-.539],.028,.023,24)
  box('white',.095,.39,.13,-.862,1.17,.893,-.12)
  box('frame',.052,.18,.016,-.861,1.17,.967,-.12)
  for (const y of [1.105,1.135,1.165,1.195])
    box('silver',.036,.011,.024,-.861,y,.98)
  cable('gold',[[-.86,1.13,1.0],[-.99,1.02,1.06],[-1.04,.89,.95],[-.965,.89,.75],[-.87,.88,.66]],.012)
  box('iron',.54,.39,.075,0,1.024,.862)
  box('gold',.11,.36,.11,-.39,1.02,.94)
  box('gold',.11,.36,.11,.39,1.02,.94)
  const top = .88, end = 3.2, lip = heightAt(0,end)+.045
  const ramp = new THREE.Vector3(0,lip-top,end-.89)
  const angle = Math.atan2(top-lip,end-.89)
  const mid = (end+.89)/2
  for(const x of [-.235,.235]){
    box('iron',.234,.062,ramp.length(),x,(top+lip)/2,mid,angle)
    box('gold',.029,.076,ramp.length(),Math.sign(x)*.355,(top+lip)/2,mid,angle)
    for(let i=1;i<=10;i++) {
      const f=i/11, y=THREE.MathUtils.lerp(top,lip,f)+.03, z=THREE.MathUtils.lerp(.89,end,f)
      rod('silver',[x+.07,y,z],[x+.07,y+.009,z],.012,.012,12)
    }
  }
  for(const f of [.08,.34,.73,.93]){
    const y=THREE.MathUtils.lerp(top,lip,f), z=THREE.MathUtils.lerp(.89,end,f)
    box('frame',.51,.045,.16,0,y,z,angle)
  }
  wrap(.42,.081,.265,0,THREE.MathUtils.lerp(top,lip,.76)+.06,THREE.MathUtils.lerp(.89,end,.76),angle)
  box('white',.21,.008,.12,0,lip+.034,end-.13,angle)
})

const rover = assembly(({add,box,rod,wrap,cable})=>{
  wrap(.56,.22,.74,0,.23,0)
  wrap(.58,.042,.75,0,.354,0)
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
    cable('iron',[[x,.395,.331],[x,.398,.224],[x,.371,.08],[x*.94,.37,-.12],[x,.44,-.29],[x,.52,-.315]],.004)
    for(let i=0;i<5;i++)
      box('frame',.014,.055,.022,Math.sign(x)*.284,.225,i*.087-.15)
  }
  rod('silver',[.1,.36,-.2],[.26,.71,-.24],.009)
  box('iron',.11,.094,.067,0,.26,.393)
})

const wheelRadius=.113
const wheel = assembly(({add,rod})=>{
  add('frame',new THREE.TorusGeometry(.086,.023,16,48).rotateY(Math.PI/2))
  for(const x of [-.024,.024]){
    add('frame',new THREE.TorusGeometry(.080,.007,8,48).rotateY(Math.PI/2).translate(x,0,0))
  }
  for(let i=0;i<20;i++){
    const a = i*Math.PI/10
    add('silver',new THREE.BoxGeometry(.053,.018,.019)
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

function Pragyan({playerState}) {
  const base = useRef(), chassis = useRef(), wheelRefs = useRef([])
  const distance = useRef(.65)
  const nextTrack = useRef(0)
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
    if(!isPaused) while(nextTrack.current<=distance.current) {
      const d=nextTrack.current%routeLength
      pragyanRoute.getPointAt(d/routeLength,p)
      pragyanRoute.getPointAt((d+routeLength-.06)%routeLength/routeLength,before)
      pragyanRoute.getPointAt((d+.06)%routeLength/routeLength,after)
      const heading=Math.atan2(after.x-before.x,after.z-before.z)
      for(const x of [-.265,.265]) playerState.contacts.push({kind:'rover',
        x:p.x+Math.cos(heading)*x-Math.sin(heading)*.344,
        z:p.z-Math.sin(heading)*x-Math.cos(heading)*.344,heading})
      nextTrack.current+=.075
    }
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

export default function Chandrayaan({playerState}) {
  return <>
    <group name="Vikram" position={[site.x,floor,site.z]} rotation-y={site.yaw}>
      <Parts model={lander}/>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider position={[0,1.38,0]} args={[.96,.58,.85]}/>
      </RigidBody>
    </group>
    <Pragyan playerState={playerState}/>
  </>
}
