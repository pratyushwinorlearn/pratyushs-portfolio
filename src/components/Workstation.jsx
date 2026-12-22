import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js'
import { groundHeight, seededRandom } from '../utils/lunarTerrain.js'
import { landingSite } from '../utils/pragyanRoute.js'
import { DESK_ORIGIN, SCREEN } from '../utils/workstation.js'
import { defaultWallpaper, wallpapers } from '../utils/wallpapers.js'

function canvasTexture(width,height,paint,color=true) {
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  paint(canvas.getContext('2d'))
  const texture=new THREE.CanvasTexture(canvas)
  if(color) texture.colorSpace=THREE.SRGBColorSpace
  texture.anisotropy=8
  return texture
}

const wood=canvasTexture(768,384,ctx=>{
  const random=seededRandom(491), image=ctx.createImageData(768,384)
  const noise=new SimplexNoise({random})
  for(let y=0;y<384;y++) for(let x=0;x<768;x++) {
    const knot=2+14*Math.exp(-(((x-520)/125)**2)-((y-225)/55)**2)
    const warp=y+knot*Math.sin(x*.015+y*.028)+7*noise.noise(x*.013,y*.019)
    const vein=14*noise.noise(x*.005,warp*.11)+7*noise.noise(x*.017,warp*.53)+4*Math.sin(warp*1.94)+(random()-.5)*8
    const i=(y*768+x)*4
    image.data.set([86+vein,54+vein*.78,33+vein*.58,255],i)
  }
  ctx.putImageData(image,0,0)
})

const abs=canvasTexture(384,384,ctx=>{
  const random=seededRandom(485), image=ctx.createImageData(384,384)
  for(let y=0;y<384;y++) for(let x=0;x<384;x++) {
    const grain=(random()-.5)*13+5*Math.sin(x*.041)*Math.cos(y*.029)+3*Math.sin((x+y)*.016)
    const edge=8*Math.exp(-Math.min(x,y,383-x,383-y)/24)
    const i=(y*384+x)*4
    image.data.set([170+grain-edge,154+grain-edge,126+grain-edge,255],i)
  }
  ctx.putImageData(image,0,0)
  const rng=seededRandom(113)
  for(let i=0;i<90;i++) {
    ctx.strokeStyle='#68543838';ctx.lineWidth=.6
    const x=rng()*384,y=rng()*384
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+4+rng()*12,y+rng()*3);ctx.stroke()
  }
})

const contactShadow=canvasTexture(128,128,ctx=>{
  const gradient=ctx.createRadialGradient(64,64,13,64,64,64)
  gradient.addColorStop(0,'#000a');gradient.addColorStop(.55,'#0005');gradient.addColorStop(1,'#0000')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
})

const surveyChart = canvasTexture(512, 320, ctx => {
  ctx.fillStyle = '#e7d8b4'
  ctx.fillRect(0, 0, 512, 320)
  ctx.fillStyle = '#2b3a36'
  ctx.font = 'bold 25px monospace'
  ctx.fillText('LUNAR FIELD SURVEY', 24, 44)
  const map = ctx.createImageData(464, 228)
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const elevation = groundHeight(x / map.width * 100 - 83, y / map.height * 71 - 32)
    const contour = Math.abs(elevation * 4 - Math.round(elevation * 4)) < .08
    const shade = (contour ? 108 : 163) + Math.max(-26, elevation * 7)
    map.data.set([shade, shade + 9, shade - 5, 255], 4 * (y * map.width + x))
  }
  ctx.putImageData(map, 24, 62)
  ctx.font = 'bold 13px monospace'
  for (const [name, x, z] of [['STATION', 0, -4], ['PRAGYAN', landingSite.x, landingSite.z]]) {
    const px = 24 + (x + 83) * 4.64, py = 62 + (z + 32) * (228 / 71)
    ctx.fillStyle = '#963f2c'
    ctx.fillRect(px - 4, py - 4, 8, 8)
    ctx.fillStyle = '#232c29'
    ctx.fillText(name, px - 26, py + 20)
  }
})
const standard=(color,roughness=.72,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness,envMapIntensity:.12})
const materials={
  wood:new THREE.MeshStandardMaterial({map:wood,bumpMap:wood,bumpScale:.0012,roughness:.75,envMapIntensity:.12}),
  abs:new THREE.MeshStandardMaterial({map:abs,bumpMap:abs,bumpScale:.001,roughness:.8,envMapIntensity:.12}),
  bezel:new THREE.MeshStandardMaterial({map:abs,color:'#e2d8c6',bumpMap:abs,bumpScale:.0008,roughness:.77,envMapIntensity:.1}),
  chart:new THREE.MeshStandardMaterial({map:surveyChart,emissiveMap:surveyChart,emissive:'#fff0d1',emissiveIntensity:.12,roughness:.92}),
  contact:new THREE.MeshBasicMaterial({map:contactShadow,transparent:true,depthWrite:false,toneMapped:false}),
  edge:standard('#81745e',.79), key:standard('#bcae92',.83), keyAlt:standard('#938b77',.85),
  dark:standard('#252b2b',.82), black:standard('#151a19',.8), metal:standard('#6d7778',.41,.7),
  frame:standard('#3d4543',.75,.3), lamp:standard('#354d42',.57,.15), paper:standard('#c3baa3',.93),
  red:standard('#772d23',.75), panel:standard('#4d6261',.68), mat:standard('#233b39',.9), cream:standard('#d7c6a4',.36),
  coffee:standard('#39251c',.18),
  glass:standard('#141c1d',.23,.18), led:new THREE.MeshBasicMaterial({color:'#8cffa3',toneMapped:false}),
  amber:new THREE.MeshBasicMaterial({color:'#ffb25e',toneMapped:false}),
  bulb:new THREE.MeshBasicMaterial({color:'#fff1cf',toneMapped:false})
}

function roundedPath(path,w,h,r,x=0,y=0) {
  const l=x-w/2,b=y-h/2, right=l+w,t=b+h
  path.moveTo(l+r,b);path.lineTo(right-r,b);path.quadraticCurveTo(right,b,right,b+r)
  path.lineTo(right,t-r);path.quadraticCurveTo(right,t,right-r,t)
  path.lineTo(l+r,t);path.quadraticCurveTo(l,t,l,t-r);path.lineTo(l,b+r)
  path.quadraticCurveTo(l,b,l+r,b);path.closePath()
  return path
}

function workstationModel() {
  const groups=new Map(), labels=document.createElement('canvas')
  labels.width=1024;labels.height=1024
  const ctx=labels.getContext('2d')
  let labelIndex=0
  const add=(mat,geom)=>{
    if(geom.index) {const flat=geom.toNonIndexed();geom.dispose();geom=flat}
    if(!groups.has(mat)) groups.set(mat,[])
    groups.get(mat).push(geom)
  }
  const box=(mat,w,h,d,x,y,z,r=.004,rx=0,ry=0,rz=0,segments=2)=>{
    add(mat,new RoundedBoxGeometry(w,h,d,segments,r).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z))
  }
  const cylinder=(mat,r1,r2,h,x,y,z,rx=0,rz=0)=>add(mat,new THREE.CylinderGeometry(r1,r2,h,36).rotateX(rx).rotateZ(rz).translate(x,y,z))
  const sphere=(mat,x,y,z,w,h,d)=>add(mat,new THREE.SphereGeometry(1,32,20).scale(w,h,d).translate(x,y,z))
  const rod=(mat,a,b,r)=>{
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),axis=end.clone().sub(start)
    const q=new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP,axis.clone().normalize())
    add(mat,new THREE.CylinderGeometry(r,r,axis.length(),20).applyQuaternion(q).translate(...start.lerp(end,.5)))
  }
  const cable=(mat,points,r=.006)=>add(mat,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),40,r,10))
  const label=(text,w,h,x,y,z,top=false,ink='#32332c')=>{
    const col=labelIndex%8,row=Math.floor(labelIndex/8);labelIndex++
    const left=col*128,upper=row*64
    ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='600 '+(text.length>9?16:text.length>4?24:31)+'px monospace'
    ctx.fillText(text,left+64,upper+32,120)
    const geom=new THREE.PlaneGeometry(w,h),uv=geom.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,(left+uv.getX(i)*128)/1024,1-(upper+(1-uv.getY(i))*64)/1024)
    if(top) geom.rotateX(-Math.PI/2)
    add('labels',geom.translate(x,y,z))
  }

  // A satin timber worktop, painted steel chassis and drawers with an open knee space.
  box('wood',2.18,.078,1.02,0,.83,0,.026,0,0,0,4)
  box('frame',2.05,.085,.91,0,.766,-.015,.01)
  for(const x of [-.99,.99]) for(const z of [-.41,.41]) {
    box('frame',.068,.745,.068,x,.389,z,.009)
    box('black',.088,.022,.088,x,.017,z,.007)
  }
  box('frame',1.97,.055,.055,0,.19,-.43,.007)
  box('frame',.45,.58,.83,.72,.457,-.025,.018)
  for(let i=0;i<3;i++) {
    const y=.64-i*.174
    box('wood',.43,.156,.042,.72,y,.405,.012)
    box('black',.145,.022,.009,.72,y,.431,.005)
    rod('metal',[.66,y,.443],[.78,y,.443],.009)
  }
  // The CRT shell narrows at the rear and has a sculpted, recessed face.
  const shell=new RoundedBoxGeometry(.73,.58,.54,5,.063)
  const pos=shell.attributes.position
  for(let i=0;i<pos.count;i++) {
    const taper=.72+.28*(pos.getZ(i)/.54+.5)
    pos.setXY(i,pos.getX(i)*taper,pos.getY(i)*(.87+.13*taper))
  }
  add('abs',shell.translate(SCREEN.x,1.27,-.035))
  const bezel=roundedPath(new THREE.Shape(),.73,.58,.057)
  bezel.holes.push(roundedPath(new THREE.Path(),SCREEN.width+.016,SCREEN.height+.016,.033,0,.025))
  const face=new THREE.ExtrudeGeometry(bezel,{depth:.034,bevelEnabled:true,bevelThickness:.007,bevelSize:.007,bevelSegments:3,curveSegments:16})
  for(let i=0;i<face.attributes.uv.count;i++) {
    face.attributes.uv.setXY(i,face.attributes.position.getX(i)/.75+.5,face.attributes.position.getY(i)/.60+.5)
  }
  add('bezel',face.translate(SCREEN.x,1.27,.231))
  const liner=roundedPath(new THREE.Shape(),SCREEN.width+.027,SCREEN.height+.027,.034)
  liner.holes.push(roundedPath(new THREE.Path(),SCREEN.width-.004,SCREEN.height-.004,.021))
  add('dark',new THREE.ExtrudeGeometry(liner,{depth:.009,bevelEnabled:true,bevelThickness:.003,bevelSize:.003,bevelSegments:2,curveSegments:14}).translate(SCREEN.x,SCREEN.y,.261))
  box('edge',.43,.043,.34,SCREEN.x,.892,-.025,.018)
  cylinder('dark',.115,.14,.069,SCREEN.x,.946,-.03)
  for(let i=0;i<16;i++) {
    box('dark',.013,.003,.12,SCREEN.x-.205+i*.027,1.547,-.06,.001)
    box('dark',.012,.052,.003,SCREEN.x-.18+i*.024,1.38,-.294,.001)
  }
  box('panel',.154,.025,.005,SCREEN.x-.207,1.025,.277,.004)
  label('LUNA / 486',.139,.026,SCREEN.x-.207,1.025,.281,false,'#f7ead0')
  for(let i=0;i<3;i++)cylinder('edge',.012,.012,.009,SCREEN.x+.09+i*.038,1.025,.275,Math.PI/2)
  box('dark',.055,.021,.008,SCREEN.x+.27,1.024,.275,.006)
  box('amber',.017,.009,.004,SCREEN.x+.27,1.025,.281,.003)
  for(const x of [SCREEN.x-.315,SCREEN.x+.315])cylinder('metal',.009,.009,.003,x,1.032,.27,Math.PI/2)

  // Tower: independent face panels, recessed drive slots, louvers and controls.
  const towerX=.55
  box('abs',.32,.64,.51,towerX,1.19,-.048,.028,0,0,0,4)
  box('edge',.285,.604,.023,towerX,1.19,.208,.016,0,0,0,3)
  box('abs',.272,.59,.021,towerX,1.19,.224,.016,0,0,0,3)
  for(const y of [1.427,1.358]) {
    box('edge',.233,.057,.008,towerX,y,.238,.006)
    box('dark',.206,.009,.004,towerX,y+.009,.244,.002)
    box('keyAlt',.029,.011,.006,towerX+.069,y-.013,.246,.003)
    box('amber',.014,.004,.004,towerX-.073,y-.013,.246,.002)
  }
  box('dark',.183,.017,.006,towerX,1.261,.241,.004)
  box('edge',.206,.007,.009,towerX,1.245,.241,.002)
  box('panel',.236,.209,.007,towerX,1.116,.241,.011)
  for(let i=0;i<12;i++) {
    box('dark',.215,.009,.006,towerX,1.204-i*.016,.245,.003)
    box('metal',.209,.003,.003,towerX,1.198-i*.016,.248,.001)
  }
  cylinder('edge',.034,.034,.012,towerX+.072,.945,.24,Math.PI/2)
  box('dark',.024,.018,.006,towerX-.073,.948,.242,.004)
  label('POWER',.061,.016,towerX+.072,.898,.237)
  label('COMPUTE UNIT',.155,.025,towerX,1.479,.24)
  for(let j=0;j<7;j++) for(let i=0;i<4;i++) {
    box('dark',.003,.009,.027,towerX+.162,1.13+j*.016,-.19+i*.037,.001)
  }
  for(const y of [.94,1.44])cylinder('metal',.008,.008,.004,towerX+.161,y,-.24,0,Math.PI/2)

  // Tactile keyboard with individually rounded keycaps and a printed legend atlas.
  const kx=-.17,kz=.344,ky=.887,pitch=.03
  box('edge',.736,.034,.257,kx,ky,kz,.012,.04,0,0,4)
  box('abs',.726,.017,.246,kx,ky+.019,kz,.009,.04,0,0,3)
  box('dark',.697,.004,.215,kx,ky+.029,kz+.004,.005,.04)
  const left=kx-.342, nav=left+15*pitch+.012, numeric=nav+3*pitch+.012
  const positions=[-.098,-.049,-.015,.019,.053,.087]
  const keycap=(text,x,z,units=1,depth=1,modifier=false)=>{
    const w=units*pitch-.003,d=depth*.034-.004,y=ky+.038-(z-kz)*.04
    const cap=new RoundedBoxGeometry(w,.019,d,3,.004)
    const p=cap.attributes.position
    for(let i=0;i<p.count;i++) {
      const taper=1-.18*(p.getY(i)/.019+.5)
      p.setX(i,p.getX(i)*taper);p.setZ(i,p.getZ(i)*taper)
    }
    const accent = text === 'ESC' || text === 'ENTER'
    add(accent?'panel':modifier?'keyAlt':'key',cap.translate(x,y,z))
    if(text)label(text,Math.min(w*.8,.045),.021,x,y+.0097,z,true,accent?'#f5e7ca':undefined)
  }
  const row=(entries,y,start=left)=>{
    let x=start
    for(const entry of entries){
      const [key,width=1]=Array.isArray(entry)?entry:[entry,1]
      if(key!==null)keycap(key,x+width*pitch/2,kz+positions[y],width,1,key.length>1)
      x+=width*pitch
    }
  }
  row(['ESC',[null,.7],'F1','F2','F3','F4',[null,.4],'F5','F6','F7','F8',[null,.4],'F9','F10','F11','F12'],0)
  row(['~','1','2','3','4','5','6','7','8','9','0','-','=', ['BKSP',2]],1)
  row([['TAB',1.5],'Q','W','E','R','T','Y','U','I','O','P','[',']',['\\',1.5]],2)
  row([['CAPS',1.75],'A','S','D','F','G','H','J','K','L',';',"'",['ENTER',2.25]],3)
  row([['SHIFT',2.25],'Z','X','C','V','B','N','M',',','.','/',['SHIFT',2.75]],4)
  row([['CTRL',1.25],['WIN',1.25],['ALT',1.25],['',6.25],['ALT',1.25],['FN',1.25],['MENU',1.25],['CTRL',1.25]],5)
  row(['PRT','SCR','PAUSE'],0,nav);row(['INS','HOME','PGUP'],1,nav);row(['DEL','END','PGDN'],2,nav)
  row([[null,1],'↑'],4,nav);row(['←','↓','→'],5,nav)
  row(['NUM','/','*','-'],1,numeric);row(['7','8','9'],2,numeric);row(['4','5','6'],3,numeric)
  row(['1','2','3'],4,numeric);row([['0',2],'.'],5,numeric)
  for(const [text,a,b] of [['+',2,3],['ENT',4,5]])keycap(text,numeric+3.5*pitch,kz+(positions[a]+positions[b])/2,1,2,true)
  for(let i=0;i<3;i++)box(i===0?'led':'dark',.008,.003,.004,numeric+.015+i*.028,ky+.034,kz-.105,.001)
  // Mouse, mat and the natural cable runs behind the equipment.
  box('mat',.27,.007,.218,.38,.874,.345,.012)
  sphere('dark',.39,.881,.34,.047,.006,.073)
  const mouse=new THREE.SphereGeometry(1,48,32)
  const mousePos=mouse.attributes.position
  for(let i=0;i<mousePos.count;i++){
    const x=mousePos.getX(i),y=mousePos.getY(i),z=mousePos.getZ(i)
    mousePos.setXYZ(i,x*.047*(.94+.06*z),.009+y*(y>0?.034+.004*z:.009),z*.073)
  }
  mouse.computeVertexNormals();add('abs',mouse.translate(.39,.884,.34))
  cable('black',[[.39,.901,.273],[.39,.917,.287],[.39,.924,.305],[.39,.927,.326]],.0011)
  cylinder('dark',.009,.009,.011,.39,.925,.307,0,Math.PI/2)
  for(let i=0;i<9;i++){
    const angle=i*Math.PI*2/9
    box('frame',.013,.002,.002,.39,.925+.009*Math.cos(angle),.307+.009*Math.sin(angle),.0005,angle)
  }
  cable('black',[[.39,.905,.263],[.46,.9,.2],[.69,.88,.09],[.68,.87,-.217],[.55,1.17,-.31]],.004)
  cable('black',[[kx,.906,.227],[kx-.04,.88,.192],[-.03,.87,.15],[.23,.87,-.2],[.55,1.02,-.31]],.005)
  cable('black',[[SCREEN.x,1.15,-.30],[-.22,.92,-.37],[.02,.875,-.39],[.55,.97,-.31]],.009)

  // Personal mission equipment gives the station a lived-in, utilitarian character.
  box('red',.23,.018,.16,-.75,.881,.344,.007,0,-.12)
  box('paper',.216,.009,.148,-.75,.895,.344,.003,0,-.12)
  label('FLIGHT LOG',.155,.048,-.75,.901,.333,true)
  rod('metal',[-.86,.91,.42],[-.68,.91,.396],.004)
  rod('dark',[-.68,.91,.396],[-.658,.91,.393],.004)
  const mugX=.89,mugZ=.29
  const cup=new THREE.LatheGeometry([[0,.004],[.038,.004],[.043,0],[.046,.002],[.049,.009],[.052,.025],[.054,.08],[.057,.096],[.056,.102],[.053,.104],[.049,.099],[.046,.082],[.043,.025],[.04,.012],[0,.012]].map(p=>new THREE.Vector2(...p)),80)
  add('cream',cup.translate(mugX,.87,mugZ))
  add('cream',new THREE.TorusGeometry(.053,.0028,12,64).rotateX(-Math.PI/2).translate(mugX,.971,mugZ))
  cable('cream',[[mugX+.052,.95,mugZ],[mugX+.075,.955,mugZ],[mugX+.101,.938,mugZ],[mugX+.103,.919,mugZ],[mugX+.083,.902,mugZ],[mugX+.05,.9,mugZ]],.0085)
  cylinder('coffee',.048,.048,.001,mugX,.946,mugZ)
  box('dark',.17,.111,.10,-.60,.93,-.17,.009)
  box('frame',.153,.083,.007,-.60,.94,-.116,.005)
  for(let i=0;i<7;i++)box('black',.071,.003,.003,-.629,.915+i*.007,-.111,.001)
  cylinder('metal',.018,.018,.012,-.551,.947,-.107,Math.PI/2)
  box('led',.019,.007,.004,-.551,.915,-.108,.001)
  rod('metal',[-.655,.976,-.19],[-.692,1.17,-.21],.003)

  box('frame',.83,.52,.027,.37,1.91,-.337,.009)
  add('chart',new THREE.PlaneGeometry(.795,.485).translate(.37,1.91,-.321))
  for (const [x, y] of [[-.02, 1.675], [.76, 1.675], [-.02, 2.145], [.76, 2.145]])
    cylinder('metal',.005,.005,.005,x,y,-.316,Math.PI/2)

  // Bespoke metal task lamp with a real shade, bulb, hinges and a grounded base.
  const lx=-.88
  cylinder('lamp',.119,.134,.035,lx,.884,-.075)
  rod('metal',[lx,.90,-.075],[lx-.035,1.18,-.10],.017)
  sphere('frame',lx-.035,1.18,-.10,.026,.029,.026)
  rod('metal',[lx-.035,1.18,-.10],[lx+.11,1.506,.02],.014)
  sphere('frame',lx+.11,1.506,.02,.033,.028,.029)
  const shade=new THREE.LatheGeometry([new THREE.Vector2(.15,0),new THREE.Vector2(.152,.012),new THREE.Vector2(.082,.168),new THREE.Vector2(.052,.18),new THREE.Vector2(.047,.165),new THREE.Vector2(.071,.155),new THREE.Vector2(.143,.012),new THREE.Vector2(.14,0)],48)
  add('lamp',shade.rotateX(.15).rotateZ(-.29).translate(lx+.10,1.33,.095))
  sphere('bulb',lx+.104,1.38,.085,.05,.051,.05)
  cable('black',[[lx,.89,-.17],[lx-.05,.89,-.28],[lx+.3,.87,-.36],[.12,.87,-.4]],.004)
  for(const [x,z,w,d] of [[SCREEN.x,-.025,.61,.50],[towerX,-.048,.46,.62],[lx,-.075,.34,.34],
    [kx,kz,.83,.31],[.39,.345,.32,.26],[-.75,.344,.31,.22],[mugX,mugZ,.18,.18],[-.60,-.17,.23,.18]]) {
    add('contact',new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2).translate(x,.870,z))
  }

  const labelMap=new THREE.CanvasTexture(labels);labelMap.colorSpace=THREE.SRGBColorSpace;labelMap.anisotropy=8
  materials.labels=new THREE.MeshBasicMaterial({map:labelMap,transparent:true,depthWrite:false})
  return [...groups].map(([name,pieces])=>{
    const geometry=mergeGeometries(pieces)
    pieces.forEach(piece=>piece.dispose())
    return {name,geometry}
  })
}

const model=workstationModel()

function wallpaperDisplay() {
  return canvasTexture(1024,768,ctx=>{
    ctx.fillStyle='#090e16';ctx.fillRect(0,0,1024,768)
  })
}

export default function Workstation({connected, onPower, wallpaper, lamp}) {
  const display=useMemo(wallpaperDisplay,[])
  const lampTarget=useMemo(()=>new THREE.Object3D(),[])
  const screenTarget=useMemo(()=>new THREE.Object3D(),[])
  const screenGeometry=useMemo(()=>{
    const geometry=new THREE.PlaneGeometry(SCREEN.width,SCREEN.height,36,28)
    const p=geometry.attributes.position
    for(let i=0;i<p.count;i++)p.setZ(i,.009*(1-(p.getX(i)/(SCREEN.width/2))**2)*(1-(p.getY(i)/(SCREEN.height/2))**2))
    geometry.computeVertexNormals()
    return geometry
  },[])
  useEffect(() => {
    const theme = wallpapers.find(item => item.value === wallpaper) || defaultWallpaper
    const { width, height } = display.image
    const ctx = display.image.getContext('2d')
    if (theme.image) {
      const image = new Image()
      image.onload = () => {
        const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
        const w = image.naturalWidth * scale, h = image.naturalHeight * scale
        ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
        display.needsUpdate = true
      }
      image.src = theme.image
      return () => { image.onload = null }
    }
    if (theme.paint) theme.paint(ctx, width, height)
    else {
      ctx.fillStyle = theme.value
      ctx.fillRect(0, 0, width, height)
    }
    display.needsUpdate = true
  }, [display, wallpaper])
  useEffect(()=>()=>{display.dispose();screenGeometry.dispose()},[display,screenGeometry])
  return <group name="Lunar retro workstation" position={DESK_ORIGIN} rotation-y={-Math.PI/2}>
    {model.map(({name,geometry})=><mesh key={name} geometry={geometry} material={materials[name]}
      castShadow={name!=='labels'&&name!=='bulb'&&name!=='led'&&name!=='amber'&&name!=='contact'} receiveShadow={name!=='labels'&&name!=='contact'}/>)}
    <mesh name="CRT screen" geometry={screenGeometry} position={[SCREEN.x,SCREEN.y,SCREEN.z-.018]} onClick={onPower}>
      <meshPhysicalMaterial map={display} emissiveMap={display} emissive="#ffffff" emissiveIntensity={.65}
        roughness={.38} metalness={.02} clearcoat={.38} clearcoatRoughness={.28} envMapIntensity={.05}/>
    </mesh>
    <mesh name="Tower power switch" position={[.622,.945,.252]} rotation-x={Math.PI/2} material={materials.red} onClick={onPower}>
      <cylinderGeometry args={[.025,.025,.017,32]}/>
    </mesh>
    <mesh position={[.477,.948,.247]} material={materials[connected?'led':'amber']}>
      <boxGeometry args={[.013,.009,.006]}/>
    </mesh>
    <primitive object={lampTarget} position={[-.22,.88,.3]}/>
    <spotLight ref={lamp} name="Desk lamp" position={[-.78,1.35,.09]} target={lampTarget} color="#ffdaa7" intensity={7.4} distance={2.7}
      angle={.85} penumbra={.85} castShadow shadow-autoUpdate={false} shadow-mapSize={[1024,1024]} shadow-bias={-.00018} shadow-normalBias={.004} shadow-radius={3}/>
    <pointLight position={[.15,1.8,.52]} intensity={.62} color="#ffe7c7" distance={2}/>

    <primitive object={screenTarget} position={[SCREEN.x,1.04,.85]}/>
    <spotLight position={[SCREEN.x,SCREEN.y,.31]} target={screenTarget} color="#b7d8ff" intensity={.24} distance={1.25} angle={.9} penumbra={1}/>
  </group>
}
