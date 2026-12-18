// One reusable, low-resolution raster. Only the signal moves, never the text.
export function tune(canvas) {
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
      const gain = .86 + Math.random() * .14 - band * .22
      for (let x = 0; x < width; x++) {
        const n = Math.random()
        const v = (n * n * 155 + 9 + band * 49) * gain
        pixels[i++] = v
        pixels[i++] = v
        pixels[i++] = v
        pixels[i++] = 255
      }
    }
    ctx.putImageData(frame, 0, 0)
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
