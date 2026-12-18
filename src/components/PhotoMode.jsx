import { useEffect, useState } from 'react'
import './photo.css'
export { Viewfinder } from './PhotoCamera'

const natural = {exposure:0, contrast:1, saturation:1, vignette:0, grain:0, blur:0, cool:0}
const looks = {
  Natural: natural,
  'Lunar Noir': {contrast:1.24,saturation:0,vignette:.48,grain:.07},
  'Apollo Film': {contrast:.94,saturation:.77,vignette:.38,grain:.12,cool:-.14,exposure:.24},
  'Cold Space': {cool:.22,saturation:.83,contrast:1.08},
  Cinematic: {contrast:1.16,saturation:.76,vignette:.52,cool:.06,grain:.035}
}
const defaults = {...natural,look:'Natural',fov:60,roll:0,speed:3,focus:3,hide:false,grid:false,orbit:false,width:0,
  pose:'Current',facing:'Original',phase:.5,animate:false}
const poses = ['Current','Earth gaze','Wave','Salute','Point','Kneel','Walking']
const animatedPoses = ['Wave','Salute','Point','Walking']
const controls = [
  ['fov','Field of view',15,105,1,'°'],['roll','Roll',-180,180,1,'°'],
  ['speed','Speed',.5,12,.5,' m/s'],['focus','Focus distance',.1,100,.1,' m'],
  ['blur','Depth of field',0,1],['exposure','Exposure',-3,3,.05,' EV'],
  ['contrast','Contrast',.2,2],['saturation','Saturation',0,2],
  ['vignette','Vignette',0,1],['grain','Film grain',0,.4]
]

export function createSession(seated) {
  return {settings:defaults,keys:new Set(),seated,posePhase:.5}
}

export function Panel({session,gallery,exit}) {
  const [s,set] = useState(session.settings)
  const [hidden,hide] = useState(false)
  const [open,expand] = useState(true)
  const [review,show] = useState(null)
  const [busy,pending] = useState(false)
  const [error,fail] = useState(false)
  function patch(change) {
    session.settings = {...session.settings,...change}
    set(session.settings)
  }
  function capture() {
    if (session.busy) return
    session.busy = true
    pending(true)
    fail(false)
    session.snap = (blob,w,h) => {
      if (!session.live) return
      session.busy = false
      pending(false)
      if (!blob) return fail(true)
      const photo = {url:URL.createObjectURL(blob),name:'Luna-'+Date.now()+'.png',size:w+' × '+h}
      gallery.unshift(photo)
      if (gallery.length>12) URL.revokeObjectURL(gallery.pop().url)
      show(photo)
    }
  }
  useEffect(()=>{
    session.live = true
    function down(e) {
      e.stopImmediatePropagation()
      if (e.code==='Tab') session.tabbed = true
      if (!/^(Key[PEQWASDRH]|Enter|Escape)$/.test(e.code)) return
      if (e.code==='Enter' && session.tabbed && e.target.matches?.('button,a,select')) return
      e.preventDefault()
      if (e.repeat) return
      if (e.code==='KeyP' || e.code==='Escape') exit()
      else if (e.code==='KeyH') hide(v=>!v)
      else if (e.code==='KeyR') { session.reset?.(); patch(defaults); show(null) }
      else if (e.code==='Enter') capture()
      else session.keys.add(e.code)
    }
    const key = e => {
      if (e.code.startsWith('Shift') || e.code.startsWith('Control')) session.keys.add(e.code)
      down(e)
    }
    const up = e => session.keys.delete(e.code)
    const clear = () => session.keys.clear()
    window.addEventListener('keydown',key,true)
    window.addEventListener('keyup',up,true)
    window.addEventListener('blur',clear)
    return () => {
      session.live = false
      window.removeEventListener('keydown',key,true)
      window.removeEventListener('keyup',up,true)
      window.removeEventListener('blur',clear)
    }
  },[session,exit])

  function drag(e) {
    if (!session.camera || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    const scale = s.fov/60
    if (e.buttons & 2) {
      session.yaw -= e.movementX*.003*scale
      session.pitch -= e.movementY*.003*scale
    } else if (e.buttons & 4) {
      session.panX -= e.movementX*.004*scale
      session.panY += e.movementY*.004*scale
    }
  }
  return <div className="photo-mode" style={{cursor:hidden?'none':'auto'}} onContextMenu={e=>e.preventDefault()}
    onPointerDown={e=>{
      session.tabbed = false
      if (e.button && e.target===e.currentTarget) {
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
      }
    }} onPointerMove={drag}
    onWheel={e=>{ if(e.target===e.currentTarget) patch({fov:Math.max(15,Math.min(105,s.fov+Math.sign(e.deltaY)*3))}) }}>
    {!hidden && <>
      {s.grid && <div className="thirds"/>}
      <aside>
        <button className="photo-title" aria-expanded={open} onClick={()=>expand(!open)}>Photo Mode <span>{open?'−':'+'}</span></button>
        {open && <>
          <label>Preset<select aria-label="Preset" value={s.look} onChange={e=>patch({...natural,...looks[e.target.value],look:e.target.value})}>
            {Object.keys(looks).map(name=><option key={name}>{name}</option>)}
          </select></label>
          <label>Camera<select aria-label="Camera" value={s.orbit?'Orbit':'Free'} onChange={e=>patch({orbit:e.target.value==='Orbit'})}>
            <option>Free</option><option>Orbit</option>
          </select></label>
          {!session.seated && <>
            <label>Astronaut<select aria-label="Astronaut pose" value={s.pose} onChange={e=>{
              const pose = e.target.value
              session.posePhase = .5
              patch({pose,phase:.5,animate:false,facing:pose==='Earth gaze'?'Earth':pose==='Current'?'Original':'Camera'})
            }}>
              {poses.map(pose=><option key={pose}>{pose}</option>)}
            </select></label>
            {s.pose!=='Current' && <label>Facing<select aria-label="Facing" value={s.facing} onChange={e=>patch({facing:e.target.value})}>
              <option>Original</option><option>Camera</option><option>Earth</option>
            </select></label>}
            {animatedPoses.includes(s.pose) && <>
              <label>Animate<input type="checkbox" checked={s.animate} onChange={()=>patch({animate:!s.animate,phase:session.posePhase})}/></label>
              <label>Pose frame<output>{s.animate?'Playing':Math.round(s.phase*100)+'%'}</output>
                <input aria-label="Pose frame" type="range" min="0" max="1" step=".01" value={s.phase} disabled={s.animate}
                  onChange={e=>patch({phase:e.target.valueAsNumber})}/>
              </label>
            </>}
          </>}
          {controls.map(([id,label,min,max,step=.01,unit=''])=><label key={id}>{label}
            <output>{id==='fov' && Math.round(12/Math.tan(s.fov*Math.PI/360))+' mm · '}{s[id]}{unit}</output>
            <input aria-label={label} type="range" min={min} max={max} step={step} value={s[id]}
              onChange={e=>patch({[id]:e.target.valueAsNumber})}/>
          </label>)}
          <label>Hide astronaut<input type="checkbox" checked={s.hide} onChange={()=>patch({hide:!s.hide})}/></label>
          <label>Rule of thirds<input type="checkbox" checked={s.grid} onChange={()=>patch({grid:!s.grid})}/></label>
        </>}
      </aside>
      <section>
        <select aria-label="Resolution" value={s.width} onChange={e=>patch({width:Number(e.target.value)})}>
          <option value="0">Native</option>
          {[1920,2560,3840].map(w=><option key={w} value={w}>{w} × {w*9/16}</option>)}
        </select>
        <button onClick={capture} disabled={busy}>{busy?'Saving…':'Capture ↵'}</button>
        <button disabled={!gallery.length} onClick={()=>show(review?null:gallery[0])}>Gallery {gallery.length}</button>
        <button onClick={exit}>Exit P</button>
        {error && <span role="alert">Capture failed. Try a smaller size.</span>}
      </section>
      {review && <figure>
        <img src={review.url} alt="Photograph preview"/>
        <nav aria-label="Last 12 photographs">{gallery.map(item=><button key={item.url} onClick={()=>show(item)} aria-pressed={review===item}>
          <img src={item.url} alt={item.name}/>
        </button>)}</nav>
        {review.size} <a href={review.url} download={review.name}>Download</a>
        <button onClick={()=>show(null)}>Retake</button>
      </figure>}
      <footer>WASD Move · Q/E Down/Up · Shift Fast · Ctrl Fine<br/>Right drag Look · Middle drag Pan · Wheel Zoom · R Reset · H Hide</footer>
    </>}
  </div>
}
