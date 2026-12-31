import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolveConfig } from '../src/host/config.js'
import { openDatabase } from '../src/host/db.js'
import { Store } from '../src/host/store.js'
import { buildTools } from '../src/host/tools.js'

function fixture({ authorize = null } = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'dsh-bb-tools-'))
  const db = openDatabase(join(directory, 'board.db'))
  const store = new Store(db)
  const config = resolveConfig({ dataDir: directory, workspace: { root: join(directory, 'ws') } })
  const dispatcher = {
    running: new Map(),
    ensured: null,
    async ensureLead(board) { this.ensured = board; return { id: 'session-a' } },
    async tick() {},
    cancelBoard() {},
  }
  const tools = new Map(buildTools({ store, config, dispatcher, logger: { info() {}, warn() {} }, authorize }).map((tool) => [tool.name, tool]))
  return {
    store,
    tools,
    dispatcher,
    close() {
      db.close()
      rmSync(directory, { recursive: true, force: true })
    },
  }
}

const lead = (id = 'session-lead') => ({ agent: { id, session: { id, header: { cwd: '/tmp' } } } })

test('blackboard_start binds the board to the calling session id', async () => {
  const f = fixture()
  try {
    const started = await f.tools.get('blackboard_start').execute({
      origin: 'start',
      goal: 'goal',
    }, lead('session-a'))
    assert.match(started, /Blackboard started for this session/)
    const board = f.store.getBoard('session-a')
    assert.equal(board.sessionId, 'session-a')
    assert.equal(board.origin, 'start')
    assert.equal(f.dispatcher.ensured.workspaceDir, '/tmp')
    assert.equal(f.store.getBoard('session-a').workspaceDir, '/tmp')

    const again = await f.tools.get('blackboard_start').execute({ origin: 'other', goal: 'other' }, lead('session-a'))
    assert.match(again, /already has a blackboard/)
    assert.equal(f.store.getBoard('session-a').origin, 'start')
  } finally {
    f.close()
  }
})

test('blackboard_status always reads only the caller session board', async () => {
  const f = fixture()
  try {
    f.store.createBoard({ sessionId: 'session-a', origin: 'origin-a', goal: 'goal-a' })
    f.store.createBoard({ sessionId: 'session-b', origin: 'origin-b', goal: 'goal-b' })

    const mine = await f.tools.get('blackboard_status').execute({}, lead('session-a'))
    assert.match(mine, /Blackboard — active/)
    assert.match(mine, /origin: origin-a/)

    const other = await f.tools.get('blackboard_status').execute({}, lead('session-c'))
    assert.match(other, /No blackboard for this session yet/)

    // Even if an older caller passes an unknown argument, it is ignored.
    const forced = await f.tools.get('blackboard_status').execute({ project: 'session-b' }, lead('session-a'))
    assert.match(forced, /origin: origin-a/)
    assert.equal(f.tools.get('blackboard_status').parameters.properties.project, undefined)
  } finally {
    f.close()
  }
})

test('blackboard_export is not registered', () => {
  const f = fixture()
  try {
    assert.equal(f.tools.has('blackboard_export'), false)
  } finally {
    f.close()
  }
})

test('board worker sessions cannot call protocol tools', async () => {
  const f = fixture()
  try {
    f.store.createBoard({ sessionId: 'session-a', origin: 'o', goal: 'g' })
    const runId = f.store.createRun({ sessionId: 'session-a', taskType: 'explore', workerName: 'default' })
    f.store.attachRunSession(runId, 'worker-session')
    assert.equal(f.store.isWorkerSession('worker-session'), true)
    const status = f.tools.get('blackboard_status')
    await assert.rejects(
      () => status.execute({}, { agent: { id: 'worker-session', session: { id: 'worker-session' } } }),
      /not available to board worker sessions/,
    )
  } finally {
    f.close()
  }
})

test('mutating board tools target only the caller session board', async () => {
  const f = fixture()
  try {
    f.store.createBoard({ sessionId: 'session-a', origin: 'o', goal: 'g' })
    f.store.createBoard({ sessionId: 'session-b', origin: 'o', goal: 'g' })

    // Passing an old argument is ignored: the caller can only affect its own board.
    await f.tools.get('blackboard_hint').execute({ project: 'session-b', content: 'only for a' }, lead('session-a'))
    assert.equal(f.store.detail('session-a').hints.length, 1)
    assert.equal(f.store.detail('session-b').hints.length, 0)

    await f.tools.get('blackboard_stop').execute({ project: 'session-b' }, lead('session-a'))
    assert.equal(f.store.getBoard('session-a').status, 'stopped')
    assert.equal(f.store.getBoard('session-b').status, 'active')

    for (const tool of f.tools.values()) {
      assert.equal(tool.parameters.properties.project, undefined, `${tool.name} must not accept a project field`)
    }
  } finally {
    f.close()
  }
})

test('tools reject callers from another preset even if reachable', async () => {
  const f = fixture({ authorize: (agent) => agent.id === 'session-a' })
  try {
    await assert.rejects(
      () => f.tools.get('blackboard_status').execute({}, lead('session-b')),
      /only available in the blackboard preset/,
    )
    await assert.rejects(
      () => f.tools.get('blackboard_start').execute({ origin: 'o', goal: 'g' }, lead('session-b')),
      /only available in the blackboard preset/,
    )
  } finally {
    f.close()
  }
})
