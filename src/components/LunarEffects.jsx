import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { createImprintTrail, createDust, imprintTextures, BOOT_PRINT_LIMIT } from '../utils/lunarEffects.js'

export default function LunarEffects({playerState, audio, groundLighting}) {
  const {isPaused}=useRapier()
  const effects=useMemo(()=>({
    boots:createImprintTrail(BOOT_PRINT_LIMIT,.19,.34),
    tracks:createImprintTrail(1024,.07,.09),
    dust:createDust(),
    bootMaps:imprintTextures(),wheelMaps:imprintTextures(true),
    uniforms:{screenHeight:{value:720}}
  }),[])
  const {boots,tracks,dust,bootMaps,wheelMaps,uniforms}=effects
  useEffect(()=>()=>{
    for(const item of [boots,tracks,dust]) item.geometry.dispose()
    for(const map of [...bootMaps,...wheelMaps]) map.dispose()
  },[effects])

  useFrame(({gl},dt)=>{
    uniforms.screenHeight.value=gl.domElement.height
    const contacts=playerState.contacts
    if(isPaused) {contacts.length=0;return}
    for(const contact of contacts) {
      if(contact.kind==='rover') {tracks.stamp(contact);continue}
      audio.current?.step(contact)
      if(contact.outside && boots.stamp(contact)) dust.emit(contact)
    }
    contacts.length=0
    dust.step(dt)
  })

  return <>
    {[[boots,bootMaps,'Astronaut footprints'],[tracks,wheelMaps,'Pragyan tracks']].map(([trail,[map,normalMap],name])=><mesh key={name} name={name}
      geometry={trail.geometry} receiveShadow frustumCulled={false}>
      <meshStandardMaterial vertexColors color="#808080" map={map} normalMap={normalMap} normalScale={[1.25,1.25]} roughness={1}
        envMapIntensity={.08} onBeforeCompile={groundLighting} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2}/>
    </mesh>)}
    <points name="Ballistic lunar dust" geometry={dust.geometry} frustumCulled={false} renderOrder={2}>
      <shaderMaterial uniforms={uniforms} transparent depthWrite={false}
        vertexShader={`
          attribute float diameter, opacity, shade;
          uniform float screenHeight;
          varying float vOpacity, vShade;
          void main() {
            vec4 p=modelViewMatrix*vec4(position,1.0);
            gl_Position=projectionMatrix*p;
            gl_PointSize=clamp(diameter*screenHeight*projectionMatrix[1][1]/max(.12,-2.0*p.z),1.0,15.0);
            vOpacity=opacity;vShade=shade;
          }`}
        fragmentShader={`
          varying float vOpacity,vShade;
          void main() {
            float d=length(gl_PointCoord-vec2(.5));
            float a=(1.0-smoothstep(.22,.5,d))*vOpacity;
            if(a<.025) discard;
            gl_FragColor=vec4(vec3(vShade),a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`}/>
    </points>
  </>
}
