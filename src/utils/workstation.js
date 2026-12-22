export const DESK_ORIGIN = [3.56, 0, -4.08]
export const SCREEN = {x:-.17,y:1.295,z:.292,width:.55,height:.4125}
export const SCREEN_WORLD = [DESK_ORIGIN[0]-SCREEN.z,SCREEN.y,DESK_ORIGIN[2]+SCREEN.x]
export const TERMINAL_FOV = 48

export const desktopShortcuts = [
  ['file_explorer', 'Explorer'], ['ribbon_journey', 'My Journey'], ['ai_interviewer', 'AI Interviewer'],
  ['github', 'GitHub'], ['settings', 'Settings'], ['mail', 'Mail'], ['album', 'Mission Album'],
  ['notes', 'Station Notes'], ['claw', 'Claw Machine'],
]

export function terminalHeightRatio(aspect) {
  return Math.min(.84, .88 * Math.max(.5, aspect) * SCREEN.height / SCREEN.width)
}

export function terminalView(aspect) {
  const distance = SCREEN.height / (terminalHeightRatio(aspect) * 2 * Math.tan(TERMINAL_FOV * Math.PI / 360))
  return [SCREEN_WORLD[0]-distance,SCREEN_WORLD[1],SCREEN_WORLD[2]]
}

export function stationLightMix({x,z}) {
  const distance=Math.max(z+2.518,x-4,-2.63-x,-6.23-z)
  const t=Math.max(0,Math.min(1,(distance+.35)/1.6))
  return t*t*(3-2*t)
}
