import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { PerspectiveCamera } from 'three'
import { studies } from '../src/components/studies.js'
import { photoRenderer } from '../src/components/photoRender.js'

test('each study has its own repository and local media', () => {
  const repos = new Set()
  for (const study of Object.values(studies)) {
    assert.ok(study.repo && study.source && !repos.has(study.repo))
    repos.add(study.repo)
    for (const file of [study.cover, ...(study.figures || []).map(([file]) => file)]) {
      assert.ok(existsSync('public/studies/' + file + '.webp'),file)
    }
    if (study.video) assert.ok(existsSync('public/videos/' + study.video + '.mp4'))
    for (const [,value] of study.bars || []) assert.ok(value >= 0 && value <= 100)
  }
})

test('a failed 4K readback releases both targets and restores the preview camera', () => {
  const camera = new PerspectiveCamera(60,4/3)
  let target, disposed = 0
  const gl = {
    setRenderTarget(next) {
      target = next
      target?.addEventListener('dispose',()=>disposed++)
    },
    render() {},
    readRenderTargetPixels() {
      assert.equal(camera.aspect,16/9)
      assert.deepEqual([target.width,target.height],[3840,2160])
      throw new Error('readback')
    }
  }
  const renderer = photoRenderer(gl,{},camera)
  assert.throws(()=>renderer.capture({width:3840}),/readback/)
  assert.equal(disposed,2)
  assert.equal(camera.aspect,4/3)
  assert.equal(target,null)
  renderer.dispose()
})
