import { nowSeconds, ProtocolError, badRequest, conflict, forbidden, notFound, trimText, randomId } from './util.js'

const BOARD_FIELDS = `
  session_id, origin, goal, status, bootstrap_enabled, created_at,
  reason_worker, reason_trigger, reason_started_at, reason_heartbeat_at,
  root_session_id, agent_preset, workspace_dir, runtime_state, last_error
`

function boardFromRow(row) {
  if (row === undefined) return undefined
  return {
    sessionId: row.session_id,
    origin: row.origin,
    goal: row.goal,
    status: row.status,
    bootstrapEnabled: row.bootstrap_enabled === 1,
    createdAt: row.created_at,
    reason: row.reason_worker === null
      ? null
      : {
          worker: row.reason_worker,
          trigger: row.reason_trigger,
          startedAt: row.reason_started_at,
          lastHeartbeatAt: row.reason_heartbeat_at,
        },
    rootSessionId: row.root_session_id,
    agentPreset: row.agent_preset ?? null,
    workspaceDir: row.workspace_dir,
    runtimeState: row.runtime_state,
    lastError: row.last_error,
  }
}

function intentFromRow(row, from) {
  return {
    id: row.id,
    from: from ?? [],
    to: row.to_fact_id,
    description: row.description,
    creator: row.creator,
    worker: row.worker,
    lastHeartbeatAt: row.last_heartbeat_at,
    createdAt: row.created_at,
    concludedAt: row.concluded_at,
  }
}

function factFromRow(row) {
  return { id: row.id, description: row.description, createdAt: row.created_at, seq: row.seq }
}

function hintFromRow(row) {
  return { id: row.id, content: row.content, creator: row.creator, createdAt: row.created_at }
}

function assertText(value, field) {
  const text = trimText(value)
  if (text.length === 0) throw badRequest(`${field} must not be empty`)
  return text
}

function assertFrom(from, facts) {
  if (!Array.isArray(from) || from.length === 0) throw badRequest('from must contain at least one fact id')
  const ids = []
  for (const raw of from) {
    const id = assertText(raw, 'fact id')
    if (id === 'goal') throw badRequest('from must not contain goal')
    if (!facts.has(id)) throw badRequest(`unknown fact id: ${id}`)
    if (!ids.includes(id)) ids.push(id)
  }
  return ids
}

export class Store {
  constructor(db) {
    this.db = db
  }

  close() {
    try { this.db.close() } catch { /* already closed */ }
  }

  tx(fn) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      this.db.exec('COMMIT')
      return result
    } catch (error) {
      try { this.db.exec('ROLLBACK') } catch { /* ignore */ }
      throw error
    }
  }

  // ---------------------------------------------------------------- settings

  settings() {
    const row = this.db.prepare('SELECT intent_timeout, reason_timeout FROM settings WHERE id = 1').get()
    return { intentTimeout: row.intent_timeout, reasonTimeout: row.reason_timeout }
  }

  updateSettings(patch) {
    const current = this.settings()
    const intentTimeout = patch?.intentTimeout === undefined ? current.intentTimeout : Number(patch.intentTimeout)
    const reasonTimeout = patch?.reasonTimeout === undefined ? current.reasonTimeout : Number(patch.reasonTimeout)
    if (!Number.isFinite(intentTimeout) || intentTimeout < 5) throw badRequest('intentTimeout must be >= 5')
    if (!Number.isFinite(reasonTimeout) || reasonTimeout < 5) throw badRequest('reasonTimeout must be >= 5')
    this.db.prepare('UPDATE settings SET intent_timeout = ?, reason_timeout = ? WHERE id = 1')
      .run(intentTimeout, reasonTimeout)
    return this.settings()
  }

  // ------------------------------------------------------------------ events

  event(sessionId, type, payload) {
    this.db.prepare('INSERT INTO events (session_id, type, payload, created_at) VALUES (?, ?, ?, ?)')
      .run(sessionId, type, JSON.stringify(payload ?? {}), nowSeconds())
  }

  eventsAfter(sessionId, seq = 0, limit = 200) {
    return this.db.prepare(
      'SELECT seq, type, payload, created_at FROM events WHERE session_id = ? AND seq > ? ORDER BY seq LIMIT ?',
    ).all(sessionId, seq, limit).map((row) => ({
      seq: row.seq,
      type: row.type,
      payload: JSON.parse(row.payload),
      createdAt: row.created_at,
    }))
  }

  // --------------------------------------------------------------------- ids

  /**
   * Allocate the next id. The store is single-threaded and every caller either
   * runs inside an outer transaction or is synchronous, so no nested BEGIN.
   */
  nextId(scope, kind, prefix, width = 3) {
    const row = this.db.prepare('SELECT value FROM id_counters WHERE scope = ? AND kind = ?').get(scope, kind)
    const value = (row?.value ?? 0) + 1
    this.db.prepare(
      'INSERT INTO id_counters (scope, kind, value) VALUES (?, ?, ?) '
      + 'ON CONFLICT(scope, kind) DO UPDATE SET value = excluded.value',
    ).run(scope, kind, value)
    return `${prefix}${String(value).padStart(width, '0')}`
  }

  nextFactId(sessionId) { return this.nextId(sessionId, 'fact', 'f') }
  nextIntentId(sessionId) { return this.nextId(sessionId, 'intent', 'i') }
  nextHintId(sessionId) { return this.nextId(sessionId, 'hint', 'h') }

  // ---------------------------------------------------------------- boards

  createBoard(input) {
    const sessionId = assertText(input.sessionId, 'sessionId')
    const origin = assertText(input.origin, 'origin')
    const goal = assertText(input.goal, 'goal')
    const hints = Array.isArray(input.hints) ? input.hints : []
    const normalizedHints = hints.map((hint) => ({
      content: assertText(typeof hint === 'string' ? hint : hint?.content, 'hint content'),
      creator: assertText(typeof hint === 'string' ? 'human' : (hint?.creator ?? 'human'), 'hint creator'),
    }))
    const createdAt = nowSeconds()
    if (this.findBoard(sessionId, { expire: false }) !== undefined) {
      throw conflict('a blackboard already exists for this session')
    }

    return this.tx(() => {
      this.db.prepare(
        `INSERT INTO boards (session_id, origin, goal, status, bootstrap_enabled, created_at,
          root_session_id, agent_preset, workspace_dir, runtime_state)
         VALUES (?, ?, ?, 'active', ?, ?, ?, ?, ?, 'paused')`,
      ).run(
        sessionId, origin, goal, input.bootstrapEnabled === false ? 0 : 1, createdAt,
        input.rootSessionId ?? null, input.agentPreset ?? null, input.workspaceDir ?? null,
      )
      // origin/goal are reserved ids and never consume the ordinary fact counter.
      this.db.prepare('INSERT INTO facts (session_id, id, description, created_at, seq) VALUES (?, ?, ?, ?, 1)')
        .run(sessionId, 'origin', origin, createdAt)
      this.db.prepare('INSERT INTO facts (session_id, id, description, created_at, seq) VALUES (?, ?, ?, ?, 2)')
        .run(sessionId, 'goal', goal, createdAt)
      let hintSeq = 0
      for (const hint of normalizedHints) {
        hintSeq += 1
        this.db.prepare('INSERT INTO hints (session_id, id, content, creator, created_at, seq) VALUES (?, ?, ?, ?, ?, ?)')
          .run(sessionId, this.nextHintId(sessionId), hint.content, hint.creator, createdAt, hintSeq)
      }
      this.event(sessionId, 'board_created', { origin, goal })
      return this.getBoard(sessionId)
    })
  }

  findBoard(sessionId, { expire = true } = {}) {
    if (expire) this.expireLeases(sessionId)
    const row = this.db.prepare(`SELECT ${BOARD_FIELDS} FROM boards WHERE session_id = ?`).get(sessionId)
    return boardFromRow(row)
  }

  getBoard(sessionId, { expire = true } = {}) {
    const board = this.findBoard(sessionId, { expire })
    if (board === undefined) throw notFound()
    return board
  }

  requireBoard(sessionId, { expire = true } = {}) {
    return this.getBoard(sessionId, { expire })
  }

  listBoardSummaries() {
    this.expireLeases()
    const boards = this.db.prepare(`SELECT ${BOARD_FIELDS} FROM boards ORDER BY session_id`).all()
    return boards.map((row) => {
      const board = boardFromRow(row)
      const counts = this.db.prepare(
        `SELECT
           (SELECT COUNT(*) FROM facts  WHERE session_id = ?) AS fact_count,
           (SELECT COUNT(*) FROM intents WHERE session_id = ?) AS intent_count,
           (SELECT COUNT(*) FROM intents WHERE session_id = ? AND to_fact_id IS NULL AND worker IS NOT NULL) AS working_count,
           (SELECT COUNT(*) FROM intents WHERE session_id = ? AND to_fact_id IS NULL AND worker IS NULL) AS unclaimed_count,
           (SELECT COUNT(*) FROM hints  WHERE session_id = ?) AS hint_count`,
      ).get(board.sessionId, board.sessionId, board.sessionId, board.sessionId, board.sessionId)
      return {
        ...board,
        factCount: counts.fact_count,
        intentCount: counts.intent_count,
        workingIntentCount: counts.working_count,
        unclaimedIntentCount: counts.unclaimed_count,
        hintCount: counts.hint_count,
      }
    })
  }

  detail(sessionId) {
    const board = this.getBoard(sessionId)
    const facts = this.db.prepare('SELECT * FROM facts WHERE session_id = ? ORDER BY seq').all(sessionId).map(factFromRow)
    const intentRows = this.db.prepare('SELECT * FROM intents WHERE session_id = ? ORDER BY seq').all(sessionId)
    const sources = this.db.prepare(
      'SELECT intent_id, fact_id, position FROM intent_sources WHERE session_id = ? ORDER BY intent_id, position',
    ).all(sessionId)
    const byIntent = new Map()
    for (const source of sources) {
      if (!byIntent.has(source.intent_id)) byIntent.set(source.intent_id, [])
      byIntent.get(source.intent_id).push(source.fact_id)
    }
    const intents = intentRows.map((row) => intentFromRow(row, byIntent.get(row.id) ?? []))
    const hints = this.db.prepare('SELECT * FROM hints WHERE session_id = ? ORDER BY seq').all(sessionId).map(hintFromRow)
    return { board, facts, intents, hints }
  }

  updateStatus(sessionId, status) {
    if (status !== 'active' && status !== 'stopped') throw badRequest('status must be active or stopped')
    const board = this.getBoard(sessionId)
    if (board.status === 'completed') throw conflict('completed boards must be reopened')
    this.tx(() => {
      if (status === 'stopped') {
        this.db.prepare(
          'UPDATE intents SET worker = NULL WHERE session_id = ? AND to_fact_id IS NULL AND worker IS NOT NULL',
        ).run(sessionId)
        this.db.prepare(
          'UPDATE boards SET status = ?, runtime_state = ?, reason_worker = NULL, reason_trigger = NULL, reason_started_at = NULL, reason_heartbeat_at = NULL WHERE session_id = ?',
        ).run(status, status === 'active' ? 'running' : 'paused', sessionId)
      } else {
        this.db.prepare('UPDATE boards SET status = ?, runtime_state = ? WHERE session_id = ?').run(status, status === 'active' ? 'running' : 'paused', sessionId)
      }
      this.event(sessionId, 'board_status', { status })
    })
    return this.getBoard(sessionId)
  }

  setRootSession(sessionId, { rootSessionId, workspaceDir, runtimeState = 'running' }) {
    this.getBoard(sessionId, { expire: false })
    this.db.prepare(
      'UPDATE boards SET root_session_id = ?, workspace_dir = ?, runtime_state = ?, last_error = NULL WHERE session_id = ?',
    ).run(rootSessionId, workspaceDir ?? null, runtimeState, sessionId)
    return this.getBoard(sessionId)
  }

  setRuntimeState(sessionId, runtimeState, error = null) {
    this.getBoard(sessionId, { expire: false })
    this.db.prepare('UPDATE boards SET runtime_state = ?, last_error = ? WHERE session_id = ?')
      .run(runtimeState, error, sessionId)
    return this.getBoard(sessionId)
  }

  deleteBoard(sessionId) {
    const board = this.getBoard(sessionId, { expire: false })
    this.db.prepare('DELETE FROM boards WHERE session_id = ?').run(sessionId)
    return board
  }

  // ------------------------------------------------------------------ hints

  addHint(sessionId, { content, creator = 'human' }) {
    const board = this.getBoard(sessionId, { expire: false })
    const text = assertText(content, 'content')
    const author = assertText(creator, 'creator')
    return this.tx(() => {
      const id = this.nextHintId(sessionId)
      const seq = (this.db.prepare('SELECT COALESCE(MAX(seq), 0) + 1 AS seq FROM hints WHERE session_id = ?').get(sessionId).seq)
      this.db.prepare('INSERT INTO hints (session_id, id, content, creator, created_at, seq) VALUES (?, ?, ?, ?, ?, ?)')
        .run(sessionId, id, text, author, nowSeconds(), seq)
      this.event(sessionId, 'hint', { id, content: text, creator: author })
      return { id, content: text, creator: author, status: board.status }
    })
  }

  listHints(sessionId) {
    return this.db.prepare('SELECT * FROM hints WHERE session_id = ? ORDER BY seq').all(sessionId).map(hintFromRow)
  }

  // ---------------------------------------------------------------- intents

  declareIntent(sessionId, { from, description, creator, worker = null }) {
    const board = this.getBoard(sessionId)
    if (board.status !== 'active') throw forbidden()
    const text = assertText(description, 'description')
    const author = assertText(creator, 'creator')
    if (worker !== null && worker !== undefined) {
      const claimedBy = assertText(worker, 'worker')
      if (claimedBy !== author) throw badRequest('worker must equal creator when claiming on create')
    }
    const facts = new Set(this.db.prepare('SELECT id FROM facts WHERE session_id = ?').all(sessionId).map((row) => row.id))
    const sources = assertFrom(from, facts)
    return this.tx(() => {
      const id = this.nextIntentId(sessionId)
      const seq = this.db.prepare('SELECT COALESCE(MAX(seq), 0) + 1 AS seq FROM intents WHERE session_id = ?').get(sessionId).seq
      const createdAt = nowSeconds()
      const claimed = worker === null || worker === undefined ? null : author
      this.db.prepare(
        `INSERT INTO intents (session_id, id, description, creator, worker, last_heartbeat_at, created_at, concluded_at, to_fact_id, seq)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)`,
      ).run(sessionId, id, text, author, claimed, claimed === null ? null : createdAt, createdAt, seq)
      sources.forEach((factId, position) => {
        this.db.prepare('INSERT INTO intent_sources (session_id, intent_id, fact_id, position) VALUES (?, ?, ?, ?)')
          .run(sessionId, id, factId, position)
      })
      this.event(sessionId, 'intent_declared', { id, from: sources, description: text, creator: author, worker: claimed })
      return this.getIntent(sessionId, id)
    })
  }

  getIntent(sessionId, intentId) {
    const row = this.db.prepare('SELECT * FROM intents WHERE session_id = ? AND id = ?').get(sessionId, intentId)
    if (row === undefined) throw notFound('intent not found')
    const from = this.db.prepare(
      'SELECT fact_id FROM intent_sources WHERE session_id = ? AND intent_id = ? ORDER BY position',
    ).all(sessionId, intentId).map((source) => source.fact_id)
    return intentFromRow(row, from)
  }

  listOpenIntents(sessionId) {
    const rows = this.db.prepare(
      'SELECT * FROM intents WHERE session_id = ? AND to_fact_id IS NULL ORDER BY seq',
    ).all(sessionId)
    return rows.map((row) => {
      const from = this.db.prepare(
        'SELECT fact_id FROM intent_sources WHERE session_id = ? AND intent_id = ? ORDER BY position',
      ).all(sessionId, row.id).map((source) => source.fact_id)
      return intentFromRow(row, from)
    })
  }

  claimIntent(sessionId, intentId, worker) {
    const board = this.getBoard(sessionId)
    if (board.status !== 'active') throw forbidden()
    const name = assertText(worker, 'worker')
    return this.tx(() => {
      const row = this.db.prepare('SELECT * FROM intents WHERE session_id = ? AND id = ?').get(sessionId, intentId)
      if (row === undefined) throw notFound('intent not found')
      if (row.to_fact_id !== null) throw conflict('intent already concluded')
      const now = nowSeconds()
      if (row.worker !== null) {
        const timeout = this.settings().intentTimeout
        if (row.last_heartbeat_at !== null && row.last_heartbeat_at > now - timeout) {
          throw conflict(`intent is claimed by ${row.worker}`)
        }
      }
      this.db.prepare('UPDATE intents SET worker = ?, last_heartbeat_at = ? WHERE session_id = ? AND id = ?')
        .run(name, now, sessionId, intentId)
      return this.getIntent(sessionId, intentId)
    })
  }

  heartbeatIntent(sessionId, intentId, worker) {
    const board = this.getBoard(sessionId)
    if (board.status !== 'active') throw forbidden()
    const name = assertText(worker, 'worker')
    return this.tx(() => {
      const row = this.db.prepare('SELECT * FROM intents WHERE session_id = ? AND id = ?').get(sessionId, intentId)
      if (row === undefined) throw notFound('intent not found')
      if (row.to_fact_id !== null) throw conflict('intent already concluded')
      if (row.worker !== name) throw conflict('intent lease is not held by this worker')
      this.db.prepare('UPDATE intents SET last_heartbeat_at = ? WHERE session_id = ? AND id = ?')
        .run(nowSeconds(), sessionId, intentId)
      return this.getIntent(sessionId, intentId)
    })
  }

  releaseIntent(sessionId, intentId, worker) {
    const board = this.getBoard(sessionId)
    if (board.status !== 'active') throw forbidden()
    const name = assertText(worker, 'worker')
    return this.tx(() => {
      const row = this.db.prepare('SELECT * FROM intents WHERE session_id = ? AND id = ?').get(sessionId, intentId)
      if (row === undefined) throw notFound('intent not found')
      if (row.to_fact_id !== null) throw conflict('intent already concluded')
      if (row.worker === null) return this.getIntent(sessionId, intentId)
      if (row.worker !== name) throw conflict(`intent is claimed by ${row.worker}`)
      this.db.prepare('UPDATE intents SET worker = NULL WHERE session_id = ? AND id = ?').run(sessionId, intentId)
      this.event(sessionId, 'intent_released', { id: intentId, worker: name })
      return this.getIntent(sessionId, intentId)
    })
  }

  concludeIntent(sessionId, intentId, { worker, description }) {
    const board = this.getBoard(sessionId)
    if (board.status !== 'active') throw forbidden()
    const name = assertText(worker, 'worker')
    const text = assertText(description, 'description')
    return this.tx(() => {
      const row = this.db.prepare('SELECT * FROM intents WHERE session_id = ? AND id = ?').get(sessionId, intentId)
      if (row === undefined) throw notFound('intent not found')
      if (row.to_fact_id !== null) throw conflict('intent already concluded')
      const now = nowSeconds()
      if (row.worker !== null && row.worker !== name) {
        const timeout = this.settings().intentTimeout
        if (row.last_heartbeat_at !== null && row.last_heartbeat_at > now - timeout) {
          throw conflict(`intent is claimed by ${row.worker}`)
        }
      }
      const factId = this.nextFactId(sessionId)
      const factSeq = this.db.prepare('SELECT COALESCE(MAX(seq), 0) + 1 AS seq FROM facts WHERE session_id = ?').get(sessionId).seq
      this.db.prepare('INSERT INTO facts (session_id, id, description, created_at, seq) VALUES (?, ?, ?, ?, ?)')
        .run(sessionId, factId, text, now, factSeq)
      this.db.prepare(
        'UPDATE intents SET to_fact_id = ?, worker = ?, concluded_at = ?, last_heartbeat_at = ? WHERE session_id = ? AND id = ?',
      ).run(factId, name, now, now, sessionId, intentId)
      this.event(sessionId, 'intent_concluded', { id: intentId, fact: factId, description: text, worker: name })
      return {
        fact: { id: factId, description: text, createdAt: now },
        intent: this.getIntent(sessionId, intentId),
      }
    })
  }

  // ----------------------------------------------------------------- reason

  claimReason(sessionId, { worker, trigger }) {
    const board = this.getBoard(sessionId)
    if (board.status !== 'active') throw forbidden()
    const name = assertText(worker, 'worker')
    const reasonTrigger = assertText(trigger, 'trigger')
    return this.tx(() => {
      const row = this.db.prepare(
        'SELECT reason_worker, reason_trigger, reason_started_at, reason_heartbeat_at FROM boards WHERE session_id = ?',
      ).get(sessionId)
      const now = nowSeconds()
      if (row.reason_worker !== null) {
        const timeout = this.settings().reasonTimeout
        if (row.reason_heartbeat_at !== null && row.reason_heartbeat_at > now - timeout) {
          throw conflict(`reason is claimed by ${row.reason_worker}`)
        }
      }
      this.db.prepare(
        'UPDATE boards SET reason_worker = ?, reason_trigger = ?, reason_started_at = COALESCE(reason_started_at, ?), reason_heartbeat_at = ? WHERE session_id = ?',
      ).run(name, reasonTrigger, now, now, sessionId)
      return this.getBoard(sessionId)
    })
  }

  heartbeatReason(sessionId, worker) {
    const board = this.getBoard(sessionId)
    if (board.status !== 'active') throw forbidden()
    const name = assertText(worker, 'worker')
    return this.tx(() => {
      const row = this.db.prepare('SELECT reason_worker FROM boards WHERE session_id = ?').get(sessionId)
      if (row.reason_worker !== name) throw conflict('reason lease is not held by this worker')
      this.db.prepare('UPDATE boards SET reason_heartbeat_at = ? WHERE session_id = ?').run(nowSeconds(), sessionId)
      return this.getBoard(sessionId)
    })
  }

  releaseReason(sessionId, worker) {
    const board = this.getBoard(sessionId)
    if (board.status !== 'active') throw forbidden()
    const name = assertText(worker, 'worker')
    return this.tx(() => {
      const row = this.db.prepare('SELECT reason_worker FROM boards WHERE session_id = ?').get(sessionId)
      if (row.reason_worker === null) return this.getBoard(sessionId)
      if (row.reason_worker !== name) throw conflict('reason lease is not held by this worker')
      this.db.prepare(
        'UPDATE boards SET reason_worker = NULL, reason_trigger = NULL, reason_started_at = NULL, reason_heartbeat_at = NULL WHERE session_id = ?',
      ).run(sessionId)
      return this.getBoard(sessionId)
    })
  }

  // --------------------------------------------------------------- complete

  complete(sessionId, { from, description, worker }) {
    const board = this.getBoard(sessionId)
    if (board.status !== 'active') throw forbidden()
    const name = assertText(worker, 'worker')
    const text = assertText(description, 'description')
    const facts = new Set(this.db.prepare('SELECT id FROM facts WHERE session_id = ?').all(sessionId).map((row) => row.id))
    const sources = assertFrom(from, facts)
    return this.tx(() => {
      const existing = this.db.prepare(
        'SELECT id FROM intents WHERE session_id = ? AND to_fact_id = ? LIMIT 1',
      ).get(sessionId, 'goal')
      if (existing !== undefined) throw conflict('board already has a completion edge')
      const id = this.nextIntentId(sessionId)
      const seq = this.db.prepare('SELECT COALESCE(MAX(seq), 0) + 1 AS seq FROM intents WHERE session_id = ?').get(sessionId).seq
      const now = nowSeconds()
      this.db.prepare(
        `INSERT INTO intents (session_id, id, description, creator, worker, last_heartbeat_at, created_at, concluded_at, to_fact_id, seq)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(sessionId, id, text, name, name, now, now, now, 'goal', seq)
      sources.forEach((factId, position) => {
        this.db.prepare('INSERT INTO intent_sources (session_id, intent_id, fact_id, position) VALUES (?, ?, ?, ?)')
          .run(sessionId, id, factId, position)
      })
      this.db.prepare(
        'UPDATE boards SET status = ?, runtime_state = ?, reason_worker = NULL, reason_trigger = NULL, reason_started_at = NULL, reason_heartbeat_at = NULL WHERE session_id = ?',
      ).run('completed', 'paused', sessionId)
      this.event(sessionId, 'board_completed', { from: sources, description: text, worker: name, intent: id })
      return { board: this.getBoard(sessionId), intent: this.getIntent(sessionId, id) }
    })
  }

  reopen(sessionId, { description, creator }) {
    const board = this.getBoard(sessionId, { expire: false })
    if (board.status !== 'completed') throw conflict('only completed boards can be reopened')
    const text = assertText(description, 'description')
    const author = assertText(creator, 'creator')
    return this.tx(() => {
      const edge = this.db.prepare(
        'SELECT * FROM intents WHERE session_id = ? AND to_fact_id = ? LIMIT 1',
      ).get(sessionId, 'goal')
      if (edge === undefined) throw conflict('completion edge not found')
      const from = this.db.prepare(
        'SELECT fact_id FROM intent_sources WHERE session_id = ? AND intent_id = ? ORDER BY position',
      ).all(sessionId, edge.id).map((source) => source.fact_id)
      this.db.prepare('DELETE FROM intents WHERE session_id = ? AND id = ?').run(sessionId, edge.id)

      const now = nowSeconds()
      const factId = this.nextFactId(sessionId)
      const factSeq = this.db.prepare('SELECT COALESCE(MAX(seq), 0) + 1 AS seq FROM facts WHERE session_id = ?').get(sessionId).seq
      this.db.prepare('INSERT INTO facts (session_id, id, description, created_at, seq) VALUES (?, ?, ?, ?, ?)')
        .run(sessionId, factId, text, now, factSeq)

      const intentId = this.nextIntentId(sessionId)
      const intentSeq = this.db.prepare('SELECT COALESCE(MAX(seq), 0) + 1 AS seq FROM intents WHERE session_id = ?').get(sessionId).seq
      this.db.prepare(
        `INSERT INTO intents (session_id, id, description, creator, worker, last_heartbeat_at, created_at, concluded_at, to_fact_id, seq)
         VALUES (?, ?, 'external_feedback', ?, ?, ?, ?, ?, ?, ?)`,
      ).run(sessionId, intentId, author, author, now, now, now, factId, intentSeq)
      from.forEach((sourceId, position) => {
        this.db.prepare('INSERT INTO intent_sources (session_id, intent_id, fact_id, position) VALUES (?, ?, ?, ?)')
          .run(sessionId, intentId, sourceId, position)
      })
      this.db.prepare(
        'UPDATE boards SET status = ?, runtime_state = ?, reason_worker = NULL, reason_trigger = NULL, reason_started_at = NULL, reason_heartbeat_at = NULL WHERE session_id = ?',
      ).run('active', 'running', sessionId)
      this.event(sessionId, 'board_reopened', { from, description: text, fact: factId, intent: intentId, creator: author })
      return {
        board: this.getBoard(sessionId),
        fact: { id: factId, description: text, createdAt: now },
        intent: this.getIntent(sessionId, intentId),
      }
    })
  }

  // ---------------------------------------------------------------- leases

  expireLeases(sessionId) {
    const { intentTimeout, reasonTimeout } = this.settings()
    const now = nowSeconds()
    if (sessionId === undefined) {
      this.db.prepare(
        'UPDATE intents SET worker = NULL WHERE to_fact_id IS NULL AND worker IS NOT NULL AND last_heartbeat_at IS NOT NULL AND last_heartbeat_at <= ?',
      ).run(now - intentTimeout)
      this.db.prepare(
        `UPDATE boards SET reason_worker = NULL, reason_trigger = NULL, reason_started_at = NULL, reason_heartbeat_at = NULL
         WHERE reason_worker IS NOT NULL AND reason_heartbeat_at IS NOT NULL AND reason_heartbeat_at <= ?`,
      ).run(now - reasonTimeout)
      return
    }
    this.db.prepare(
      'UPDATE intents SET worker = NULL WHERE session_id = ? AND to_fact_id IS NULL AND worker IS NOT NULL AND last_heartbeat_at IS NOT NULL AND last_heartbeat_at <= ?',
    ).run(sessionId, now - intentTimeout)
    this.db.prepare(
      `UPDATE boards SET reason_worker = NULL, reason_trigger = NULL, reason_started_at = NULL, reason_heartbeat_at = NULL
       WHERE session_id = ? AND reason_worker IS NOT NULL AND reason_heartbeat_at IS NOT NULL AND reason_heartbeat_at <= ?`,
    ).run(sessionId, now - reasonTimeout)
  }

  // ------------------------------------------------------------ worker runs

  createRun({ sessionId, taskType, intentId = null, workerName, phase = 'execute' }) {
    const id = randomId('run_')
    this.db.prepare(
      `INSERT INTO worker_runs (id, session_id, task_type, intent_id, worker_name, child_session_id, started_at, ended_at, status, phase)
       VALUES (?, ?, ?, ?, ?, NULL, ?, NULL, 'running', ?)`,
    ).run(id, sessionId, taskType, intentId, workerName, nowSeconds(), phase)
    return id
  }

  attachRunSession(runId, childSessionId) {
    this.db.prepare('UPDATE worker_runs SET child_session_id = ? WHERE id = ?').run(childSessionId, runId)
  }

  finishRun(runId, { status, phase = 'execute', output = null, error = null }) {
    this.db.prepare(
      'UPDATE worker_runs SET ended_at = ?, status = ?, phase = ?, output_json = ?, error = ? WHERE id = ?',
    ).run(nowSeconds(), status, phase, output === null ? null : JSON.stringify(output), error, runId)
  }

  listRuns(sessionId, limit = 50) {
    return this.db.prepare(
      'SELECT * FROM worker_runs WHERE session_id = ? ORDER BY started_at DESC LIMIT ?',
    ).all(sessionId, limit).map((row) => ({
      id: row.id,
      sessionId: row.session_id,
      taskType: row.task_type,
      intentId: row.intent_id,
      workerName: row.worker_name,
      childSessionId: row.child_session_id,
      startedAt: row.started_at,
      endedAt: row.ended_at,
      status: row.status,
      phase: row.phase,
      output: row.output_json === null ? null : JSON.parse(row.output_json),
      error: row.error,
    }))
  }

  markRunningAsInterrupted() {
    this.db.prepare(
      "UPDATE worker_runs SET status = 'interrupted', ended_at = ? WHERE status = 'running'",
    ).run(nowSeconds())
  }

  /** True when the calling session is a worker (not a user/lead session). */
  isWorkerSession(sessionId) {
    if (typeof sessionId !== 'string' || sessionId.length === 0) return false
    const row = this.db.prepare('SELECT 1 AS hit FROM worker_runs WHERE child_session_id = ? LIMIT 1').get(sessionId)
    return row !== undefined
  }

  listResumableBoards() {
    return this.db.prepare(
      "SELECT session_id, root_session_id, runtime_state FROM boards WHERE runtime_state = 'running' AND status = 'active' AND root_session_id IS NOT NULL ORDER BY session_id",
    ).all()
  }
}

export { ProtocolError }
