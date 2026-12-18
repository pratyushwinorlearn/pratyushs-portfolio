const bars = [[219,217,211],[226,206,23],[24,205,208],[27,189,44],[191,38,182],[211,43,34],[37,48,184]]

// One reusable, low-resolution raster. Only the signal moves, never the text.
export function tune(canvas, color = false, onFrame) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const { width, height } = canvas
  const frame = ctx.createImageData(width, height)
  const pixels = frame.data
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let timer, t = 0
  function draw() {
    if (document.hidden && t) return
    const roll = (t * 3) % (height + 36) - 18
    for (let y = 0, i = 0; y < height; y++) {
      const band = Math.max(0, 1 - Math.abs(y - roll) / 18)
      const shift = color ? Math.sin(y * .1 + t * .3) * 2 + (Math.random() - .5) * (6 + band * 55)
        + Math.sin(y * .043 - t * .2) * 5 : 0
      const gain = .86 + Math.random() * .14 - band * .22
      for (let x = 0; x < width; x++) {
        const n = Math.random()
        if (color) {
          const u = (x + shift + width) % width
          const rgb = bars[Math.floor(u * 7 / width)]
          const noise = (n - .5) * (57 + band * 65)
          pixels[i++] = bars[Math.floor((u + 2) % width * 7 / width)][0] * gain + noise
          pixels[i++] = rgb[1] * gain + noise
          pixels[i++] = bars[Math.floor((u + width - 2) % width * 7 / width)][2] * gain + noise
        } else {
          const v = (n * n * 155 + 9 + band * 49) * gain
          pixels[i++] = v
          pixels[i++] = v
          pixels[i++] = v
        }
        pixels[i++] = 255
      }
    }
    ctx.putImageData(frame, 0, 0)
    onFrame?.()
    t++
  }
  function start() {
    clearInterval(timer)
    draw()
    if (!motion.matches) timer = setInterval(draw, 60)
  }
  start()
  motion.addEventListener('change', start)
  return () => {
    clearInterval(timer)
    motion.removeEventListener('change', start)
  }
}
