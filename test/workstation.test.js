import test from 'node:test'
import assert from 'node:assert/strict'
import {SCREEN,SCREEN_WORLD,TERMINAL_FOV,terminalHeightRatio,terminalView,stationLightMix} from '../src/utils/workstation.js'

test('terminal camera centers and fits the CRT on desktop and mobile',()=>{
  for(const aspect of [16/9,21/9,4/3,1,.65]) {
    const camera=terminalView(aspect)
    assert.equal(camera[1],SCREEN_WORLD[1])
    assert.equal(camera[2],SCREEN_WORLD[2])
    const height=2*(SCREEN_WORLD[0]-camera[0])*Math.tan(TERMINAL_FOV*Math.PI/360)
    assert.ok(Math.abs(terminalHeightRatio(aspect)-SCREEN.height/height)<.000001)
    assert.ok(SCREEN.height/height<=.840001)
    assert.ok(SCREEN.width/(height*aspect)<=.880001)
  }
})

test('station lighting fades smoothly through the doorway and returns outside',()=>{
  assert.equal(stationLightMix({x:1.7,z:-4}),0)
  assert.equal(stationLightMix({x:1.7,z:0}),1)
  const samples=Array.from({length:17},(_,i)=>stationLightMix({x:1.7,z:-3+i*.15}))
  for(let i=1;i<samples.length;i++) {
    assert.ok(samples[i]>=samples[i-1])
    assert.ok(samples[i]-samples[i-1]<.15)
  }
  assert.equal(stationLightMix({x:6,z:-4}),1)
})
