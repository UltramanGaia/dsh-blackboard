import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase } from '../src/host/db.js'
import { Store } from '../src/host/store.js'

function fixture() {
  const directory = mkdtempSync(join(tmpdir(), 'dsh-bb-'))
  const db = openDatabase(join(directory, 'board.db'))
  const store = new Store(db)
  return {
    store,
    close() {
      db.close()
      rmSync(directory, { recursive: true, force: true })
    },
  }
}

test('creates a session-keyed blackboard with origin, goal and hints', () => {
  const { store, close } = fixture()
  try {
    const board = store.createBoard({
      sessionId: 'session-a',
      origin: 'target',
      goal: 'flag',
      hints: [{ content: 'look at web', creator: 'human' }],
    })
    assert.equal(board.sessionId, 'session-a')
    assert.equal(board.status, 'active')
    const detail = store.detail(board.sessionId)
    assert.deepEqual(detail.facts.map((fact) => [fact.id, fact.description]), [
      ['origin', 'target'],
      ['goal', 'flag'],
    ])
    assert.equal(detail.hints.length, 1)
    assert.equal(detail.hints[0].id, 'h001')
    assert.throws(() => store.createBoard({ sessionId: 'session-a', origin: 'o', goal: 'g' }), (error) => error.status === 409)
  } finally {
    close()
  }
})

test('allocates independent per-session fact and intent ids', () => {
  const { store, close } = fixture()
  try {
    const first = store.createBoard({ sessionId: 'session-a', origin: 'o', goal: 'g' })
    const second = store.createBoard({ sessionId: 'session-b', origin: 'o', goal: 'g' })
    assert.equal(first.sessionId, 'session-a')
    assert.equal(second.sessionId, 'session-b')
    const intent = store.declareIntent(first.sessionId, { from: ['origin'], description: 'go', creator: 'w' })
    assert.equal(intent.id, 'i001')
    const concluded = store.concludeIntent(first.sessionId, intent.id, { worker: 'w', description: 'a fact' })
    assert.equal(concluded.fact.id, 'f001')
    const other = store.declareIntent(second.sessionId, { from: ['origin'], description: 'go', creator: 'w' })
    assert.equal(other.id, 'i001')
  } finally {
    close()
  }
})

test('claim is exclusive and expires after the lease timeout', () => {
  const { store, close } = fixture()
  try {
    const board = store.createBoard({ sessionId: 'session-a', origin: 'o', goal: 'g' })
    const intent = store.declareIntent(board.sessionId, { from: ['origin'], description: 'go', creator: 'w1' })
    store.claimIntent(board.sessionId, intent.id, 'w1')
    assert.throws(() => store.claimIntent(board.sessionId, intent.id, 'w2'), (error) => error.status === 409)
    assert.throws(() => store.claimIntent(board.sessionId, intent.id, 'w1'), (error) => error.status === 409)
    const renewed = store.heartbeatIntent(board.sessionId, intent.id, 'w1')
    assert.equal(renewed.worker, 'w1')
    // Force an expired heartbeat.
    store.db.prepare('UPDATE intents SET last_heartbeat_at = ? WHERE session_id = ? AND id = ?')
      .run(Math.floor(Date.now() / 1000) - 100, board.sessionId, intent.id)
    const claimed = store.claimIntent(board.sessionId, intent.id, 'w2')
    assert.equal(claimed.worker, 'w2')
  } finally {
    close()
  }
})

test('stopped clears claims and rejects exploration writes', () => {
  const { store, close } = fixture()
  try {
    const board = store.createBoard({ sessionId: 'session-a', origin: 'o', goal: 'g' })
    const intent = store.declareIntent(board.sessionId, { from: ['origin'], description: 'go', creator: 'w1' })
    store.claimIntent(board.sessionId, intent.id, 'w1')
    store.updateStatus(board.sessionId, 'stopped')
    const open = store.listOpenIntents(board.sessionId)
    assert.equal(open[0].worker, null)
    assert.throws(() => store.declareIntent(board.sessionId, { from: ['origin'], description: 'x', creator: 'w' }), (error) => error.status === 403)
    store.updateStatus(board.sessionId, 'active')
    assert.equal(store.getBoard(board.sessionId).status, 'active')
  } finally {
    close()
  }
})

test('complete then reopen restores active state and writes external_feedback', () => {
  const { store, close } = fixture()
  try {
    const board = store.createBoard({ sessionId: 'session-a', origin: 'o', goal: 'g' })
    const intent = store.declareIntent(board.sessionId, { from: ['origin'], description: 'go', creator: 'w' })
    const concluded = store.concludeIntent(board.sessionId, intent.id, { worker: 'w', description: 'found' })
    store.complete(board.sessionId, { from: [concluded.fact.id], description: 'enough', worker: 'w' })
    assert.equal(store.getBoard(board.sessionId).status, 'completed')

    const reopened = store.reopen(board.sessionId, { description: 'flag was fake', creator: 'judge' })
    assert.equal(reopened.board.status, 'active')
    assert.equal(reopened.fact.description, 'flag was fake')
    assert.equal(reopened.intent.description, 'external_feedback')
    assert.deepEqual(reopened.intent.from, [concluded.fact.id])
    assert.equal(store.getBoard(board.sessionId).status, 'active')
  } finally {
    close()
  }
})

test('rejects goal as an intent source and empty text', () => {
  const { store, close } = fixture()
  try {
    const board = store.createBoard({ sessionId: 'session-a', origin: 'o', goal: 'g' })
    assert.throws(() => store.declareIntent(board.sessionId, { from: ['goal'], description: 'x', creator: 'w' }), (error) => error.status === 422)
    assert.throws(() => store.addHint(board.sessionId, { content: '  ', creator: 'human' }), (error) => error.status === 422)
  } finally {
    close()
  }
})

test('reason lease is exclusive even for the same worker name', () => {
  const { store, close } = fixture()
  try {
    const board = store.createBoard({ sessionId: 'session-a', origin: 'o', goal: 'g' })
    store.claimReason(board.sessionId, { worker: 'default', trigger: 'initial' })
    assert.throws(() => store.claimReason(board.sessionId, { worker: 'default', trigger: 'retry' }), (error) => error.status === 409)
    store.heartbeatReason(board.sessionId, 'default')
    store.db.prepare('UPDATE boards SET reason_heartbeat_at = ? WHERE session_id = ?')
      .run(Math.floor(Date.now() / 1000) - 100, board.sessionId)
    const reclaimed = store.claimReason(board.sessionId, { worker: 'default', trigger: 'retry' })
    assert.equal(reclaimed.reason.trigger, 'retry')
  } finally {
    close()
  }
})
