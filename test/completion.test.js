import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase } from '../src/host/db.js'
import { Store } from '../src/host/store.js'
import { resolveConfig } from '../src/host/config.js'
import { Dispatcher } from '../src/host/dispatcher.js'

test('completion notification asks the lead for a user-facing report', () => {
  const directory = mkdtempSync(join(tmpdir(), 'dsh-bb-completion-'))
  const db = openDatabase(join(directory, 'board.db'))
  const store = new Store(db)
  try {
    const board = store.createBoard({ sessionId: 'session-a', origin: 'o', goal: 'g' })
    const intent = store.declareIntent(board.sessionId, { from: ['origin'], description: 'step', creator: 'w' })
    const concluded = store.concludeIntent(board.sessionId, intent.id, { worker: 'w', description: 'result' })
    store.complete(board.sessionId, { from: [concluded.fact.id], description: 'final conclusion with report path', worker: 'w' })

    let message = ''
    const ctx = {
      get(name) {
        if (name === 'agents') {
          return { get: (id) => id === 'session-a' ? { followup: (value) => { message = value.content[0].text } } : undefined }
        }
        return undefined
      },
    }
    const dispatcher = new Dispatcher({ ctx, store, config: resolveConfig({ dataDir: directory }), runner: null, logger: { info() {}, warn() {} } })
    dispatcher.announceCompletion(board.sessionId, 'w')

    assert.match(message, /Completion note:\nfinal conclusion with report path/)
    assert.match(message, /write the user-facing final report now/)
    assert.match(message, /Do not reply with only a completion acknowledgement/)
  } finally {
    db.close()
    rmSync(directory, { recursive: true, force: true })
  }
})
