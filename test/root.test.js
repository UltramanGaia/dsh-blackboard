import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveConfig } from '../src/host/config.js'
import { Dispatcher } from '../src/host/dispatcher.js'

function rootHarness(resume, live = new Map()) {
  const ctx = {
    get(name) {
      if (name === 'agents') {
        return {
          get: (id) => live.get(id),
          resume,
        }
      }
      return undefined
    },
  }
  const dispatcher = new Dispatcher({
    ctx,
    store: null,
    config: resolveConfig({}),
    runner: null,
    logger: { info() {}, warn() {} },
  })
  return { dispatcher, live }
}

test('ensureRoot coalesces concurrent resumes and recovers a stale cache', async () => {
  let calls = 0
  let serial = 0
  const { dispatcher, live } = rootHarness(async ({ resumeSessionId }) => {
    calls += 1
    await new Promise((resolve) => setTimeout(resolve, 20))
    const agent = { id: resumeSessionId }
    live.set(resumeSessionId, agent)
    serial += 1
    return { id: resumeSessionId, agent, handle: { dispose() {} } }
  })
  const board = { sessionId: 'session-a', rootSessionId: 'root-a' }
  const [first, second] = await Promise.all([dispatcher.ensureRoot(board), dispatcher.ensureRoot(board)])
  assert.equal(calls, 1)
  assert.strictEqual(first, second)

  live.delete('root-a')
  const recovered = await dispatcher.ensureRoot(board)
  assert.equal(calls, 2)
  assert.equal(serial, 2)
  assert.strictEqual(recovered, live.get('root-a'))
})

test('ensureRoot adopts a live root when the previous write handle is still closing', async () => {
  let calls = 0
  const live = new Map()
  const { dispatcher } = rootHarness(async ({ resumeSessionId }) => {
    calls += 1
    const agent = { id: resumeSessionId }
    setTimeout(() => live.set(resumeSessionId, agent), 30)
    throw new Error(`session "${resumeSessionId}" is already owned by an active write handle`)
  }, live)
  const board = { sessionId: 'session-a', rootSessionId: 'root-a' }
  const result = await dispatcher.ensureRoot(board)
  assert.equal(calls, 1)
  assert.equal(result.id, 'root-a')
})
