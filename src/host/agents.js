import { randomUUID } from 'node:crypto'

/** Create the dedicated per-board root session that owns all workers. */
export function defaultAgentOptions(ctx) {
  const selection = ctx.get?.('agentDefaultModel')?.currentSelection?.()
  if (selection === undefined || selection === null) return undefined
  return {
    provider: selection.provider,
    model: selection.model,
    ...(selection.reasoningEffort === undefined ? {} : { reasoningEffort: selection.reasoningEffort }),
  }
}

export async function createBoardRoot(ctx, { cwd, agentPreset = null }) {
  const agents = ctx.get?.('agents')
  if (agents === undefined) throw new Error('agent service is unavailable; cannot create the blackboard root session')
  const sessionId = randomUUID()
  const agentOptions = defaultAgentOptions(ctx)
  const handle = await agents.create({
    sessionId,
    meta: { cwd, ...(agentPreset === null ? {} : { agentPreset }) },
    ...(agentOptions === undefined ? {} : { agentOptions }),
  })
  return { id: String(handle.agent.id), agent: handle.agent, handle }
}

/** Resume a board root after a DSH restart. */
export async function resumeBoardRoot(ctx, sessionId) {
  const agents = ctx.get?.('agents')
  if (agents === undefined) throw new Error('agent service is unavailable; cannot resume the blackboard root session')
  const agentOptions = defaultAgentOptions(ctx)
  const handle = await agents.resume({
    resumeSessionId: sessionId,
    ...(agentOptions === undefined ? {} : { agentOptions }),
  })
  return { id: String(handle.agent.id), agent: handle.agent, handle }
}

/** Dispose a root handle without letting teardown failures break the scheduler. */
export async function disposeRoot(handle, logger = console) {
  if (handle === undefined || handle === null) return
  try {
    await handle.dispose()
  } catch (error) {
    logger.warn?.(`[dsh-blackboard] root session dispose failed: ${error?.message ?? error}`)
  }
}

/** Wake the owner session with a short completion/status message. */
export function notifySession(ctx, sessionId, text, logger = console) {
  if (typeof sessionId !== 'string' || sessionId.length === 0) return false
  try {
    const agents = ctx.get?.('agents')
    const agent = agents?.get?.(sessionId)
    if (agent === undefined) return false
    agent.followup({
      id: randomUUID(),
      role: 'user',
      content: [{ type: 'text', text }],
      source: { kind: 'user' },
    })
    return true
  } catch (error) {
    logger.warn?.(`[dsh-blackboard] notify failed: ${error?.message ?? error}`)
    return false
  }
}
