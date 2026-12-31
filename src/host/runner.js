import { resultPayload } from './validation.js'

const TIMEOUT = Symbol('timeout')
const ABORTED = Symbol('aborted')

function raceTimeout(promise, ms) {
  if (!Number.isFinite(ms) || ms <= 0) return promise
  let timer
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(TIMEOUT), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

function abortPromise(signal) {
  if (signal === undefined) return new Promise(() => {})
  if (signal.aborted) return Promise.resolve(ABORTED)
  return new Promise((resolve) => {
    signal.addEventListener('abort', () => resolve(ABORTED), { once: true })
  })
}

function settlement(promise) {
  return promise.then((value) => ({ kind: 'value', value }), (error) => ({ kind: 'error', error }))
}

/** Output schemas are intentionally permissive; validation.js is authoritative. */
export function schemaFor() {
  const dataProperties = {
    fact: {
      type: 'object',
      properties: { description: { type: 'string' } },
      required: ['description'],
      additionalProperties: true,
    },
    complete: {
      type: 'object',
      properties: { from: { type: 'array', items: { type: 'string' } }, description: { type: 'string' } },
      additionalProperties: true,
    },
    intents: {
      type: 'array',
      items: {
        type: 'object',
        properties: { from: { type: 'array', items: { type: 'string' } }, description: { type: 'string' } },
        required: ['from', 'description'],
        additionalProperties: true,
      },
    },
    description: { type: 'string' },
  }
  return {
    type: 'object',
    properties: {
      accepted: { type: 'boolean' },
      data: { type: 'object', properties: dataProperties, additionalProperties: true },
      reason: { type: 'string' },
    },
    required: ['accepted'],
    additionalProperties: true,
  }
}

/**
 * One task's worker lifetime: spawn, main timeout, conclude fallback,
 * interrupt, validation and disposal. The dispatcher owns claim/writeback.
 */
export class WorkerRunner {
  constructor({ ctx, logger = console }) {
    this.ctx = ctx
    this.logger = logger
  }

  supports(worker) {
    return worker.type === 'spawn' && this.ctx.get?.('subagents') !== undefined
  }

  async run({
    board,
    taskType,
    worker,
    prompt,
    concludePrompt,
    parentAgent,
    timeoutSeconds,
    concludeTimeoutSeconds,
    signal,
    validateExecute,
    validateConclude,
    onChild,
  }) {
    const subagents = this.ctx.get?.('subagents')
    if (subagents === undefined) throw new Error('subagent service is unavailable')
    if (worker.type !== 'spawn') throw new Error(`unsupported worker type: ${worker.type}`)

    const controller = new AbortController()
    const onOuterAbort = () => controller.abort(signal?.reason)
    if (signal !== undefined) {
      if (signal.aborted) return { status: 'cancelled', phase: 'execute' }
      signal.addEventListener('abort', onOuterAbort, { once: true })
    }

    let activation
    try {
      const agentOptions = {}
      if (worker.provider !== null) agentOptions.provider = worker.provider
      if (worker.model !== null) agentOptions.model = worker.model
      if (worker.reasoningEffort !== null) agentOptions.reasoningEffort = worker.reasoningEffort

      activation = await subagents.startActivation({
        provider: 'spawn',
        parent: parentAgent,
        delivery: 'caller',
        label: `${board.sessionId}/${taskType}`,
        ...(board.workspaceDir === null ? {} : { cwd: board.workspaceDir }),
        ...(Object.keys(agentOptions).length > 0 ? { agentOptions } : {}),
        ...((worker.agentPreset ?? board.agentPreset) === null
          ? {}
          : { agentPreset: worker.agentPreset ?? board.agentPreset }),
        prompt: [{ type: 'text', text: prompt }],
        outputSchema: schemaFor(taskType),
        signal: controller.signal,
      })
      onChild?.(activation.childId)

      const main = await Promise.race([
        settlement(activation.result),
        raceTimeout(new Promise(() => {}), timeoutSeconds * 1000),
        abortPromise(controller.signal),
      ])

      if (main === ABORTED) {
        return { status: 'cancelled', phase: 'execute', childId: activation.childId }
      }

      let needsFallback = main === TIMEOUT
      if (!needsFallback && main.kind === 'error') throw main.error
      if (!needsFallback) {
        const payload = resultPayload(main.value)
        if (payload !== null && typeof payload === 'object' && payload.accepted === false) {
          return { status: 'rejected', phase: 'execute', childId: activation.childId, payload }
        }
        try {
          const parsed = validateExecute(payload)
          return { status: 'success', phase: 'execute', childId: activation.childId, parsed, payload }
        } catch (error) {
          this.logger.warn?.(`[dsh-blackboard] ${board.sessionId} ${taskType} execute output invalid: ${error?.message ?? error}`)
          needsFallback = true
        }
      }

      // Main phase timed out or returned an unusable conclusion: stop the
      // current exploration and ask the same child to summarize, as Cairn does.
      if (typeof concludePrompt !== 'string' || concludePrompt.length === 0) {
        await this.dispose(activation)
        return {
          status: main === TIMEOUT ? 'timeout' : 'invalid',
          phase: 'execute',
          childId: activation.childId,
        }
      }

      this.logger.info?.(`[dsh-blackboard] ${board.sessionId} ${taskType} entering conclude fallback`)
      try {
        subagents.interrupt?.(activation.childId, { kind: 'ancestor', agent: parentAgent })
      } catch (error) {
        this.logger.warn?.(`[dsh-blackboard] interrupt before conclude failed: ${error?.message ?? error}`)
      }
      try {
        await subagents.sendMessage(
          parentAgent,
          activation.childId,
          [{ type: 'text', text: concludePrompt }],
          { signal: controller.signal },
        )
      } catch (error) {
        this.logger.warn?.(`[dsh-blackboard] conclude message failed: ${error?.message ?? error}`)
        return {
          status: 'timeout',
          phase: 'execute',
          childId: activation.childId,
          error: String(error?.message ?? error),
        }
      }

      const conclude = await Promise.race([
        settlement(activation.result),
        raceTimeout(new Promise(() => {}), concludeTimeoutSeconds * 1000),
        abortPromise(controller.signal),
      ])

      if (conclude === ABORTED) {
        return { status: 'cancelled', phase: 'conclude', childId: activation.childId }
      }
      if (conclude === TIMEOUT) {
        return { status: 'timeout', phase: 'conclude', childId: activation.childId }
      }
      if (conclude.kind === 'error') throw conclude.error
      const payload = resultPayload(conclude.value)
      if (payload !== null && typeof payload === 'object' && payload.accepted === false) {
        return { status: 'rejected', phase: 'conclude', childId: activation.childId, payload }
      }
      try {
        const parsed = validateConclude(payload)
        return { status: 'success', phase: 'conclude', childId: activation.childId, parsed, payload }
      } catch (error) {
        return {
          status: 'invalid',
          phase: 'conclude',
          childId: activation.childId,
          error: String(error?.message ?? error),
        }
      }
    } catch (error) {
      const aborted = controller.signal.aborted || signal?.aborted === true
      return {
        status: aborted ? 'cancelled' : 'failed',
        phase: 'execute',
        childId: activation?.childId,
        error: String(error?.message ?? error),
      }
    } finally {
      if (signal !== undefined) signal.removeEventListener('abort', onOuterAbort)
      if (activation !== undefined) await this.dispose(activation)
    }
  }

  async dispose(activation) {
    try {
      await activation.dispose()
    } catch (error) {
      this.logger.warn?.(`[dsh-blackboard] activation dispose failed: ${error?.message ?? error}`)
    }
  }
}
