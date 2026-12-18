import test from 'node:test'
import assert from 'node:assert/strict'
import { readChat } from '../src/utils/chat.js'
import { windowBounds } from '../src/utils/windowBounds.js'

test('drag and resize keep all edges inside the floating display above the taskbar', () => {
  const win = { x: 30, y: 50, width: 900, height: 600 }
  for (const edge of ['', 's', 'n', 'e', 'w', 'sw', 'se', 'nw', 'ne']) {
    for (const delta of [-2000, 2000]) {
      const { x, y, width, height } = windowBounds(win, edge, delta, delta, 1000, 699)
      assert.ok(x >= 0 && y >= 0 && width >= 500 && height >= 400)
      assert.ok(x + width <= 1000 && y + height <= 699)
    }
  }
  assert.equal(windowBounds(win, 'w', 100, 0, 1000, 699).width, 800)
})

test('RAG preserves UTF-8, spacing and multiline SSE data across byte boundaries', async () => {
  const bytes = new TextEncoder().encode(': ping\r\n\r\ndata: Moon\r\n\r\ndata:  🌑\r\ndata: next\r\n\r\ndata: [DONE]\n\n')
  const response = new Response(new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte))
      controller.close()
    }
  }))
  let result = ''
  await readChat(response, token => { result += token })
  assert.equal(result, 'Moon 🌑\nnext')
})

test('RAG rejects offline, empty and interrupted streams', async () => {
  for (const response of [new Response('', { status: 503 }), new Response(''), new Response('data: partial')])
    await assert.rejects(readChat(response, () => {}))
})
