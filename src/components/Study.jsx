import { useLayoutEffect, useRef, useState } from 'react'
import { studies } from './studies'
import './study.css'

function ArticleScroll({children, inert}) {
  const article = useRef()
  const thumb = useRef()
  function sync() {
    const el = article.current
    if (!el.clientHeight) return
    thumb.current.style.height = 100*el.clientHeight/el.scrollHeight+'%'
    thumb.current.style.transform = 'translateY('+100*el.scrollTop/el.clientHeight+'%)'
    thumb.current.parentElement.hidden = el.scrollHeight <= el.clientHeight
  }
  useLayoutEffect(()=>{
    const observer = new ResizeObserver(sync)
    observer.observe(article.current)
    observer.observe(article.current.firstElementChild)
    return () => observer.disconnect()
  },[])
  function drag(e) {
    if (e.button !== 0) return
    e.preventDefault()
    const el = article.current
    const track = e.currentTarget
    const box = track.getBoundingClientRect()
    const offset = e.target === track ? thumb.current.getBoundingClientRect().height/2 :
      e.clientY - thumb.current.getBoundingClientRect().top
    track.setPointerCapture(e.pointerId)
    track.onpointermove = p => { el.scrollTop = (p.clientY-box.top-offset)*el.scrollHeight/box.height }
    track.onlostpointercapture = () => { track.onpointermove = null }
    track.onpointermove(e)
  }
  return <>
    <article inert={inert} ref={article} onScroll={sync} tabIndex={0}><div>{children}</div></article>
    <div className="article-track" onPointerDown={drag} aria-hidden="true"><div ref={thumb}/></div>
  </>
}

export default function Study({ id }) {
  const item = studies[id]
  const results = useRef()
  const [media, setMedia] = useState(null)
  const repo = 'https://github.com/pratyushwinorlearn/' + item.repo
  const image = (file, caption) => (
    <button className="plate" onClick={() => setMedia({ file, caption })} aria-label={'Enlarge ' + caption}>
      <img loading="lazy" src={'/studies/' + file + '.webp'} alt={caption}/>
    </button>
  )
  return <div className="study">
    <ArticleScroll inert={!!media}>
      <header><span>PROJECT {String(Object.keys(studies).indexOf(id) + 1).padStart(2,'0')}</span> {item.field}</header>
      <section>
        <div>
          <h1>{item.title}</h1>
          <p>{item.lead}</p>
          <nav>
            {item.video && <button onClick={() => setMedia({ video: item.video })}>▶ Watch Demo</button>}
            <a href={repo} target="_blank" rel="noreferrer">View GitHub ↗</a>
            <button onClick={() => results.current.closest("article").scrollTop = results.current.offsetTop - 30}>View Results ↓</button>
          </nav>
        </div>
        {image(item.cover, item.caption)}
      </section>
      <h2>The problem</h2><p>{item.problem}</p>
      <h2>What I built</h2><p>{item.build}</p>
      <h2>Architecture</h2>
      <ol>{item.flow.map(step => <li key={step}>{step}</li>)}</ol>
      <p>{item.detail}</p>
      <h2 ref={results}>Results</h2><p>{item.result}</p>
      {item.bars && <figure className="study-chart">
        <figcaption>{item.metric}</figcaption>
        {item.bars.map(([label, value]) => <div key={label}>
          {label}<span><i style={{width:value+'%'}}/></span><b>{value}</b>
        </div>)}
      </figure>}
      {item.figures?.map(([file, caption]) => <figure key={file}>
        {image(file, caption)}<figcaption>{caption}</figcaption>
      </figure>)}
      <footer>Source material<br/><a href={repo} target="_blank" rel="noreferrer">{item.repo} ↗</a> · {item.source}</footer>
    </ArticleScroll>
    {media && <div className="study-media" role="dialog" aria-label={item.title}>
      <button autoFocus onClick={() => setMedia(null)}>← Return to article</button>
      {media.video ? <video controls playsInline autoPlay src={'/videos/' + media.video + '.mp4'} />
        : <img src={'/studies/' + media.file + '.webp'} alt={media.caption}/>}
    </div>}
  </div>
}
