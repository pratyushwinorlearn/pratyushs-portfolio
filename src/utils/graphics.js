export const graphicsProfiles = {
  low: { dpr: [0.65, 0.9], shadowSize: 0 },
  balanced: { dpr: [0.8, 1.25], shadowSize: 1024 },
  high: { dpr: [1, 1.5], shadowSize: 2048 }
}

export function resolveGraphics(preference, touch) {
  return graphicsProfiles[Object.hasOwn(graphicsProfiles, preference) ? preference : touch ? 'balanced' : 'high']
}

export function savedGraphics() {
  try {
    const value = localStorage.getItem('portfolio.graphics')
    if (Object.hasOwn(graphicsProfiles, value)) return value
  } catch {}
  return 'auto'
}
