import React, { useState, useEffect, useRef } from 'react'
import { windowBounds } from '../utils/windowBounds'
import { motion, AnimatePresence } from 'framer-motion'
import { PenTool, Receipt, Swords, Library, Mic, Moon, Power, Folder, Terminal, Code, Briefcase, Mail, Search, FileText, Image as ImageIcon, X, Minus, Square, Award, Settings, Map as MapIcon, Bot, Send, MessageSquare, FileBadge } from 'lucide-react'
import { readChat } from '../utils/chat'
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
        <span className="tile"><MessageSquare size={28} /></span>
        <span className="tooltip">Test Local RAG AI</span>
      </button>
    </div>
  );
})

// --- SETTINGS APP COMPONENT ---
const SettingsApp = ({ currentWallpaper, setWallpaper }) => {
  const themes = [
    { id: 'default', name: 'Default OS Theme', type: 'image', value: 'url("/desktopwallpaper.png")' },
    { id: 'flowers', name: 'Sisters\' Flower Art', type: 'image', value: null },
    { id: 'cyber', name: 'Cyberpunk Neon', type: 'gradient', value: 'linear-gradient(135deg, #1a0010 0%, #ff2a5f 100%)' },
    { id: 'matrix', name: 'Terminal Green', type: 'gradient', value: 'linear-gradient(135deg, #001a0a 0%, #00ffcc 100%)' },
    { id: 'ocean', name: 'Deep Ocean', type: 'gradient', value: 'linear-gradient(135deg, #000a1a 0%, #0077b5 100%)' },
    { id: 'void', name: 'Absolute Void', type: 'color', value: '#050505' }
  ]

  return (
    <div style={{ padding: '20px', color: '#fff', fontFamily: 'monospace' }}>
      <h2 style={{ color: '#00ffcc', borderBottom: '1px solid #333', paddingBottom: '10px', marginTop: 0 }}>System Personalization</h2>
      <p style={{ color: '#888', marginBottom: '20px' }}>Select a desktop background to apply immediately.</p>
      
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '15px' }}>
        {themes.map(theme => (
          <div 
            key={theme.id}
            aria-disabled={!theme.value} onClick={() => theme.value && setWallpaper(theme.value)}
            style={{
              padding: '15px',
              border: currentWallpaper === theme.value ? '2px solid #00ffcc' : '1px solid #333',
              borderRadius: '8px',
              backgroundColor: '#1a1a1a',
              cursor: 'none',
              transition: 'all 0.2s',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}
          >
            <div style={{ 
              width: '100%', 
              height: '80px', 
              background: theme.value,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              borderRadius: '4px',
              border: '1px solid #000'
            }} />
            <span style={{ fontSize: '0.9rem', color: currentWallpaper === theme.value ? '#00ffcc' : '#ccc' }}>
              {theme.name}{!theme.value && ' (unavailable)'}
            </span>
          </div>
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

export default function PortfolioOS({ closeUI, wallpaper, setWallpaper }) {
  const [windows, setWindows] = useState([])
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
      id: 'ai_interviewer', name: 'AI_Interviewer.exe', 
      icon: <Terminal size={28} color="#fff" />, bg: 'linear-gradient(135deg, #8E2DE2 0%, #4A00E0 100%)',
      content: <Study id="persona" />
    },
    { 
      id: 'multimodal_ai', name: 'Multimodal_AI.exe', 
      icon: <Terminal size={28} color="#fff" />, bg: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
      content: <Study id="hatemm" />
    },
    { 
      id: 'BlindNav', name: 'BlindNav.exe', 
      icon: <Terminal size={28} color="#fff" />, bg: 'linear-gradient(135deg, #FF416C 0%, #FF4B2B 100%)',
      content: <Study id="blindnav" />
    },
    { 
      id: 'movie_digger', name: 'Movie_Digger.exe', 
      icon: <Terminal size={28} color="#fff" />, bg: 'linear-gradient(135deg, #f12711 0%, #f5af19 100%)',
      content: <Study id="movie-digger" />
    },
    ...[
      ['glyph', 'GLYPH', PenTool, '#363a42'],
      ['receipt', 'ReceiptQA', Receipt, '#2a765d'],
      ['combat', 'Adaptive Combat', Swords, '#af402f'],
      ['rag', 'Portfolio RAG', Library, '#435bc1'],
      ['echo', 'Project Echo', Mic, '#0c5177']
    ].map(([id, name, Icon, bg]) => ({
      id, name, bg, icon: <Icon size={28}/>, content: <Study id={id}/>
    })),
    {
      id: 'aws_badges', name: 'AWS_Cloud.exe', 
      icon: <Award size={28} color="#fff" />, bg: 'linear-gradient(135deg, #FF9900 0%, #FFB03A 100%)', 
      content: <AwsApp /> 
    },
    { 
      id: 'certs', name: 'Certifications.exe', 
      icon: <FileBadge size={28} color="#fff" />, bg: 'linear-gradient(135deg, #FDB99B 0%, #CF8BF3 100%)', 
      content: <CertsApp /> 
    },
    { 
      id: 'ribbon_journey', name: 'My_Journey.exe', 
      icon: <MapIcon size={28} color="#fff" />, bg: 'linear-gradient(135deg, #8338ec 0%, #3a0ca3 100%)',
      content: <RibbonJourneyApp /> 
    },
    { 
      id: 'github', name: 'GitHub', 
      icon: <Code size={28} color="#fff" />, bg: 'linear-gradient(135deg, #2b3137 0%, #181c20 100%)', 
      content: <GithubClone /> 
    },
    { 
      id: 'linkedin', name: 'LinkedIn', 
      icon: <Briefcase size={28} color="#fff" />, bg: 'linear-gradient(135deg, #0077b5 0%, #00a0dc 100%)', 
      content: <LinkedInClone /> 
    },
    { 
      id: 'file_explorer', name: 'Explorer.exe', 
      icon: <Folder size={28} color="#fff" />, bg: 'linear-gradient(135deg, #ffc837 0%, #ff8008 100%)', 
      content: <FileExplorer /> 
    },
    { 
      id: 'settings', name: 'Settings.exe', 
      icon: <Settings size={28} color="#fff" />, bg: 'linear-gradient(135deg, #4b6cb7 0%, #182848 100%)', 
      content: <SettingsApp currentWallpaper={wallpaper} setWallpaper={setWallpaper} />
    }
  ], [wallpaper, setWallpaper])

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
  const dock = [explorer, ...desktopApps.filter(app => app !== explorer)]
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
          if (e.key === 'Escape' && active?.isMaximized) toggleMaximize(active.id)
        }}
        onKeyUp={stopGlobalEvents}
      >
            <header className="os-menu">
              <Moon fill="currentColor" size={21} />
              <strong>{open.find(app => app.id === active?.id)?.name || 'Portfolio OS'}</strong>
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
              <a href="mailto:pratyushqgis22@gmail.com" aria-label="Contact me"><Mail size={21}/></a>
              <Clock />
            </header>
            <div className="desktop" style={styles.desktop} onClick={() => setSearchQuery('')}>
              <div className="shortcuts">
                {desktopApps.slice(0, 9).map(app => (
                  <button key={app.id} onClick={() => handleAppClick(app)}>
                    <span className="tile" style={{ background: app.bg }}>{app.icon}</span>
                    {app.name}
                  </button>
                ))}
              </div>

              {open.map((win) => (
                <section key={win.id} id={"window-" + win.id} className="os-window" aria-label={win.name}
                  style={{
                    width: win.isMaximized ? '100%' : win.width,
                    height: win.isMaximized ? '100%' : win.height,
                    transform: win.isMaximized ? 'none' : 'translate(' + win.x + 'px,' + win.y + 'px)',
                    zIndex: win.zIndex,
                    display: win.isMinimized ? 'none' : 'flex', flexDirection: 'column', 
                    backgroundColor: '#1a1a1a', border: win.isMaximized ? 'none' : '1px solid #444', borderRadius: win.isMaximized ? '0px' : '8px',
                    overflow: 'hidden', boxShadow: '0 10px 30px rgba(0,0,0,0.7)' 
                  }}
                  onPointerDownCapture={e => beginDrag(e, win)} onFocusCapture={() => focusWindow(win.id)}
                >
                  <div className="window-title-bar" onDoubleClick={e => { if (!e.target.closest('button')) toggleMaximize(win.id) }}>
                    <div className="lights">
                      <button aria-label="Close" onClick={() => setWindows(prev => prev.filter(w => w.id !== win.id))}><X /></button>
                      <button aria-label="Minimize" onClick={() => minimizeWindow(win.id)}><Minus /></button>
                      <button aria-label={win.isMaximized ? "Restore" : "Maximize"} onClick={() => toggleMaximize(win.id)}><Square /></button>
                    </div>
                    {React.cloneElement(win.icon, { size: 16 })}
                    <strong>{win.name}</strong>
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

            <nav className="dock" aria-label="Dock">
              {dock.map(app => (
                <button key={app.id} aria-label={app.name} data-open={windows.some(w => w.id === app.id)}
                  aria-pressed={active?.id === app.id}
                  onClick={() => active?.id === app.id ? minimizeWindow(app.id) : handleAppClick(app)}>
                  <span className="tile" style={{ background: app.bg }}>{app.icon}</span>
                  <span className="tooltip">{app.name}</span>
                </button>
              ))}
              <FloatingRAGAssistant />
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
    fontFamily: '"Segoe UI", Tahoma, Geneva, Verdana, sans-serif',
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
    width: '100%', backgroundColor: '#1a1a1a', border: '1px solid #333',
    borderRadius: '20px', padding: '6px 15px 6px 35px', color: '#fff',
    fontFamily: '"Segoe UI", Tahoma, Geneva, Verdana, sans-serif',
    fontSize: '0.85rem', outline: 'none', boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.5)', cursor: 'none' 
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