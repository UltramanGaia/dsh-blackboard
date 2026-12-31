import { ensureWorkspace } from './workspace.js'

/** A registry-ready tool with a string canonical output. */
function defineTool({ name, description, parameters, execute }) {
  return {
    name,
    description,
    parameters,
    output: {
      schema: { type: 'string' },
      render(_args, value) {
        return [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }]
      },
    },
    execute,
  }
}

function text(value, field, { required = true } = {}) {
  if (value === undefined || value === null) {
    if (required) throw new Error(`${field} is required`)
    return undefined
  }
  if (typeof value !== 'string') throw new Error(`${field} must be a string`)
  const trimmed = value.trim()
  if (trimmed.length === 0) {
    if (required) throw new Error(`${field} must not be empty`)
    return undefined
  }
  return trimmed
}

function requireLead(store, exec, authorize = null) {
  const agent = exec?.agent
  if (agent === undefined || agent === null) throw new Error('blackboard tools require a calling agent session')
  // Board-spawned workers must never write the protocol. A user-delegated
  // subagent is still a legitimate control-plane caller, so only known worker
  // sessions are rejected here.
  if (store.isWorkerSession(String(agent.id))) {
    throw new Error('blackboard protocol tools are not available to board worker sessions')
  }
  if (authorize !== null && !authorize(agent)) {
    throw new Error('blackboard protocol tools are only available in the blackboard preset')
  }
  return agent
}

function currentBoard(store, agent) {
  const board = store.findBoard(String(agent.id))
  if (board === undefined) throw new Error('No blackboard for this session yet. Use blackboard_start first.')
  return board
}

function statusLine(board) {
  const running = board.runtimeState === 'running' ? 'running' : 'paused'
  return `${board.status} (${running})`
}

function formatDetail(detail, runs) {
  const open = detail.intents.filter((intent) => intent.to === null)
  const lines = []
  lines.push(`Blackboard — ${statusLine(detail.board)}`)
  lines.push(`origin: ${detail.board.origin}`)
  lines.push(`goal: ${detail.board.goal}`)
  if (detail.board.lastError !== null) lines.push(`last error: ${detail.board.lastError}`)
  lines.push(`facts ${detail.facts.length}, intents ${detail.intents.length} `
    + `(open ${open.length}, unclaimed ${open.filter((intent) => intent.worker === null).length}), hints ${detail.hints.length}`)

  if (open.length > 0) {
    lines.push('open intents:')
    for (const intent of open.slice(0, 20)) {
      const state = intent.worker === null ? 'unclaimed' : `in progress by ${intent.worker}`
      lines.push(`- ${intent.id} [${state}] from ${intent.from.join(', ')}: ${intent.description}`)
    }
    if (open.length > 20) lines.push(`- … ${open.length - 20} more`)
  }

  const recentFacts = detail.facts.slice(-12)
  lines.push('recent facts:')
  for (const fact of recentFacts) lines.push(`- ${fact.id}: ${fact.description}`)
  if (detail.facts.length > recentFacts.length) lines.push(`- … ${detail.facts.length - recentFacts.length} earlier facts omitted`)

  if (detail.hints.length > 0) {
    lines.push('hints:')
    for (const hint of detail.hints.slice(-5)) lines.push(`- [${hint.creator}] ${hint.content}`)
  }

  if (runs.length > 0) {
    lines.push('worker runs:')
    for (const run of runs.slice(0, 8)) {
      const child = run.childSessionId === null ? '' : ` session=${run.childSessionId}`
      lines.push(`- ${run.taskType} ${run.intentId ?? ''} ${run.workerName} ${run.status}${child}`)
    }
  }
  return lines.join('\n')
}

export function buildTools({ store, config, dispatcher, logger = console, authorize = null }) {
  void logger
  return [
    defineTool({
      name: 'blackboard_start',
      description: 'Start autonomous worker sessions for this session\'s blackboard. Origin and goal are the only required inputs. Workers explore toward goal and write confirmed facts back; the blackboard keeps running in the background. The Blackboard view tab updates automatically, so do not poll it.',
      parameters: {
        type: 'object',
        properties: {
          origin: { type: 'string', description: 'Known starting point, e.g. a target URL or a repository state.' },
          goal: { type: 'string', description: 'Success condition the workers must reach.' },
          hints: {
            type: 'array',
            description: 'Optional initial guidance. Strings or {content, creator} objects.',
            items: {},
          },
          bootstrap_enabled: { type: 'boolean', description: 'Run one direct solve attempt before structured exploration. Default true.' },
        },
        required: ['origin', 'goal'],
        additionalProperties: false,
      },
      async execute(args, exec) {
        const agent = requireLead(store, exec, authorize)
        const sessionId = String(agent.id)
        const existing = store.findBoard(sessionId, { expire: false })
        if (existing !== undefined) {
          return [
            `This session already has a blackboard (${existing.status}, ${existing.runtimeState}).`,
            existing.status === 'active'
              ? 'Use blackboard_status to inspect it.'
              : existing.status === 'stopped'
                ? 'Use blackboard_resume to continue it.'
                : 'Use blackboard_reopen to reopen it.',
          ].join('\n')
        }
        const hints = Array.isArray(args.hints)
          ? args.hints.map((hint) => (typeof hint === 'string'
              ? { content: hint, creator: 'human' }
              : { content: text(hint?.content, 'hint content'), creator: text(hint?.creator, 'hint creator', { required: false }) ?? 'human' }))
          : []
        const board = store.createBoard({
          sessionId,
          origin: text(args.origin, 'origin'),
          goal: text(args.goal, 'goal'),
          bootstrapEnabled: args.bootstrap_enabled !== false,
          hints,
          agentPreset: config.board.agentPreset ?? 'standard',
        })
        const inheritDir = agent.session?.header?.cwd
        const workspaceDir = ensureWorkspace(config, sessionId, { inheritDir })
        let warning
        try {
          await dispatcher.ensureRoot({ ...board, workspaceDir })
        } catch (error) {
          warning = error instanceof Error ? error.message : String(error)
          store.setRuntimeState(sessionId, 'paused', warning)
        }
        const latest = store.getBoard(sessionId, { expire: false })
        void dispatcher.tick()
        return [
          'Blackboard started for this session',
          `status: ${latest.status} (${latest.runtimeState})`,
          `workspace: ${latest.workspaceDir}`,
          `root session: ${latest.rootSessionId ?? '(not created)'}`,
          warning === undefined ? 'workers will start on the next scheduler tick' : `warning: ${warning}`,
          'Open the Blackboard tab in this session to watch the graph; workers report completion back to this session.',
        ].join('\n')
      },
    }),

    defineTool({
      name: 'blackboard_status',
      description: 'Read this session\'s own blackboard: facts, intents, hints, runs and status. Use this for a snapshot when you need to reason about the graph, not in a polling loop; the Blackboard view tab updates itself.',
      parameters: {
        type: 'object',
        properties: {
          include_worker_runs: { type: 'boolean', description: 'Include recent worker run records. Default true.' },
        },
        additionalProperties: false,
      },
      async execute(args, exec) {
        const agent = requireLead(store, exec, authorize)
        const board = store.findBoard(String(agent.id))
        if (board === undefined) return 'No blackboard for this session yet. Use blackboard_start to create one.'
        const detail = store.detail(board.sessionId)
        const runs = args.include_worker_runs === false ? [] : store.listRuns(board.sessionId)
        return formatDetail(detail, runs)
      },
    }),

    defineTool({
      name: 'blackboard_hint',
      description: 'Append a Hint to this session\'s blackboard. Hints are outside the fact graph; workers see them on their next task. Allowed in active, stopped and completed blackboards.',
      parameters: {
        type: 'object',
        properties: {
          content: { type: 'string', description: 'Guidance, constraint, or correction.' },
          creator: { type: 'string', description: 'Author label. Default human.' },
        },
        required: ['content'],
        additionalProperties: false,
      },
      async execute(args, exec) {
        const agent = requireLead(store, exec, authorize)
        const board = currentBoard(store, agent)
        const hint = store.addHint(board.sessionId, {
          content: text(args.content, 'content'),
          creator: text(args.creator, 'creator', { required: false }) ?? 'human',
        })
        void dispatcher.tick()
        return `Added hint ${hint.id} (board status: ${hint.status}).`
      },
    }),

    defineTool({
      name: 'blackboard_stop',
      description: 'Pause this session\'s blackboard. Running workers are cancelled and open intent claims are cleared; the blackboard can be resumed later. This does not mark the blackboard complete: completion exists only as a fact→goal edge written by a worker/reason result.',
      parameters: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      async execute(args, exec) {
        const agent = requireLead(store, exec, authorize)
        const board = currentBoard(store, agent)
        const updated = store.updateStatus(board.sessionId, 'stopped')
        dispatcher.cancelBoard(board.sessionId)
        return `Stopped this session's blackboard (${updated.status}); running workers are being cancelled.`
      },
    }),

    defineTool({
      name: 'blackboard_resume',
      description: 'Resume this session\'s stopped blackboard. The scheduler re-admits it and continues from the current graph.',
      parameters: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      async execute(args, exec) {
        const agent = requireLead(store, exec, authorize)
        const board = currentBoard(store, agent)
        const updated = store.updateStatus(board.sessionId, 'active')
        if (updated.rootSessionId === null) {
          try {
            await dispatcher.ensureRoot(updated)
          } catch (error) {
            store.setRuntimeState(updated.sessionId, 'paused', error instanceof Error ? error.message : String(error))
          }
        } else {
          store.setRuntimeState(updated.sessionId, 'running', null)
        }
        void dispatcher.tick()
        return 'Resumed this session\'s blackboard; it will be scheduled on the next tick.'
      },
    }),

    defineTool({
      name: 'blackboard_reopen',
      description: 'Reopen this session\'s completed blackboard after external validation found the completion wrong. The completion edge is removed, the correction is written as a new fact, and exploration continues.',
      parameters: {
        type: 'object',
        properties: {
          description: { type: 'string', description: 'Objective reason the previous completion was wrong.' },
          creator: { type: 'string', description: 'Author label. Default human.' },
        },
        required: ['description'],
        additionalProperties: false,
      },
      async execute(args, exec) {
        const agent = requireLead(store, exec, authorize)
        const board = currentBoard(store, agent)
        const result = store.reopen(board.sessionId, {
          description: text(args.description, 'description'),
          creator: text(args.creator, 'creator', { required: false }) ?? 'human',
        })
        try {
          await dispatcher.ensureRoot(result.board)
        } catch (error) {
          store.setRuntimeState(board.sessionId, 'paused', error instanceof Error ? error.message : String(error))
        }
        void dispatcher.tick()
        return `Reopened this session's blackboard; wrote correction fact ${result.fact.id} and reopened the graph.`
      },
    }),
  ]
}
