import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolveConfig } from '../src/host/config.js'
import { openDatabase } from '../src/host/db.js'
import { Store } from '../src/host/store.js'
import { Dispatcher } from '../src/host/dispatcher.js'

function harness(scripts) {
  const directory = mkdtempSync(join(tmpdir(), 'dsh-bb-disp-'))
  const db = openDatabase(join(directory, 'board.db'))
  const store = new Store(db)
  const config = resolveConfig({
    dataDir: directory,
    runtime: { interval: 0.5, maxWorkers: 4, maxRunningBoards: 2, maxBoardWorkers: 4 },
    tasks: {
      bootstrap: { timeout: 2, concludeTimeout: 1 },
      reason: { timeout: 2, maxIntents: 2 },
      explore: { timeout: 2, concludeTimeout: 1 },
    },
    workspace: { root: join(directory, 'workspaces') },
  })
  const calls = []
  const runner = {
    async run(options) {
      calls.push({ taskType: options.taskType, intentId: options.intent?.id })
      const script = scripts.shift()
      if (script === undefined) throw new Error(`unexpected worker call: ${options.taskType}`)
      return script(options)
    },
  }
  const ctx = {
    get(name) {
      if (name === 'agents') return { get: () => undefined }
      return undefined
    },
  }
  const dispatcher = new Dispatcher({ ctx, store, config, runner, logger: { info() {}, warn() {} } })
  dispatcher.ensureLead = async () => ({ id: 'session-a' })
  return {
    store,
    dispatcher,
    calls,
    async settle(limit = 200) {
      for (let index = 0; index < limit; index += 1) {
        await dispatcher.tick()
        if (dispatcher.running.size === 0) {
          await new Promise((resolve) => setTimeout(resolve, 5))
          if (dispatcher.running.size === 0) return
        }
        await new Promise((resolve) => setTimeout(resolve, 5))
      }
      throw new Error('dispatcher did not settle')
    },
    close() {
      db.close()
      rmSync(directory, { recursive: true, force: true })
    },
  }
}

test('bootstrap success writes a fact and completes the blackboard', async () => {
  const h = harness([
    () => ({
      status: 'success',
      phase: 'execute',
      parsed: { kind: 'complete', data: { factDescription: 'got the flag', completeDescription: 'goal met' } },
    }),
  ])
  try {
    const board = h.store.createBoard({ sessionId: 'session-a', origin: 'target', goal: 'flag' })
    await h.settle()
    assert.equal(h.store.getBoard('session-a').status, 'completed')
    const detail = h.store.detail('session-a')
    assert.equal(detail.facts.length, 3)
    assert.equal(detail.facts[2].description, 'got the flag')
    assert.equal(h.calls.length, 1)
    assert.equal(h.calls[0].taskType, 'bootstrap')
  } finally {
    h.close()
  }
})

test('runs reason -> explore -> reason and completes', async () => {
  const h = harness([
    // bootstrap conclude fallback: fact only
    () => ({ status: 'success', phase: 'conclude', parsed: { kind: 'fact', data: 'found a login page' } }),
    // reason proposes one intent
    () => ({ status: 'success', phase: 'execute', parsed: { kind: 'intents', data: [{ from: ['f001'], description: 'try default credentials' }] } }),
    // explore concludes
    () => ({ status: 'success', phase: 'execute', parsed: { kind: 'fact', data: 'admin:admin works' } }),
    // reason completes
    () => ({ status: 'success', phase: 'execute', parsed: { kind: 'complete', data: { from: ['f002'], description: 'flag reached' } } }),
  ])
  try {
    const board = h.store.createBoard({ sessionId: 'session-a', origin: 'target', goal: 'flag' })
    for (let round = 0; round < 8 && h.store.getBoard('session-a').status !== 'completed'; round += 1) {
      await h.settle()
    }
    assert.equal(h.store.getBoard('session-a').status, 'completed')
    assert.deepEqual(h.calls.map((call) => call.taskType), ['bootstrap', 'reason', 'explore', 'reason'])
    const detail = h.store.detail('session-a')
    assert.equal(detail.facts.length, 4)
    assert.equal(detail.intents.find((intent) => intent.to === 'goal').from[0], 'f002')
  } finally {
    h.close()
  }
})

test('stopping a blackboard cancels its running task and releases the claim', async () => {
  const h = harness([
    (options) => new Promise((resolve) => {
      options.signal.addEventListener('abort', () => resolve({ status: 'cancelled', phase: 'execute' }), { once: true })
    }),
  ])
  try {
    const board = h.store.createBoard({ sessionId: 'session-a', origin: 'target', goal: 'flag' })
    await h.dispatcher.tick()
    assert.equal(h.dispatcher.running.size, 1)
    h.store.updateStatus('session-a', 'stopped')
    h.dispatcher.cancelBoard('session-a')
    await h.settle()
    assert.equal(h.dispatcher.running.size, 0)
    const detail = h.store.detail('session-a')
    const bootstrap = detail.intents.find((intent) => intent.description === 'bootstrap')
    assert.equal(bootstrap.worker, null)
  } finally {
    h.close()
  }
})

test('a rejected worker cools down instead of retrying immediately', async () => {
  const h = harness([
    () => ({ status: 'rejected', phase: 'execute' }),
  ])
  try {
    const board = h.store.createBoard({ sessionId: 'session-a', origin: 'target', goal: 'flag' })
    await h.settle()
    assert.equal(h.store.getBoard('session-a').status, 'active')
    const runs = h.store.listRuns('session-a')
    assert.equal(runs[0].status, 'rejected')
    // The cooldown is in memory; a second tick must not start a new worker.
    await h.dispatcher.tick()
    await h.dispatcher.tick()
    assert.equal(h.dispatcher.running.size, 0)
  } finally {
    h.close()
  }
})
