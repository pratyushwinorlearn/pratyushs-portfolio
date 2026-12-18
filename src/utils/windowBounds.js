const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, Math.round(n)))

export function windowBounds({ x, y, width, height }, edge, dx, dy, maxX, maxY) {
  if (!edge) return {
    x: clamp(x + dx, 0, maxX - width),
    y: clamp(y + dy, 0, maxY - height), width, height
  }
  const right = x + width, bottom = y + height
  if (edge.includes('w')) x = clamp(x + dx, 0, right - 500)
  if (edge.includes('n')) y = clamp(y + dy, 0, bottom - 400)
  width = edge.includes('e') ? clamp(width + dx, 500, maxX - x) : right - x
  height = edge.includes('s') ? clamp(height + dy, 400, maxY - y) : bottom - y
  return { x, y, width, height }
}
