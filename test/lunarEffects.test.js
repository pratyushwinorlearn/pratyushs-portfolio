import test from 'node:test'
import assert from 'node:assert/strict'
import {createImprintTrail,createDust,dustPosition,LUNAR_GRAVITY} from '../src/utils/lunarEffects.js'
import {groundHeight} from '../src/utils/lunarTerrain.js'

test('footprints follow crater relief and retain a bounded trail',()=>{
  const trail=createImprintTrail(2,.19,.34)
  assert.equal(trail.stamp({x:0,z:-4,heading:0}),false)
  for(const x of [3,3.4,3.8]) assert.equal(trail.stamp({x,z:8.5,heading:.8}),true)
  assert.equal(trail.geometry.drawRange.count,2*6*8*6)
  const positions=trail.geometry.attributes.position
  for(let i=0;i<positions.count;i++) {
    const ground=groundHeight(positions.getX(i),positions.getZ(i))
    assert.ok(Math.abs(positions.getY(i)-ground-.009)<.0001)
  }
})

test('dust follows a lunar ballistic trajectory with no horizontal drag',()=>{
  const p={x:0,y:0,z:0,vx:.4,vy:.81,vz:-.1}
  assert.equal(LUNAR_GRAVITY,1.62)
  assert.ok(dustPosition(p,.5).y>.2)
  const impact=dustPosition(p,1)
  assert.ok(Math.abs(impact.y)<1e-8)
  assert.equal(impact.x,.4)
  assert.equal(impact.z,-.1)
  const dust=createDust()
  dust.emit({x:2,z:9,heading:0,strength:1,outside:true,landing:true})
  assert.ok(dust.geometry.drawRange.count>0)
  for(let i=0;i<30;i++) dust.step(.1)
  assert.equal(dust.geometry.drawRange.count,0)
})
