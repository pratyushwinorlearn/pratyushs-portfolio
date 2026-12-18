import { tune } from './signal'

const panel = document.querySelector('#station')
const stop = tune(panel.querySelector('canvas'))
const progress = panel.querySelector('progress')
const status = panel.querySelector('[role=status]')
const button = panel.querySelector('button')
let failed = false
const timeout = setTimeout(fail, 120000)

export function advance(value, message) {
  if (failed || value < progress.value) return
  progress.value = value
  panel.querySelector('output').textContent = value + '%'
  if (status.textContent !== message) status.textContent = message
}

export function fail() {
  failed = true
  panel.querySelector('canvas').style.animationPlayState = 'paused'
  clearTimeout(timeout)
  stop()
  document.exitPointerLock?.()
  panel.style.pointerEvents = 'auto'
  panel.hidden = false
  panel.querySelector('h1').textContent = 'SIGNAL LOST'
  status.textContent = 'ENVIRONMENT UNAVAILABLE'
  button.hidden = false
  button.textContent = 'RETRY'
  button.onclick = e => {
    e.stopPropagation()
    location.reload()
  }
}

export function ready(start) {
  if (failed) return
  clearTimeout(timeout)
  stop()
  advance(100, 'SIGNAL ESTABLISHED')
  panel.querySelector('h1').textContent = 'ENVIRONMENT READY'
  panel.querySelector('canvas').style.animationPlayState = 'paused'
  start()
  panel.style.pointerEvents = 'none'
  panel.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220
  }).onfinish = () => {
    panel.hidden = !failed
    panel.querySelector('canvas').width = 0
  }
}

import('./main.jsx').catch(fail)
