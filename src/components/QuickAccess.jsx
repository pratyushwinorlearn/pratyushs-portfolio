import { useLayoutEffect, useRef, useState } from 'react'
import Study from './Study'
import { studies } from './studies'

const presets = [
  ['auto', 'Auto', 'Choose quality for your device.'],
  ['low', 'Low', 'Lower resolution with baked terrain shading.'],
  ['balanced', 'Balanced', 'Moderate resolution and real-time shadows.'],
  ['high', 'High', 'Full-resolution detail and higher-quality shadows.']
]

export default function QuickAccess({ page, close, quality, setQuality }) {
  const dialog = useRef()
  const [study, setStudy] = useState(null)
  useLayoutEffect(() => {
    const el = dialog.current
    el.showModal()
    return () => el.close()
  }, [])

  return <dialog ref={dialog} className="portfolio-panel" aria-label={page === 'graphics' ? 'Graphics settings' : 'Project quick access'}
    onCancel={e => { e.preventDefault(); close() }} onClick={e => e.stopPropagation()}
    onKeyDown={e => e.stopPropagation()}>
    <div className="portfolio-panel-header">
      <div>
        {study ? <button onClick={() => setStudy(null)}>← All projects</button>
          : <span>{page === 'graphics' ? 'Graphics settings' : 'Project quick access'}</span>}
      </div>
      <button onClick={close} autoFocus>Return to station ×</button>
    </div>
    {page === 'graphics' ? <div className="portfolio-panel-body graphics-presets">
      <h2>Render quality</h2>
      <p>Adjust visual quality to suit your device. Changes apply immediately and are saved on this browser.</p>
      <fieldset>
        <legend className="sr-only">Graphics quality</legend>
        {presets.map(([id, label, detail]) => <label key={id}>
          <input type="radio" name="graphics-quality" value={id} checked={quality === id} onChange={() => setQuality(id)}/>
          <span><strong>{label}</strong><small>{detail}</small></span>
        </label>)}
      </fieldset>
    </div> : study ? <div className="quick-study"><Study key={study} id={study}/></div>
      : <div className="portfolio-panel-body">
        <div className="quick-intro">
          <h1>Selected work</h1>
          <p>Explore nine project case studies, technical results and demonstrations.</p>
          <nav aria-label="Professional links">
            <a href="/files/resume.pdf" target="_blank" rel="noreferrer">Résumé ↗</a>
            <a href="https://github.com/pratyushwinorlearn" target="_blank" rel="noreferrer">GitHub ↗</a>
            <a href="https://www.linkedin.com/in/shekhar-pratyush-445362327" target="_blank" rel="noreferrer">LinkedIn ↗</a>
          </nav>
        </div>
        <div className="quick-grid">
          {Object.entries(studies).map(([id, item]) => <button key={id} onClick={() => setStudy(id)}>
            <img loading="lazy" src={'/studies/' + item.cover + '.webp'} alt=""/>
            <span className="quick-card-copy"><small>{item.field}</small><strong>{item.title}</strong><span>{item.lead}</span></span>
          </button>)}
        </div>
      </div>}
  </dialog>
}
