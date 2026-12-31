import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveConfig } from '../src/host/config.js'
import { Dispatcher } from '../src/host/dispatcher.js'

function leadHarness(resume, live = new Map()) {
  const ctx = {
    get(name) {
      if (name === 'agents') return { get: (id) => live.get(id), resume }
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

test('ensureLead coalesces concurrent resumes', async () => {
  let calls = 0
  const { dispatcher, live } = leadHarness(async ({ resumeSessionId }) => {
    calls += 1
    await new Promise((resolve) => setTimeout(resolve, 20))
    const agent = { id: resumeSessionId }
    live.set(resumeSessionId, agent)
    return { id: resumeSessionId, agent, handle: { dispose() {} } }
  })
  const board = { sessionId: 'session-a' }
  const [first, second] = await Promise.all([dispatcher.ensureLead(board), dispatcher.ensureLead(board)])
  assert.equal(calls, 1)
  assert.strictEqual(first, second)
  assert.strictEqual(await dispatcher.ensureLead(board), live.get('session-a'))
  assert.equal(calls, 1)
})

test('ensureLead adopts a live session when the previous write handle is still closing', async () => {
  let calls = 0
  const live = new Map()
  const { dispatcher } = leadHarness(async ({ resumeSessionId }) => {
    calls += 1
    const agent = { id: resumeSessionId }
    setTimeout(() => live.set(resumeSessionId, agent), 30)
    throw new Error(`session "${resumeSessionId}" is already owned by an active write handle`)
  }, live)
  const result = await dispatcher.ensureLead({ sessionId: 'session-a' })
  assert.equal(calls, 1)
  assert.equal(result.id, 'session-a')
})
