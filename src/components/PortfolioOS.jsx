import React, { useState, useEffect, useRef } from 'react'
import { windowBounds } from '../utils/windowBounds'
import { motion, AnimatePresence } from 'framer-motion'
import { PenTool, Receipt, Swords, Library, Mic, Moon, Power, Folder, Code, Briefcase, Mail, Search, FileText, Image as ImageIcon, X, Minus, Square, Award, Settings, Map as MapIcon, Bot, Send, MessageSquare, FileBadge, Film, Eye, AudioLines, Gamepad2, ExternalLink } from 'lucide-react'
import { readChat } from '../utils/chat'
import { wallpapers } from '../utils/wallpapers'
import { desktopShortcuts } from '../utils/workstation'
import { pixelIcon } from './pixelIcons'
import './desktop.css'

// Show the window immediately and paint its contents as soon as the chunk arrives.
function deferApp(load) {
  return function Application(props) {
    const [App, setApp] = useState(null)
    useEffect(() => {
      let live = true
      load().then(module => {
        if (live) setApp(() => module.default)
      }).catch(() => { if (live) setApp(false) })
      return () => { live = false }
    }, [])
    if (App === false) return <p role="alert">Application unavailable. Close and reopen to retry.</p>
    return App ? <App {...props} /> : <p role="status">Opening…</p>
  }
}

const Study = deferApp(() => import('./Study'))
const AwsApp = deferApp(() => import('./AwsApp'))
const GithubClone = deferApp(() => import('./GithubClone'))
const LinkedInClone = deferApp(() => import('./LinkedInClone'))
const FileExplorer = deferApp(() => import('./FileExplorer'))
const RibbonJourneyApp = deferApp(() => import('./RibbonJourneyApp'))
const CertsApp = deferApp(() => import('./CertsApp'))

function PixelIcon({id}) {
  return <img className="pixel-icon" src={pixelIcon(id).src} alt="" draggable={false}/>
}

const contactAddress = 'pratyushqgis22@gmail.com'
const appSections = ['Projects', 'Profile', 'Station', 'Games']
function MailApp() {
  function compose(e) {
    e.preventDefault()
    const fields = new FormData(e.currentTarget)
    const body = fields.get('message') + '\n\nFrom ' + fields.get('name') + ' (' + fields.get('email') + ')'
    window.location.href = 'mailto:' + contactAddress + '?subject=' + encodeURIComponent(fields.get('subject')) + '&body=' + encodeURIComponent(body)
  }
  return <form className="mail-app" autoComplete="off" onSubmit={compose}>
    <header><PixelIcon id="mail"/><div><strong>New message</strong><small>Send a note to Pratyush</small></div></header>
    <label>To <input value={contactAddress} readOnly/></label>
    <label>Name <input name="name" autoComplete="off" required/></label>
    <label>From <input name="email" type="email" autoComplete="off" required/></label>
    <label>Subject <input name="subject" required/></label>
    <label className="mail-message">Message <textarea name="message" required rows={4}/></label>
    <footer><button type="submit"><Send size={17}/> Open in mail client</button><a href={'mailto:'+contactAddress}>Email directly</a></footer>
  </form>
}

function ClawMachineApp() {
  return <div className="claw-app">
    <div><span>Claw Machine · Interactive UI project</span>
      <a href="https://claw-machine-ui.vercel.app/" target="_blank" rel="noreferrer"><ExternalLink size={15}/> Open separately</a>
    </div>
    <iframe title="Pratyush's interactive claw machine" src="https://claw-machine-ui.vercel.app/" allow="fullscreen" loading="lazy"/>
  </div>
}

function NotesApp() {
  const [notes,setNotes] = useState(()=>{
    try { return localStorage.getItem('portfolio.stationNotes') || '' } catch { return '' }
  })
  const [saved,setSaved] = useState(true)
  function edit(value) {
    setNotes(value)
    try { localStorage.setItem('portfolio.stationNotes',value);setSaved(true) } catch { setSaved(false) }
  }
  return <div className="notes-app">
    <header><PixelIcon id="notes"/><strong>Station Notes</strong><span>{saved?'Saved locally':'Session only'}</span></header>
    <textarea aria-label="Station notes" spellCheck={false} value={notes} onChange={e=>edit(e.target.value)} placeholder="Write a mission note…" />
    <footer>{notes.length} characters</footer>
  </div>
}

function MissionAlbum({gallery}) {
  const photos=[...gallery,{url:'/lunar-survey.jpg',name:'Lunar surface survey.jpg',size:'1600 × 900'}]
  const [selected,setSelected]=useState(null)
  return <div className="album-app">
    <header><strong>Mission Album</strong><span>{gallery.length} captures · take photos with [ P ] outside the terminal</span></header>
    {selected ? <div className="album-review">
      <img src={selected.url} alt={selected.name}/>
      <footer><button onClick={()=>setSelected(null)}>Back to album</button><span>{selected.size}</span>
        <a href={selected.url} download={selected.name}>Download photo</a></footer>
    </div> : <div className="album-grid">{photos.map(photo=><button key={photo.url} onClick={()=>setSelected(photo)}>
      <img src={photo.url} alt="" loading="lazy"/><span>{photo.name}</span>
    </button>)}</div>}
  </div>
}

const FloatingRAGAssistant = React.memo(function FloatingRAGAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'ai', content: 'System online. I am the local AI embedded in PortfolioOS. Ask me about Pratyush\'s ML models, architecture, or general tech questions!' }
  ]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  
  const chatAreaRef = useRef(null);

  const request = useRef(null)
  const follow = useRef(true)
  useEffect(() => () => {
    request.current?.abort()
    request.current = null
  }, [])
  useEffect(() => {
    const area = chatAreaRef.current
    if (area && follow.current) area.scrollTop = area.scrollHeight
  }, [messages, isOpen])

  function toggle() {
    if (isOpen) request.current?.abort()
    setIsOpen(!isOpen)
  }

  async function handleSend(text) {
    if (!text.trim() || request.current) return
    const controller = new AbortController()
    request.current = controller
    follow.current = true
    setInput('')
    setMessages(prev => [...prev, { role: 'user', content: text }, { role: 'ai', content: '' }])
    setIsStreaming(true)
    let answer = '', frame, timer
    function publish() {
      frame = 0
      const content = answer
      if (request.current === controller)
        setMessages(prev => [...prev.slice(0, -1), { role: 'ai', content }])
    }
    function deadline() {
      clearTimeout(timer)
      timer = setTimeout(() => controller.abort('timeout'), 45000)
    }
    try {
      deadline()
      const response = await fetch("https://portfolio-rag-backend-meut.onrender.com/chat", {
        method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({ query: text })
      })
      await readChat(response, token => {
        deadline()
        answer += token
        if (!frame) frame = requestAnimationFrame(publish)
      })
    } catch {
      const message = controller.signal.reason === 'timeout' ? 'AI timed out. Please retry.'
        : controller.signal.aborted ? 'Request cancelled.' : 'AI service unavailable. Please try again.'
      answer += (answer ? '\n' : '') + message
    } finally {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      if (request.current === controller) {
        publish()
        request.current = null
        setIsStreaming(false)
      }
    }
  }

  return (
    <div className="assistant">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            style={styles.ragChatBox} className="chat"
          >
            <div style={styles.ragHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Bot size={18} color="#ffffff" />
                <span style={{ fontWeight: 'bold', fontSize: '0.9rem', color: '#ffffff' }}>PortfolioOS AI</span>
              </div>
              <button aria-label="Close chat" onClick={toggle} style={styles.controlBtn}><X size={16} /></button>
            </div>

            {/* 🚨 FIX: overflowY: 'scroll' prevents the UI from vibrating during rapid streaming */}
            <div role="log" ref={chatAreaRef} onScroll={({ currentTarget: el }) => {
              follow.current = el.scrollHeight - el.clientHeight - el.scrollTop < 40
            }} style={styles.ragChatArea}>
              {messages.map((msg, idx) => (
                <div key={idx} style={{
                  display: 'flex',
                  justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                  marginBottom: '15px'
                }}>
                  <div style={{
                    maxWidth: '85%',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    lineHeight: '1.5',
                    backgroundColor: msg.role === 'user' ? '#00c8ff' : 'rgba(255,255,255,0.05)',
                    color: msg.role === 'user' ? '#000' : '#fff',
                    border: msg.role === 'user' ? 'none' : '1px solid rgba(255,255,255,0.1)',
                    fontFamily: msg.role === 'user' ? 'inherit' : 'monospace',
                    whiteSpace: 'pre-wrap' 
                  }}>
                    {msg.content || (isStreaming ? 'Connecting…' : '')}
                    {msg.role === 'ai' && isStreaming && idx === messages.length - 1 && (
                      <motion.span
                        animate={{ opacity: [0, 1, 0] }}
                        transition={{ repeat: Infinity, duration: 0.8 }}
                        style={{ display: 'inline-block', width: '6px', height: '12px', background: '#45cbf8', marginLeft: '4px', verticalAlign: 'middle' }}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div style={styles.ragInputArea}>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything..."
                aria-label="Question"
                style={styles.ragInput}
                onKeyDown={(e) => {

                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    handleSend(input);
                  }
                }}
              />
              <button 
                aria-label={isStreaming ? 'Stop response' : 'Send'}
                disabled={!isStreaming && !input.trim()}
                style={styles.ragSubmitBtn}
                onClick={() => isStreaming ? request.current?.abort() : handleSend(input)}
              >
                {isStreaming ? <Square size={16} /> : <Send size={16} />}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button aria-label="Test Local RAG AI" aria-expanded={isOpen} onClick={toggle}>
        <PixelIcon id="assistant"/>
        <span className="tooltip">Test Local RAG AI</span>
      </button>
    </div>
  );
})

// --- SETTINGS APP COMPONENT ---
const SettingsApp = ({ currentWallpaper, setWallpaper }) => {
  return (
    <div className="display-settings">
      <h2>Display properties</h2>
      <p>Choose a desktop background.</p>
      <div className="wallpaper-options">
        {wallpapers.map(theme => (
          <button key={theme.name} aria-pressed={currentWallpaper === theme.value} onClick={() => setWallpaper(theme.value)}>
            <span className="wallpaper-preview" style={{background:theme.value,backgroundSize:'cover',backgroundPosition:'center'}}/>
            <span>{theme.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

// --- MAIN OS COMPONENT ---
function Clock() {
  const [time, setTime] = useState(new Date())
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 10000)
    return () => clearInterval(timer)
  }, [])
  return <span>{time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
}

export default function PortfolioOS({ closeUI, wallpaper, setWallpaper, gallery=[] }) {
  const [windows, setWindows] = useState([])
  const [launcherOpen, setLauncherOpen] = useState(false)
  const desktopRef = useRef()
  useEffect(() => {
    const root = desktopRef.current
    // Chromium can route wheel input past nested scrollers on a projected CSS 3D surface.
    function wheel(e) {
      if (e.ctrlKey || e.shiftKey || !e.deltaY || e.defaultPrevented) return
      let el = e.target.closest('.study')?.querySelector('article:not([inert])') || e.target
      if (e.target.closest('.study-media')) return
      while (el && el !== root) {
        if (el.scrollHeight > el.clientHeight && /^(auto|scroll)$/.test(getComputedStyle(el).overflowY)) {
          e.preventDefault()
          e.stopPropagation()
          el.scrollTop += e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? el.clientHeight : 1)
          return
        }
        el = el.parentElement
      }
    }
    root.addEventListener('wheel', wheel, {passive:false})
    return () => root.removeEventListener('wheel', wheel)
  }, [])
  const top = useRef(100)
  const [searchQuery, setSearchQuery] = useState('')
  function beginDrag(e, win) {
    focusWindow(win.id)
    const edge = e.target.dataset.edge
    if (win.isMaximized || e.button !== 0 || !e.isPrimary || e.target.closest('button') ||
      (!edge && !e.target.closest('.window-title-bar'))) return

    const el = e.currentTarget
    const desktop = el.parentElement
    // Sample the projected monitor once, then work entirely in desktop coordinates.
    const rect = desktop.getBoundingClientRect()
    const maxX = desktop.clientWidth, maxY = desktop.clientHeight
    el.setPointerCapture(e.pointerId)
    let next
    el.onpointermove = p => {
      next = windowBounds(win, edge, (p.clientX - e.clientX) * maxX / rect.width,
        (p.clientY - e.clientY) * maxY / rect.height, maxX, maxY)
      el.style.transform = 'translate(' + next.x + 'px,' + next.y + 'px)'
      if (edge) {
        el.style.width = next.width + 'px'
        el.style.height = next.height + 'px'
      }
    }
    el.onlostpointercapture = () => {
      el.onpointermove = el.onlostpointercapture = null
      if (next) updateWindow(win.id, next)
    }
  }

  const desktopApps = React.useMemo(() => [
    { 
      id: 'ai_interviewer', name: 'AI_Interviewer.exe', section: 'Projects',
      icon: <MessageSquare size={28} color="#fff" />,
      content: <Study id="persona" />
    },
    { 
      id: 'multimodal_ai', name: 'Multimodal_AI.exe', section: 'Projects',
      icon: <AudioLines size={28} color="#fff" />,
      content: <Study id="hatemm" />
    },
    { 
      id: 'BlindNav', name: 'BlindNav.exe', section: 'Projects',
      icon: <Eye size={28} color="#fff" />,
      content: <Study id="blindnav" />
    },
    { 
      id: 'movie_digger', name: 'Movie_Digger.exe', section: 'Projects',
      icon: <Film size={28} color="#fff" />,
      content: <Study id="movie-digger" />
    },
    ...[
      ['glyph', 'GLYPH', PenTool],
      ['receipt', 'ReceiptQA', Receipt],
      ['combat', 'Adaptive Combat', Swords],
      ['rag', 'Portfolio RAG', Library],
      ['echo', 'Project Echo', Mic]
    ].map(([id, name, Icon]) => ({
      id, name, section: 'Projects', icon: <Icon size={28}/>, content: <Study id={id}/>
    })),
    {id:'claw',name:'Claw Machine',section:'Games',icon:<Gamepad2 size={28}/>,content:<ClawMachineApp/>},
    {
      id: 'aws_badges', name: 'AWS_Cloud.exe', section: 'Profile',
      icon: <Award size={28} color="#fff" />,
      content: <AwsApp /> 
    },
    { 
      id: 'certs', name: 'Certifications.exe', section: 'Profile',
      icon: <FileBadge size={28} color="#fff" />,
      content: <CertsApp /> 
    },
    { 
      id: 'ribbon_journey', name: 'My_Journey.exe', section: 'Profile',
      icon: <MapIcon size={28} color="#fff" />,
      content: <RibbonJourneyApp /> 
    },
    { 
      id: 'github', name: 'GitHub', section: 'Profile',
      icon: <Code size={28} color="#fff" />,
      content: <GithubClone /> 
    },
    { 
      id: 'linkedin', name: 'LinkedIn', section: 'Profile',
      icon: <Briefcase size={28} color="#fff" />,
      content: <LinkedInClone /> 
    },
    { 
      id: 'file_explorer', name: 'Explorer.exe', section: 'Station',
      icon: <Folder size={28} color="#fff" />,
      content: <FileExplorer /> 
    },
    { 
      id: 'settings', name: 'Settings.exe', section: 'Station',
      icon: <Settings size={28} color="#fff" />,
      content: <SettingsApp currentWallpaper={wallpaper} setWallpaper={setWallpaper} />
    },
    {id:'mail',name:'Mail',section:'Station',icon:<Mail size={28}/>,content:<MailApp/>},
    {id:'notes',name:'Station Notes',section:'Station',icon:<FileText size={28}/>,content:<NotesApp/>},
    {id:'album',name:'Mission Album',section:'Station',icon:<ImageIcon size={28}/>,content:<MissionAlbum gallery={gallery}/>}
  ], [wallpaper, setWallpaper, gallery])

  const searchableItems = [
    ...desktopApps,
    { id: 'resume', name: 'Resume.pdf', icon: <FileText size={24} color="#ffaa00" />, isFile: true },
    { id: 'schema', name: 'Architecture_Schema.png', icon: <ImageIcon size={24} color="#ff2a5f" />, isFile: true }
  ]

  const searchResults = searchQuery.trim() === '' ? [] : searchableItems.filter(item => 
    (item.name + ' ' + (item.content?.props.id || '')).toLowerCase().includes(searchQuery.trim().toLowerCase())
  )

  const active = windows.filter(w => !w.isMinimized)
    .reduce((a, b) => !a || b.zIndex > a.zIndex ? b : a, null)

  function handleAppClick(app) {
    setSearchQuery('')
    setLauncherOpen(false)
    const id = app.isFile ? 'file_explorer' : app.id
    if (windows.some(w => w.id === id)) return focusWindow(id)
    const offset = windows.length % 5 * 14
    const win = { id, zIndex: ++top.current, x: 22 + offset, y: 14 + offset,
      width: 880, height: 536, isMaximized: matchMedia('(max-height: 620px)').matches }
    setWindows(prev => [...prev, win])
  }

  function updateWindow(id, changes) {
    setWindows(prev => prev.map(w => w.id === id ? { ...w, ...changes } : w))
  }

  function focusWindow(id) {
    if (active?.id !== id) updateWindow(id, { zIndex: ++top.current, isMinimized: false })
  }

  function toggleMaximize(id) {
    updateWindow(id, { isMaximized: !windows.find(w => w.id === id).isMaximized, zIndex: ++top.current })
  }

  function minimizeWindow(id) {
    document.getElementById('window-' + id)?.querySelectorAll('video').forEach(video => video.pause())
    updateWindow(id, { isMinimized: true })
  }

  const explorer = desktopApps.find(app => app.id === 'file_explorer')
  const stopGlobalEvents = e => e.stopPropagation()
  const open = windows.map(w => ({ ...desktopApps.find(a => a.id === w.id), ...w }))

  return (
    <div style={styles.backdrop} onPointerDown={stopGlobalEvents}>
      <div
        ref={desktopRef} className="os-container" data-fullscreen={!!active?.isMaximized}
        style={{ ...styles.osWrapper, background: wallpaper, backgroundSize: 'cover', backgroundPosition: 'center' }}
        onClick={stopGlobalEvents}
        onKeyDown={e => {
          stopGlobalEvents(e)
          if (e.key === 'Escape') {
            setLauncherOpen(false)
            if (active?.isMaximized) toggleMaximize(active.id)
          }
        }}
        onKeyUp={stopGlobalEvents}
      >
            <header className="os-menu">
              <span className="os-brand"><Moon size={19} fill="currentColor"/> Portfolio<span className="os-brand-keycap">OS</span></span>
              <button onClick={() => handleAppClick(explorer)}>Files</button>
              <button onClick={() => handleAppClick(desktopApps.find(app => app.id === 'settings'))}>Settings</button>
              <button onClick={closeUI}><Power size={16}/> Disconnect</button>
              <div style={styles.searchArea}>
                  <Search size={16} color="#888" style={styles.searchIcon} />
                  <input
                    type="text"
                    aria-label="Search OS" placeholder="Search OS..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Escape') setSearchQuery('')
                      if (e.key === 'Enter' && searchResults.length) handleAppClick(searchResults[0])
                    }}
                    style={styles.searchInput}
                  />

                  {searchResults.length > 0 && (
                    <div className="results" style={styles.searchDropdown}>
                      {searchResults.map((item) => (
                        <button type="button"
                          key={item.id}
                          style={styles.searchResultItem}
                          onClick={() => handleAppClick(item)}
                        >
                          {item.icon}
                          <span>{item.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              <button onClick={()=>handleAppClick(desktopApps.find(app=>app.id==='mail'))} aria-label="Contact me"><Mail size={19}/></button>
            </header>
            <div className="desktop" style={styles.desktop} onClick={() => {setSearchQuery('');setLauncherOpen(false)}}>
              <div className="shortcuts">
                {desktopShortcuts.map(([id,label]) => (
                  <button key={id} onClick={() => handleAppClick(desktopApps.find(app => app.id === id))}>
                    <PixelIcon id={id}/>
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <section className="station-card" aria-label="Portfolio introduction">
                <h1 aria-label="Shekhar Pratyush">
                  {['SHEKHAR','PRATYUSH'].map(word => <span key={word} className="station-name" aria-hidden="true">
                    {[...word].map((letter,index) => <span key={index}>{letter}</span>)}
                  </span>)}
                </h1>
                <p>Engineering portfolio</p>
                <button aria-expanded={launcherOpen} onClick={e => { e.stopPropagation(); setLauncherOpen(value => !value) }}>
                  <Folder size={18}/> Browse applications
                </button>
              </section>

              {open.map((win) => (
                <section key={win.id} id={"window-" + win.id} className="os-window" aria-label={win.name}
                  style={{
                    width: win.isMaximized ? '100%' : win.width,
                    height: win.isMaximized ? '100%' : win.height,
                    transform: win.isMaximized ? 'none' : 'translate(' + win.x + 'px,' + win.y + 'px)',
                    zIndex: win.zIndex,
                    display: win.isMinimized ? 'none' : 'flex', flexDirection: 'column', 
                    backgroundColor: '#1a1a1a', border: win.isMaximized ? 'none' : undefined,
                    overflow: 'hidden'
                  }}
                  onPointerDownCapture={e => beginDrag(e, win)} onFocusCapture={() => focusWindow(win.id)}
                >
                  <div className="window-title-bar" data-active={active?.id===win.id} onDoubleClick={e => { if (!e.target.closest('button')) toggleMaximize(win.id) }}>
                    <PixelIcon id={win.id}/>
                    <strong>{win.name}</strong>
                    <div className="lights">
                      <button aria-label="Minimize" onClick={() => minimizeWindow(win.id)}><Minus /></button>
                      <button aria-label={win.isMaximized ? "Restore" : "Maximize"} onClick={() => toggleMaximize(win.id)}><Square /></button>
                      <button aria-label="Close" onClick={() => setWindows(prev => prev.filter(w => w.id !== win.id))}><X /></button>
                    </div>
                  </div>

                  <div className="window-body" style={{
                    ...styles.windowContent,
                    ...(win.id === 'ribbon_journey' ? { 
                      position: 'relative', 
                      width: '100%', 
                      height: '100%',
                      flex: 1,
                      overflow: 'hidden', 
                      padding: 0 
                    } : {})
                  }}>
                    {win.content}
                  </div>

                {!win.isMaximized && ['n','s','e','w','ne','nw','se','sw'].map(edge =>
                  <i key={edge} data-edge={edge} />)}
                </section>
              ))}
            </div>

            <nav className="dock" aria-label="Taskbar">
              <button className="launch" aria-expanded={launcherOpen} onClick={()=>setLauncherOpen(value=>!value)}>
                <Moon size={23} fill="currentColor"/> Launch <span>▴</span>
              </button>
              {launcherOpen && <div className="launcher">
                <header><Moon size={24}/> <strong>Applications</strong><small>{desktopApps.length} apps</small></header>
                <div className="launcher-apps">
                  {appSections.map(title=><React.Fragment key={title}>
                    <h3>{title}</h3>
                    {desktopApps.filter(app=>app.section===title).map(app=><button key={app.id} onClick={()=>handleAppClick(app)}>
                      <PixelIcon id={app.id}/>
                      <span>{app.name.replace(/\.exe$/,'').replaceAll('_',' ')}</span>
                    </button>)}
                  </React.Fragment>)}
                </div>
                <footer><button onClick={closeUI}><Power size={17}/> Disconnect</button></footer>
              </div>}
              <div className="running-apps">
              {open.map(app => (
                <button key={app.id} aria-label={'Switch to '+app.name}
                  aria-pressed={active?.id === app.id}
                  onClick={() => active?.id === app.id ? minimizeWindow(app.id) : handleAppClick(app)}>
                  <PixelIcon id={app.id}/>
                  <span>{app.name.replace(/\.exe$/,'').replaceAll('_',' ')}</span>
                </button>
              ))}
              </div>
              <FloatingRAGAssistant />
              <div className="system-tray"><span>CONNECTED</span><Clock/></div>
            </nav>
      </div>
    </div>
  )
}

const styles = {
  backdrop: {
    position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', 
    zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center',
    cursor: 'none' 
  },
  osWrapper: {
    width: '100%', height: '100%', 
    display: 'flex', flexDirection: 'column',
    fontFamily: '"IBM Plex Sans", sans-serif',
    color: '#fff', userSelect: 'none',
    overflow: 'clip', backgroundColor: '#000',
    cursor: 'none' 
  },
  desktop: {
    flex: 1, minHeight: 0, isolation: 'isolate', position: 'relative', overflow: 'clip'
  },
  controlBtn: { background: '#333', border: 'none', color: '#fff', cursor: 'none', display: 'flex', alignItems: 'center', padding: '4px', borderRadius: '3px' },
  windowContent: { flexGrow: 1, backgroundColor: '#111', overflowY: 'auto', cursor: 'none' },
  searchArea: { position: 'relative', display: 'flex', alignItems: 'center', width: '220px' },
  searchIcon: { position: 'absolute', left: '12px', pointerEvents: 'none', zIndex: 2 },
  searchInput: {
    width: '100%', backgroundColor: '#e1e7dc', border: '1px solid #172f3c',
    borderRadius: '2px', padding: '6px 15px 6px 35px', color: '#142e39',
    fontFamily: '"IBM Plex Sans", sans-serif',
    fontSize: '0.85rem', outline: 'none', boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.3)', cursor: 'none'
  },
  searchDropdown: {
    position: 'absolute', top: '38px', right: 0, width: '285px',
    backgroundColor: '#1e1e1e', border: '1px solid #333', borderRadius: '8px',
    boxShadow: '0 10px 25px rgba(0,0,0,0.8)', overflow: 'hidden', zIndex: 200
  },
  searchResultItem: {
    display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 15px',
    cursor: 'none', fontSize: '0.9rem', borderBottom: '1px solid #2a2a2a', transition: 'background 0.2s'
  },
  ragChatBox: {
    width: '380px', height: '500px',
    backgroundColor: '#202124',
    border: '1px solid rgba(0, 255, 204, 0.3)',
    borderRadius: '12px',
    display: 'flex', flexDirection: 'column',
    boxShadow: '0 10px 40px rgba(0,0,0,0.8)',
    overflow: 'hidden'
  },
  ragHeader: {
    padding: '15px 20px', backgroundColor: 'rgba(0, 255, 204, 0.1)',
    borderBottom: '1px solid rgba(0, 255, 204, 0.2)',
    display: 'flex', justifyContent: 'space-between', alignItems: 'center'
  },
  // 🚨 FIX: overflowY 'scroll' permanently forces the scroll track, preventing Flexbox vibration
  ragChatArea: {
    flexGrow: 1, padding: '20px', overflowY: 'scroll',
    display: 'flex', flexDirection: 'column', gap: '10px',
    cursor: 'none'
  },
  ragInputArea: {
    padding: '15px', borderTop: '1px solid rgba(255,255,255,0.1)',
    display: 'flex', gap: '10px', backgroundColor: 'rgba(0,0,0,0.5)'
  },
  ragInput: {
    flexGrow: 1, backgroundColor: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.1)', borderRadius: '20px',
    padding: '10px 15px', color: '#fff', fontSize: '0.85rem',
    outline: 'none', cursor: 'none'
  },
  ragSubmitBtn: {
    backgroundColor: '#3e81f5', color: '#000', border: 'none',
    width: '40px', height: '40px', borderRadius: '50%',
    display: 'flex', justifyContent: 'center', alignItems: 'center',
    cursor: 'none', transition: 'opacity 0.2s'
  }
}
