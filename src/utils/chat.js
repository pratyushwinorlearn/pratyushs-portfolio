// EventSource cannot POST. Preserve split UTF-8 characters and multiline SSE events.
export async function readChat(response, append) {
  if (!response.ok || !response.body) throw Error('AI service unavailable')
  let buffer = ''
  let received = false
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    buffer += chunk
    const events = buffer.split(/\r?\n\r?\n/)
    buffer = events.pop()
    for (const event of events) {
      const token = event.split(/\r?\n/).filter(line => line.startsWith('data:'))
        .map(line => line.replace(/^data: ?/, '')).join('\n')
      if (token === '[DONE]') {
        if (!received) throw Error('Empty stream')
        return
      }
      if (token) {
        received = true
        append(token)
      }
    }
  }
  if (!received || buffer.trim()) throw Error('Incomplete response')
}
