import {useCallback,useEffect,useRef,useState} from 'react'
import {seededRandom} from './lunarTerrain.js'

function createSuitAudio() {
  const Context=window.AudioContext || window.webkitAudioContext
  const context=new Context()
  const master=context.createGain(), limiter=context.createDynamicsCompressor()
  master.gain.value=0
  limiter.threshold.value=-12;limiter.ratio.value=4
  master.connect(limiter).connect(context.destination)
  const random=seededRandom(773)
  const noise=context.createBuffer(1,context.sampleRate*3,context.sampleRate)
  let previous=0
  const samples=noise.getChannelData(0)
  for(let i=0;i<samples.length;i++) {
    const white=random()*2-1
    previous=.86*previous+.14*white
    samples[i]=white*.55+previous*.65
  }
  function filteredNoise(type,frequency,q=.8) {
    const source=context.createBufferSource(), filter=context.createBiquadFilter(), gain=context.createGain()
    source.buffer=noise;filter.type=type;filter.frequency.value=frequency;filter.Q.value=q
    source.connect(filter).connect(gain)
    return {source,filter,gain}
  }
  let audible=false
  function setAudible(value) {
    if(audible===value) return
    audible=value
    master.gain.setTargetAtTime(value ? .72 : 0,context.currentTime,.055)
  }

  function burst(type,frequency,q,volume,duration,pan=0) {
    const {source,filter,gain}=filteredNoise(type,frequency,q)
    const output=context.createStereoPanner?.() ?? context.createGain()
    if(output.pan) output.pan.value=pan
    gain.connect(output).connect(master)
    const t=context.currentTime
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(volume,t+.008)
    gain.gain.exponentialRampToValueAtTime(Math.max(.001,volume*.22),t+duration*.48)
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
    source.start(t,random()*(noise.duration-duration),duration+.02)
    source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();output.disconnect()}
  }

  function step(contact) {
    if(!audible || context.state!=='running') return
    const {outside,side,strength,landing}=contact
    const t=context.currentTime, volume=strength*(landing ? .26 : outside ? .19 : .22)
    // The outside crunch is heard through the suit structure; the room has air and a hard floor.
    burst(outside ? 'lowpass' : 'bandpass',outside ? 610+random()*290 : 1400+random()*820,.8,
      volume,outside ? .19 : .095,side*.18)
    if(!outside) burst('highpass',1650,.65,volume*.48,.043,side*.18)
    const thud=context.createOscillator(), gain=context.createGain()
    thud.type=outside?'sine':'triangle';thud.frequency.setValueAtTime(outside?67:142,t)
    thud.frequency.exponentialRampToValueAtTime(outside?36:57,t+.105)
    gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(volume*(outside?.45:.58),t+.009)
    gain.gain.exponentialRampToValueAtTime(.0001,t+.14)
    thud.connect(gain).connect(master);thud.start();thud.stop(t+.15)
    thud.onended=()=>{thud.disconnect();gain.disconnect()}
  }

  return {setAudible,step,resume:()=>context.resume().catch(()=>{}),dispose:()=>context.close().catch(()=>{})}
}

export function useSuitAudio(active) {
  const [enabled,setEnabled]=useState(()=>{
    try{return localStorage.getItem('portfolio.audio')!=='off'}catch{return true}
  })
  const audio=useRef(null)
  const start=useCallback(()=>{
    try {
      audio.current??=createSuitAudio()
      audio.current.resume()
      audio.current.setAudible(active&&!document.hidden)
    } catch { /* The experience remains playable without Web Audio. */ }
  },[active])
  const toggle=useCallback(()=>{
    if(!enabled) start()
    else audio.current?.setAudible(false)
    setEnabled(!enabled)
  },[enabled,start])
  useEffect(()=>{
    const gesture=()=>{if(active&&enabled) start()}
    const keyboard=e=>{
      if(e.repeat || e.target.closest?.('input,textarea,select,[contenteditable=true],#THE-MISSING-OS,.portfolio-panel')) return
      if(e.code==='KeyM' && active && !e.ctrlKey && !e.metaKey && !e.altKey) {e.preventDefault();toggle()}
      else gesture()
    }
    const visibility=()=>audio.current?.setAudible(enabled&&active&&!document.hidden)
    window.addEventListener('pointerdown',gesture)
    window.addEventListener('keydown',keyboard)
    document.addEventListener('visibilitychange',visibility)
    visibility()
    try{localStorage.setItem('portfolio.audio',enabled?'on':'off')}catch{}
    return ()=>{
      window.removeEventListener('pointerdown',gesture)
      window.removeEventListener('keydown',keyboard)
      document.removeEventListener('visibilitychange',visibility)
    }
  },[active,enabled,start,toggle])
  useEffect(()=>()=>{audio.current?.dispose();audio.current=null},[])
  return {audio,enabled,toggle}
}
