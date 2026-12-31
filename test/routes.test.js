import test from 'node:test'
import assert from 'node:assert/strict'
import { openDatabase } from '../src/host/db.js'
import { Store } from '../src/host/store.js'
import { registerRoutes } from '../src/host/routes.js'

function fixture() {
  const db = openDatabase(':memory:')
  const store = new Store(db)
  const handlers = []
  const presets = new Map([['session-a', 'blackboard'], ['session-b', 'standard']])
  const webServer = { register(route) { handlers.push(route); return () => {} } }
  const ctx = {
    get(name) {
      if (name === 'agents') return { get: (id) => ({ id, session: { id } }) }
      if (name === 'agentPresets') return { presetForSession: (session) => presets.get(session.id) ?? null }
      if (name === 'webServer') return webServer
      return undefined
    },
  }
  registerRoutes({
    ctx,
    store,
    config: { tools: { presets: ['blackboard'] } },
    dispatcher: { running: new Map() },
    logger: { warn() {} },
  })
  const handler = handlers[0].handler
  return {
    store,
    call(url) {
      return new Promise((resolve) => {
        const res = {
          writeHead(status) { this.status = status },
          end(body) { resolve({ status: this.status, body: JSON.parse(body) }) },
        }
        handler({ url, method: 'GET' }, res)
      })
    },
    callRaw(url) {
      return new Promise((resolve) => {
        const res = {
          writeHead(status, headers) { this.status = status; this.headers = headers },
          end(body) { resolve({ status: this.status, headers: this.headers, body: Buffer.from(body).toString('utf8') }) },
        }
        handler({ url, method: 'GET' }, res)
      })
    },
    close() { db.close() },
  }
}

test('probe reports whether the session uses the blackboard preset', async () => {
  const f = fixture()
  try {
    assert.deepEqual((await f.call('/dsh-blackboard/session?session=session-a&probe=1')).body, { isBoard: true, preset: 'blackboard' })
    assert.deepEqual((await f.call('/dsh-blackboard/session?session=session-b&probe=1')).body, { isBoard: false, preset: 'standard' })
  } finally {
    f.close()
  }
})

test('board view is keyed directly by the calling session id', async () => {
  const f = fixture()
  try {
    const mine = f.store.createBoard({ sessionId: 'session-a', origin: 'origin-a', goal: 'goal-a' })
    f.store.createBoard({ sessionId: 'session-b', origin: 'origin-b', goal: 'goal-b' })
    const response = await f.call('/dsh-blackboard/session?session=session-a&view=board')
    assert.equal(response.body.isBoard, true)
    assert.equal(response.body.board.board.sessionId, mine.sessionId)
    assert.equal(response.body.board.facts[0].description, 'origin-a')
    assert.equal(response.body.projects, undefined)
    assert.equal(response.body.selected, undefined)
  } finally {
    f.close()
  }
})

test('a standard session cannot read another session blackboard', async () => {
  const f = fixture()
  try {
    f.store.createBoard({ sessionId: 'session-a', origin: 'origin-a', goal: 'goal-a' })
    const response = await f.call('/dsh-blackboard/session?session=session-b&view=board')
    assert.equal(response.body.isBoard, false)
    assert.equal(response.body.board, null)
  } finally {
    f.close()
  }
})

test('a session with no board gets a null board', async () => {
  const f = fixture()
  try {
    const response = await f.call('/dsh-blackboard/session?session=session-a&view=board')
    assert.equal(response.body.isBoard, true)
    assert.equal(response.body.board, null)
    assert.deepEqual(response.body.runs, [])
  } finally {
    f.close()
  }
})

test('serves the vendored graph libraries locally', async () => {
  const f = fixture()
  try {
    const response = await f.callRaw('/dsh-blackboard/vendor/cytoscape.min.js')
    assert.equal(response.status, 200)
    assert.match(response.headers['content-type'], /javascript/)
    assert.match(response.body, /Cytoscape Consortium/)
    assert.equal((await f.callRaw('/dsh-blackboard/vendor/not-a-file.js')).status, 404)
  } finally {
    f.close()
  }
})
