import * as THREE from 'three'
import { groundHeight, groundShade, groundSun, outsideRoom, seededRandom } from './lunarTerrain.js'

export const LUNAR_GRAVITY = 1.62
export const BOOT_PRINT_LIMIT = 1536

export function imprintTextures(wheel = false) {
  const width = 96, height = 160
  const random = seededRandom(wheel ? 913 : 1969)
  const relief = new Float32Array(width * height)
  const mask = new Float32Array(relief.length)
  const grain = Float32Array.from(relief, () => random() - .5)
  const { smoothstep } = THREE.MathUtils
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x, u = x / (width - 1) - .5, v = y / (height - 1)
    const roundedEnd = Math.sqrt(Math.max(0,1-(Math.max(0,Math.abs(v-.5)-.31)/.18)**2))
    const soleWidth = wheel ? .44 : (.36 + .075*smoothstep(v,.34,.68) - .045*Math.exp(-((v-.38)**2)/.018))*roundedEnd
    const edge = Math.min(soleWidth - Math.abs(u),.488-Math.abs(v-.5)) + grain[i]*.02
      + .006*Math.sin(v*83+u*19)
    const inside = smoothstep(edge,-.015,.018)
    const lip = Math.exp(-((edge-.005)**2)/.00014)
    const tread = .5 + .5*Math.cos(2*Math.PI*(v*(wheel ? 3 : 11) + (wheel ? Math.abs(u)*.49 : .045*Math.cos(u*7))))
    relief[i] = inside*(-.0058 + .0041*smoothstep(tread,.22,.73)) + .002*lip + grain[i]*.00065
    mask[i] = inside*(.76+grain[i]*.13) + lip*.21
  }
  const color = new Uint8Array(relief.length*4), normal = new Uint8Array(color.length)
  const stepX = (wheel ? .07 : .19)/width, stepY = (wheel ? .09 : .34)/height
  const at = (x,y) => relief[Math.max(0,Math.min(height-1,y))*width+Math.max(0,Math.min(width-1,x))]
  for (let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const i=y*width+x,j=i*4
    const shade = Math.round(190 + 5900*relief[i] + grain[i]*46)
    color[j]=color[j+1]=color[j+2]=shade
    color[j+3]=Math.round(Math.min(1,mask[i])*255)
    const nx=(at(x-1,y)-at(x+1,y))/(2*stepX), ny=(at(x,y-1)-at(x,y+1))/(2*stepY)
    const l=Math.hypot(nx,ny,1)
    normal[j]=128+127*nx/l;normal[j+1]=128+127*ny/l;normal[j+2]=128+127/l;normal[j+3]=255
  }
  return [color,normal].map(data => {
    const texture = new THREE.DataTexture(data,width,height)
    texture.generateMipmaps = true
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.needsUpdate = true
    return texture
  })
}

export function createImprintTrail(limit, width, length) {
  // Subdivide each mark so the decal follows crater walls and the heightfield's triangles.
  const columns=7, rows=9, per=columns*rows, triangles=(columns-1)*(rows-1)*6
  const geometry=new THREE.BufferGeometry()
  const attributes={position:3,normal:3,color:3,terrainSun:1,uv:2}
  for(const [name,size] of Object.entries(attributes)) {
    geometry.setAttribute(name,new THREE.BufferAttribute(new Float32Array(limit*per*size),size).setUsage(THREE.DynamicDrawUsage))
  }
  const {position,normal,color,terrainSun,uv}=geometry.attributes
  const indices=new Uint32Array(limit*triangles)
  for(let n=0;n<limit;n++) for(let v=0;v<rows-1;v++) for(let u=0;u<columns-1;u++) {
    const i=n*per+v*columns+u, j=n*triangles+(v*(columns-1)+u)*6
    indices.set([i,i+columns,i+1,i+1,i+columns,i+columns+1],j)
  }
  geometry.setIndex(new THREE.BufferAttribute(indices,1))
  geometry.setDrawRange(0,0)
  let cursor=0,count=0
  function stamp({x,z,heading,side=1}) {
    if (!outsideRoom({x,z}) || Math.max(Math.abs(x),Math.abs(z)) > 499.7) return false
    const start=cursor*per, c=Math.cos(heading), s=Math.sin(heading)
    for(let v=0;v<rows;v++) for(let u=0;u<columns;u++) {
      const i=start+v*columns+u, a=u/(columns-1), b=v/(rows-1)
      const dx=(a-.5)*width, dz=(b-.5)*length
      const px=x+c*dx+s*dz, pz=z-s*dx+c*dz
      const h=groundHeight(px,pz)
      const nx=groundHeight(px-.035,pz)-groundHeight(px+.035,pz)
      const nz=groundHeight(px,pz-.035)-groundHeight(px,pz+.035)
      const l=Math.hypot(nx,.07,nz), shade=groundShade(px,pz)
      position.setXYZ(i,px,h+.009,pz)
      normal.setXYZ(i,nx/l,.07/l,nz/l)
      color.setXYZ(i,shade,shade,shade)
      terrainSun.setX(i,groundSun(px,pz))
      uv.setXY(i,side<0 ? 1-a : a,b)
    }
    for(const item of Object.values(geometry.attributes)) {
      item.addUpdateRange(start*item.itemSize,per*item.itemSize)
      item.needsUpdate=true
    }
    cursor=(cursor+1)%limit
    count=Math.min(count+1,limit)
    geometry.setDrawRange(0,count*triangles)
    return true
  }
  return {geometry,stamp}
}

export function dustPosition(p,time,result={}) {
  result.x=p.x+p.vx*time;result.y=p.y+p.vy*time-.5*LUNAR_GRAVITY*time*time;result.z=p.z+p.vz*time
  return result
}

export function createDust() {
  const max=960, particles=new Array(max), random=seededRandom(9001)
  const geometry=new THREE.BufferGeometry()
  const xyz=new THREE.BufferAttribute(new Float32Array(max*3),3).setUsage(THREE.DynamicDrawUsage)
  const alpha=new THREE.BufferAttribute(new Float32Array(max),1).setUsage(THREE.DynamicDrawUsage)
  const size=new THREE.BufferAttribute(new Float32Array(max),1).setUsage(THREE.DynamicDrawUsage)
  const shade=new THREE.BufferAttribute(new Float32Array(max),1).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position',xyz);geometry.setAttribute('opacity',alpha)
  geometry.setAttribute('diameter',size);geometry.setAttribute('shade',shade)
  geometry.setDrawRange(0,0)
  let cursor=0,count=0,active=0
  const point={}
  function emit(contact) {
    const {x,z,heading,strength,landing,vx=0,vz=0}=contact
    if (!contact.outside || !Number.isFinite(groundHeight(x,z))) return
    const light=.06+.23*groundSun(x,z)
    const grains=Math.round(27+strength*51)
    const facingX=Math.sin(heading),facingZ=Math.cos(heading)
    for(let i=0;i<grains;i++) {
      const angle=random()*Math.PI*2, radius=random()*.075
      const px=x+Math.sin(angle)*radius, pz=z+Math.cos(angle)*radius
      const scatter=.13+random()**1.5*.85*strength
      const kick=landing ? .03 : .18+strength*.24
      if(!particles[cursor]) active++
      particles[cursor]={x:px,y:groundHeight(px,pz)+.018,z:pz,
        vx:Math.sin(angle)*scatter-facingX*kick+vx*.13,
        vz:Math.cos(angle)*scatter-facingZ*kick+vz*.13,
        vy:.16+random()**1.7*(landing ? 1.27 : .88)*strength,age:0}
      xyz.setXYZ(cursor,px,particles[cursor].y,pz)
      size.setX(cursor,.004+random()**2*.021)
      shade.setX(cursor,light*(.8+random()*.45))
      alpha.setX(cursor,.48+random()*.34)
      cursor=(cursor+1)%max;count=Math.min(max,count+1)
    }
    size.needsUpdate=shade.needsUpdate=true
    geometry.setDrawRange(0,count)
  }
  function step(dt) {
    if (!active) return
    for(let i=0;i<count;i++) {
      const p=particles[i]
      if (!p) continue
      p.age+=Math.min(dt,.1)
      const pos=dustPosition(p,p.age,point), floor=groundHeight(pos.x,pos.z)
      if(pos.y<=floor || p.age>2.3 || !outsideRoom(pos)) {
        alpha.setX(i,0);particles[i]=null;active--;continue
      }
      xyz.setXYZ(i,pos.x,pos.y,pos.z)
      alpha.setX(i,Math.min(.9,(pos.y-floor)*20))
    }
    xyz.needsUpdate=alpha.needsUpdate=true
    if(!active) geometry.setDrawRange(0,0)
  }
  return {geometry,emit,step}
}
