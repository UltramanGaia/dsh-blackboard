import { notifySession, resumeBoardRoot, createBoardRoot } from './agents.js'
import { exportYaml } from './export.js'
import {
  bootstrapConcludePrompt,
  bootstrapPrompt,
  exploreConcludePrompt,
  explorePrompt,
  reasonPrompt,
} from './prompts.js'
import {
  validateBootstrapConcludePayload,
  validateBootstrapExecutePayload,
  validateExplorePayload,
  validateReasonPayload,
} from './validation.js'
import { finishWorkspace } from './workspace.js'

const BOOTSTRAP_DESCRIPTION = 'bootstrap'
const BOOTSTRAP_CREATOR = 'dispatcher.bootstrap'
const COOLDOWN_SECONDS = 5

function now() {
  return Math.floor(Date.now() / 1000)
}

function errorText(error) {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Cairn's dispatcher, in-process. It is the only writer to the board:
 * workers receive a snapshot and return structured JSON.
 */
export class Dispatcher {
  constructor({ ctx, store, config, runner, logger = console }) {
    this.ctx = ctx
    this.store = store
    this.config = config
    this.runner = runner
    this.logger = logger
    this.running = new Map()
    this.roots = new Map()
    this.rootPromises = new Map()
    this.runtimeSessionIds = new Set()
    this.checkpoints = new Map()
    this.cooldowns = new Map()
    this.cursor = 0
    this.timer = undefined
    this.ticking = false
    this.stopped = false
  }

  start() {
    if (this.stopped) return
    const interval = Math.max(500, this.config.runtime.interval * 1000)
    this.timer = setInterval(() => { void this.tick() }, interval)
    this.timer.unref?.()
    void this.resumeBoards().then(() => this.tick())
  }

  async stop() {
    this.stopped = true
    if (this.timer !== undefined) clearInterval(this.timer)
    this.timer = undefined
    const disposals = []
    for (const entry of this.running.values()) {
      entry.controller.abort('plugin unload')
      disposals.push(entry.done)
    }
    await Promise.allSettled(disposals)
    await Promise.allSettled([...this.rootPromises.values()])
    for (const entry of this.roots.values()) {
      if (entry.handle !== null && entry.handle !== undefined) {
        try { await entry.handle.dispose() } catch { /* best effort */ }
      }
    }
    this.roots.clear()
    this.rootPromises.clear()
  }

  /** Resume detached board roots that survived a DSH restart. */
  async resumeBoards() {
    for (const row of this.store.listResumableBoards()) {
      try {
        const board = this.store.getBoard(row.session_id, { expire: false })
        await this.ensureRoot(board)
        this.logger.info?.(`[dsh-blackboard] resumed board root ${row.session_id}`)
      } catch (error) {
        this.store.setRuntimeState(row.session_id, 'paused', errorText(error))
        this.logger.warn?.(`[dsh-blackboard] board ${row.session_id} root resume failed: ${errorText(error)}`)
      }
    }
  }

  async ensureRoot(board) {
    const agents = this.ctx.get?.('agents')
    const sessionId = board.sessionId
    const cached = this.roots.get(sessionId)
    if (cached !== undefined) {
      const live = agents?.get?.(cached.id)
      if (live !== undefined) {
        cached.agent = live
        return live
      }
      // DSH may release an idle parent handle. Drop the stale cache entry and
      // resume the session instead of handing a dead parent to new workers.
      this.roots.delete(sessionId)
    }
    const pending = this.rootPromises.get(sessionId)
    if (pending !== undefined) return pending
    const promise = this.resolveRoot(board, agents).finally(() => {
      if (this.rootPromises.get(sessionId) === promise) this.rootPromises.delete(sessionId)
    })
    this.rootPromises.set(sessionId, promise)
    return promise
  }

  async resolveRoot(board, agents) {
    const sessionId = board.sessionId
    let entry
    if (board.rootSessionId !== null && board.rootSessionId !== undefined) {
      const live = agents?.get?.(board.rootSessionId)
      if (live !== undefined) {
        entry = { id: String(live.id), agent: live, handle: null }
      } else {
        try {
          const resumed = await resumeBoardRoot(this.ctx, board.rootSessionId)
          entry = { id: resumed.id, agent: resumed.agent, handle: resumed.handle }
        } catch (error) {
          // A reload/overlapping dispatcher may still be releasing the old
          // write handle. If the session is live, adopt it; otherwise retry
          // once after a short release window.
          const message = error instanceof Error ? error.message : String(error)
          if (!message.includes('already owned by an active write handle')) throw error
          await new Promise((resolve) => setTimeout(resolve, 250))
          const liveAfter = agents?.get?.(board.rootSessionId)
          if (liveAfter !== undefined) {
            entry = { id: String(liveAfter.id), agent: liveAfter, handle: null }
          } else {
            const resumed = await resumeBoardRoot(this.ctx, board.rootSessionId)
            entry = { id: resumed.id, agent: resumed.agent, handle: resumed.handle }
          }
        }
      }
    } else {
      const created = await createBoardRoot(this.ctx, {
        cwd: board.workspaceDir ?? process.cwd(),
        agentPreset: board.agentPreset ?? this.config.board.agentPreset ?? null,
      })
      entry = { id: created.id, agent: created.agent, handle: created.handle }
      this.store.setRootSession(board.sessionId, {
        rootSessionId: entry.id,
        workspaceDir: board.workspaceDir,
        runtimeState: 'running',
      })
    }
    this.roots.set(sessionId, entry)
    return entry.agent
  }

  async tick() {
    if (this.stopped || this.ticking) return
    this.ticking = true
    try {
      this.store.expireLeases()
      const summaries = this.store.listBoardSummaries()
      this.refreshRuntime(summaries)
      this.initializeCheckpoints(summaries)
      this.heartbeatRunning()
      this.cancelInactive(summaries)
      if (this.config.runtime.enabled) this.dispatchAvailable(summaries)
    } catch (error) {
      this.logger.warn?.(`[dsh-blackboard] tick failed: ${errorText(error)}`)
    } finally {
      this.ticking = false
    }
  }

  refreshRuntime(summaries) {
    const active = new Set(summaries.filter((summary) => summary.status === 'active').map((summary) => summary.sessionId))
    for (const id of [...this.runtimeSessionIds]) {
      if (!active.has(id)) this.runtimeSessionIds.delete(id)
    }
  }

  initializeCheckpoints(summaries) {
    for (const summary of summaries) {
      if (summary.status !== 'active' || this.checkpoints.has(summary.sessionId)) continue
      const open = summary.workingIntentCount + summary.unclaimedIntentCount
      if (open === 0) continue
      this.checkpoints.set(summary.sessionId, {
        factCount: summary.factCount,
        hintCount: summary.hintCount,
        openIntentCount: open,
      })
    }
  }

  heartbeatRunning() {
    for (const entry of this.running.values()) {
      try {
        if (entry.intentId !== null) {
          this.store.heartbeatIntent(entry.sessionId, entry.intentId, entry.workerName)
        } else if (entry.taskType === 'reason') {
          this.store.heartbeatReason(entry.sessionId, entry.workerName)
        }
      } catch {
        // A lease lost to stop/completion is expected; the task will settle.
      }
    }
  }

  cancelInactive(summaries) {
    const status = new Map(summaries.map((summary) => [summary.sessionId, summary.status]))
    for (const entry of this.running.values()) {
      const current = status.get(entry.sessionId)
      if (current !== 'active') entry.controller.abort(`board ${current ?? 'deleted'}`)
    }
  }

  /** Abort every running task for one board (stop/delete/reopen). */
  cancelBoard(sessionId) {
    for (const entry of this.running.values()) {
      if (entry.sessionId === sessionId) entry.controller.abort('board inactive')
    }
  }

  runningForSession(sessionId) {
    let count = 0
    for (const entry of this.running.values()) {
      if (entry.sessionId === sessionId) count += 1
    }
    return count
  }

  dispatchAvailable(summaries) {
    if (this.running.size >= this.config.runtime.maxWorkers) return
    const active = summaries.filter((summary) => summary.status === 'active')
    if (active.length === 0) return
    const running = this.ordered(active.filter((summary) => this.runtimeSessionIds.has(summary.sessionId)))
    const idle = this.ordered(active.filter((summary) => !this.runtimeSessionIds.has(summary.sessionId)))

    let dispatched = true
    while (dispatched && this.running.size < this.config.runtime.maxWorkers) {
      dispatched = false
      for (const summary of running) {
        if (this.running.size >= this.config.runtime.maxWorkers) return
        if (this.tryDispatch(summary.sessionId)) dispatched = true
      }
      if (dispatched) continue
      if (this.runningSessionCount(active) >= this.config.runtime.maxRunningBoards) return
      for (const summary of idle) {
        if (this.runningSessionCount(active) >= this.config.runtime.maxRunningBoards) return
        if (this.tryDispatch(summary.sessionId)) {
          this.runtimeSessionIds.add(summary.sessionId)
          dispatched = true
          break
        }
      }
    }
  }

  ordered(summaries) {
    if (summaries.length === 0) return []
    const ids = summaries.map((summary) => summary.sessionId).sort()
    const offset = this.cursor % ids.length
    this.cursor += 1
    const orderedIds = ids.slice(offset).concat(ids.slice(0, offset))
    const byId = new Map(summaries.map((summary) => [summary.sessionId, summary]))
    return orderedIds.map((id) => byId.get(id))
  }

  runningSessionCount(active) {
    const ids = new Set(active.map((summary) => summary.sessionId))
    let count = 0
    for (const id of this.runtimeSessionIds) if (ids.has(id)) count += 1
    return count
  }

  tryDispatch(sessionId) {
    if (this.runningForSession(sessionId) >= this.config.runtime.maxBoardWorkers) return false
    let detail
    try {
      detail = this.store.detail(sessionId)
    } catch {
      return false
    }
    if (detail.board.status !== 'active') return false

    if (this.isInitial(detail)) {
      if (detail.board.reason !== null) return false
      if (this.requiresBootstrap(detail)) {
        const intent = this.ensureBootstrapIntent(detail)
        if (intent === null || intent.worker !== null) return false
        if (this.hasRunningBootstrap(sessionId)) return false
        return this.dispatchBootstrap(detail, intent)
      }
      return this.dispatchReason(detail, 'initial')
    }

    if (detail.board.reason === null) {
      const trigger = this.reasonTrigger(detail)
      if (trigger !== null) return this.dispatchReason(detail, trigger)
    }

    const locallyRunning = new Set(
      [...this.running.values()]
        .filter((entry) => entry.sessionId === sessionId && entry.taskType === 'explore' && entry.intentId !== null)
        .map((entry) => entry.intentId),
    )
    const unclaimed = detail.intents.filter((intent) => intent.to === null
      && intent.worker === null
      && !locallyRunning.has(intent.id)
      && !this.isBootstrapIntent(intent))
    if (unclaimed.length === 0) return false
    const newest = unclaimed.reduce((best, intent) => (intent.createdAt > best.createdAt ? intent : best))
    return this.dispatchExplore(detail, newest)
  }

  isBootstrapIntent(intent) {
    return intent.description === BOOTSTRAP_DESCRIPTION
      && intent.creator === BOOTSTRAP_CREATOR
      && intent.from.length === 1
      && intent.from[0] === 'origin'
      && intent.to === null
  }

  getBootstrapIntent(detail) {
    const all = detail.intents.filter((intent) => this.isBootstrapIntent(intent))
    if (all.length === 0) return null
    return all.sort((left, right) => (Number(left.worker !== null) - Number(right.worker !== null))
      || (left.createdAt - right.createdAt)
      || left.id.localeCompare(right.id))[0]
  }

  isInitial(detail) {
    const ids = new Set(detail.facts.map((fact) => fact.id))
    if (ids.size !== 2 || !ids.has('origin') || !ids.has('goal')) return false
    if (detail.intents.length === 0) return true
    return detail.intents.every((intent) => this.isBootstrapIntent(intent))
  }

  requiresBootstrap(detail) {
    if (!detail.board.bootstrapEnabled) return false
    if (this.getBootstrapIntent(detail) !== null) return true
    return this.config.workers.some((worker) => worker.taskTypes.includes('bootstrap'))
  }

  ensureBootstrapIntent(detail) {
    const existing = this.getBootstrapIntent(detail)
    if (existing !== null) return existing
    try {
      return this.store.declareIntent(detail.board.sessionId, {
        from: ['origin'],
        description: BOOTSTRAP_DESCRIPTION,
        creator: BOOTSTRAP_CREATOR,
        worker: null,
      })
    } catch (error) {
      this.logger.warn?.(`[dsh-blackboard] bootstrap intent create failed: ${errorText(error)}`)
      return null
    }
  }

  hasRunningBootstrap(sessionId) {
    for (const entry of this.running.values()) {
      if (entry.sessionId === sessionId && entry.taskType === 'bootstrap') return true
    }
    return false
  }

  reasonTrigger(detail) {
    const open = detail.intents.filter((intent) => intent.to === null).length
    const checkpoint = this.checkpoints.get(detail.board.sessionId)
    if (checkpoint === undefined) return 'initial'
    const changes = []
    if (detail.facts.length > checkpoint.factCount) changes.push(`facts:${checkpoint.factCount}->${detail.facts.length}`)
    if (detail.hints.length > checkpoint.hintCount) changes.push(`hints:${checkpoint.hintCount}->${detail.hints.length}`)
    if (checkpoint.openIntentCount > 0 && open === 0) changes.push(`open_intents:${checkpoint.openIntentCount}->0`)
    return changes.length === 0 ? null : changes.join(',')
  }

  selectWorker(taskType) {
    const load = new Map()
    for (const entry of this.running.values()) {
      load.set(entry.workerName, (load.get(entry.workerName) ?? 0) + 1)
    }
    const timestamp = now()
    const candidates = this.config.workers.filter((worker) => {
      if (!worker.taskTypes.includes(taskType)) return false
      if ((load.get(worker.name) ?? 0) >= worker.maxRunning) return false
      const key = `${taskType}:${worker.name}`
      const until = this.cooldowns.get(key)
      if (until !== undefined && until > timestamp) return false
      return true
    })
    if (candidates.length === 0) return null
    candidates.sort((left, right) => {
      if (left.priority !== right.priority) return left.priority - right.priority
      const delta = (load.get(left.name) ?? 0) - (load.get(right.name) ?? 0)
      if (delta !== 0) return delta
      return Math.random() - 0.5
    })
    return candidates[0]
  }

  cooldown(taskType, workerName) {
    this.cooldowns.set(`${taskType}:${workerName}`, now() + COOLDOWN_SECONDS)
  }

  begin(sessionId, taskType, workerName, intentId, snapshot) {
    const runId = this.store.createRun({ sessionId, taskType, intentId, workerName })
    const entry = {
      runId,
      sessionId,
      taskType,
      workerName,
      intentId,
      controller: new AbortController(),
      startedAt: now(),
      snapshot,
      done: undefined,
    }
    this.running.set(runId, entry)
    return entry
  }

  finish(entry, status, { phase = 'execute', output = null, error = null } = {}) {
    this.running.delete(entry.runId)
    try {
      this.store.finishRun(entry.runId, { status, phase, output, error })
    } catch (cause) {
      this.logger.warn?.(`[dsh-blackboard] run record update failed: ${errorText(cause)}`)
    }
  }

  stillActive(sessionId) {
    try {
      return this.store.getBoard(sessionId, { expire: false }).status === 'active'
    } catch {
      return false
    }
  }

  releaseIntent(sessionId, intentId, workerName) {
    try {
      this.store.releaseIntent(sessionId, intentId, workerName)
    } catch {
      // Already inactive or re-claimed; nothing to do.
    }
  }

  releaseReason(sessionId, workerName) {
    try {
      this.store.releaseReason(sessionId, workerName)
    } catch {
      // Already completed/stopped; the server clears the lease.
    }
  }

  dispatchBootstrap(detail, intent) {
    const worker = this.selectWorker('bootstrap')
    if (worker === null) return false
    try {
      this.store.claimIntent(detail.board.sessionId, intent.id, worker.name)
    } catch {
      return false
    }
    const entry = this.begin(detail.board.sessionId, 'bootstrap', worker.name, intent.id, {
      factCount: detail.facts.length,
      hintCount: detail.hints.length,
      openIntentCount: detail.intents.filter((item) => item.to === null).length,
    })
    entry.done = this.runBootstrap(detail, intent, worker, entry)
    return true
  }

  async runBootstrap(detail, intent, worker, entry) {
    const sessionId = detail.board.sessionId
    let phase = 'execute'
    try {
      const root = await this.ensureRoot(detail.board)
      const result = await this.runner.run({
        board: detail.board,
        taskType: 'bootstrap',
        worker,
        parentAgent: root,
        prompt: bootstrapPrompt(detail),
        concludePrompt: bootstrapConcludePrompt(detail),
        timeoutSeconds: this.config.tasks.bootstrap.timeout,
        concludeTimeoutSeconds: this.config.tasks.bootstrap.concludeTimeout,
        signal: entry.controller.signal,
        validateExecute: validateBootstrapExecutePayload,
        validateConclude: validateBootstrapConcludePayload,
        onChild: (childId) => this.store.attachRunSession(entry.runId, childId),
      })
      phase = result.phase
      if (result.status === 'success') {
        if (!this.stillActive(sessionId)) {
          this.finish(entry, 'cancelled', { phase })
          this.releaseIntent(sessionId, intent.id, worker.name)
          return
        }
        try {
          const conclusion = this.store.concludeIntent(sessionId, intent.id, {
            worker: worker.name,
            description: result.parsed.kind === 'complete' ? result.parsed.data.factDescription : result.parsed.data,
          })
          let completed = false
          if (result.parsed.kind === 'complete') {
            try {
              this.store.complete(sessionId, {
                from: [conclusion.fact.id],
                description: result.parsed.data.completeDescription,
                worker: worker.name,
              })
              completed = true
            } catch (error) {
              this.logger.warn?.(`[dsh-blackboard] bootstrap complete write failed: ${errorText(error)}`)
            }
          }
          this.finish(entry, 'success', { phase })
          if (completed) this.announceCompletion(sessionId, worker.name)
        } catch (error) {
          this.finish(entry, 'failed', { phase, error: errorText(error) })
          this.releaseIntent(sessionId, intent.id, worker.name)
        }
        return
      }
      if (result.status === 'rejected') {
        this.cooldown('bootstrap', worker.name)
        this.finish(entry, 'rejected', { phase })
      } else {
        this.finish(entry, result.status, { phase, error: result.error })
      }
      this.releaseIntent(sessionId, intent.id, worker.name)
    } catch (error) {
      this.finish(entry, 'failed', { phase, error: errorText(error) })
      this.releaseIntent(sessionId, intent.id, worker.name)
    }
  }

  dispatchReason(detail, trigger) {
    const worker = this.selectWorker('reason')
    if (worker === null) return false
    try {
      this.store.claimReason(detail.board.sessionId, { worker: worker.name, trigger })
    } catch {
      return false
    }
    const entry = this.begin(detail.board.sessionId, 'reason', worker.name, null, {
      factCount: detail.facts.length,
      hintCount: detail.hints.length,
      openIntentCount: detail.intents.filter((item) => item.to === null).length,
    })
    entry.done = this.runReason(detail, worker, entry)
    return true
  }

  async runReason(detail, worker, entry) {
    const sessionId = detail.board.sessionId
    const openIntentsEmpty = entry.snapshot.openIntentCount === 0
    try {
      const root = await this.ensureRoot(detail.board)
      const result = await this.runner.run({
        board: detail.board,
        taskType: 'reason',
        worker,
        parentAgent: root,
        prompt: reasonPrompt(detail, this.config.tasks.reason.maxIntents),
        concludePrompt: undefined,
        timeoutSeconds: this.config.tasks.reason.timeout,
        concludeTimeoutSeconds: 0,
        signal: entry.controller.signal,
        validateExecute: (payload) => validateReasonPayload(payload, openIntentsEmpty, this.config.tasks.reason.maxIntents),
        validateConclude: () => {
          throw new Error('reason has no conclude fallback')
        },
        onChild: (childId) => this.store.attachRunSession(entry.runId, childId),
      })
      if (result.status === 'success') {
        if (this.stillActive(sessionId)) {
          try {
            const parsed = result.parsed
            if (parsed.kind === 'complete') {
              this.store.complete(sessionId, {
                from: parsed.data.from,
                description: parsed.data.description,
                worker: worker.name,
              })
              this.announceCompletion(sessionId, worker.name)
            } else if (parsed.kind === 'intents') {
              for (const intent of parsed.data) {
                try {
                  this.store.declareIntent(sessionId, {
                    from: intent.from,
                    description: intent.description,
                    creator: worker.name,
                    worker: null,
                  })
                } catch (error) {
                  this.logger.warn?.(`[dsh-blackboard] reason intent write failed: ${errorText(error)}`)
                }
              }
            }
            this.checkpoints.set(sessionId, { ...entry.snapshot })
          } catch (error) {
            this.logger.warn?.(`[dsh-blackboard] reason writeback failed: ${errorText(error)}`)
          }
        }
        this.finish(entry, 'success')
      } else {
        this.finish(entry, result.status, { error: result.error })
      }
    } catch (error) {
      this.finish(entry, 'failed', { error: errorText(error) })
    } finally {
      this.releaseReason(sessionId, worker.name)
    }
  }

  dispatchExplore(detail, intent) {
    const worker = this.selectWorker('explore')
    if (worker === null) return false
    try {
      this.store.claimIntent(detail.board.sessionId, intent.id, worker.name)
    } catch {
      return false
    }
    const entry = this.begin(detail.board.sessionId, 'explore', worker.name, intent.id, {
      factCount: detail.facts.length,
      hintCount: detail.hints.length,
      openIntentCount: detail.intents.filter((item) => item.to === null).length,
    })
    entry.done = this.runExplore(detail, intent, worker, entry)
    return true
  }

  async runExplore(detail, intent, worker, entry) {
    const sessionId = detail.board.sessionId
    let phase = 'execute'
    try {
      const root = await this.ensureRoot(detail.board)
      const result = await this.runner.run({
        board: detail.board,
        taskType: 'explore',
        worker,
        parentAgent: root,
        prompt: explorePrompt(detail, intent),
        concludePrompt: exploreConcludePrompt(detail, intent),
        timeoutSeconds: this.config.tasks.explore.timeout,
        concludeTimeoutSeconds: this.config.tasks.explore.concludeTimeout,
        signal: entry.controller.signal,
        validateExecute: validateExplorePayload,
        validateConclude: validateExplorePayload,
        onChild: (childId) => this.store.attachRunSession(entry.runId, childId),
      })
      phase = result.phase
      if (result.status === 'success') {
        if (!this.stillActive(sessionId)) {
          this.finish(entry, 'cancelled', { phase })
          this.releaseIntent(sessionId, intent.id, worker.name)
          return
        }
        try {
          this.store.concludeIntent(sessionId, intent.id, {
            worker: worker.name,
            description: result.parsed.data,
          })
          this.finish(entry, 'success', { phase })
        } catch (error) {
          this.finish(entry, 'failed', { phase, error: errorText(error) })
          this.releaseIntent(sessionId, intent.id, worker.name)
        }
        return
      }
      if (result.status === 'rejected') this.cooldown('explore', worker.name)
      this.finish(entry, result.status, { phase, error: result.error })
      this.releaseIntent(sessionId, intent.id, worker.name)
    } catch (error) {
      this.finish(entry, 'failed', { phase, error: errorText(error) })
      this.releaseIntent(sessionId, intent.id, worker.name)
    }
  }

  announceCompletion(sessionId, workerName) {
    try {
      const detail = this.store.detail(sessionId)
      const message = `This session's blackboard is completed by ${workerName}. `
        + `Facts: ${detail.facts.length}, intents: ${detail.intents.length}, hints: ${detail.hints.length}. `
        + 'Use blackboard_status to inspect the graph; the Blackboard tab updates itself.'
      notifySession(this.ctx, detail.board.sessionId, message, this.logger)
      finishWorkspace(this.config, detail.board.workspaceDir)
    } catch (error) {
      this.logger.warn?.(`[dsh-blackboard] completion notification failed: ${errorText(error)}`)
    }
  }

  /** Expose a YAML snapshot for tools/debug. */
  snapshot(sessionId) {
    return exportYaml(this.store.detail(sessionId))
  }
}
