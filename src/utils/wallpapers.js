const orbitalColors = [[0, '#356d91'], [.38, '#152e4d'], [.79, '#071526']]
const nightColors = [[0, '#122d23'], [.48, '#254b40'], [1, '#071b17']]
const cssStops = stops => stops.map(([offset,color]) => `${color} ${offset * 100}%`).join(', ')

export const wallpapers = [
  { name: 'Surface Survey', image: '/lunar-survey.jpg' },
  { name: 'Green Hills', image: '/green-hills.jpg' },
  { name: 'AMOUR', image: '/desktopwallpaper.png' },
  { name: 'Orbital Blue', value: `radial-gradient(ellipse at 72% 25%, ${cssStops(orbitalColors)})`,
    paint(ctx, width, height) {
      const x = .72 * width, y = .25 * height
      const rx = .72 * width * Math.SQRT2, ry = .75 * height * Math.SQRT2
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(rx, ry)
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
      orbitalColors.forEach(([offset,color]) => gradient.addColorStop(offset, color))
      ctx.fillStyle = gradient
      ctx.fillRect(-x / rx, -y / ry, width / rx, height / ry)
      ctx.restore()
    } },
  { name: 'Night Vision', value: `linear-gradient(150deg, ${cssStops(nightColors)})`,
    paint(ctx, width, height) {
      const dx = .5, dy = Math.sqrt(3) / 2
      const length = (width * dx + height * dy) / 2
      const gradient = ctx.createLinearGradient(width / 2 - dx * length, height / 2 - dy * length,
        width / 2 + dx * length, height / 2 + dy * length)
      nightColors.forEach(([offset,color]) => gradient.addColorStop(offset, color))
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, width, height)
    } },
  { name: 'Deep Space', value: '#090e16' }
].map(theme => ({ ...theme, value: theme.image ? 'url("' + theme.image + '")' : theme.value }))

export const defaultWallpaper = wallpapers[0]
