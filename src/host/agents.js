import { randomUUID } from 'node:crypto'

/** Resolve the model route used when resuming a session for background work. */
export function defaultAgentOptions(ctx) {
  const selection = ctx.get?.('agentDefaultModel')?.currentSelection?.()
  if (selection === undefined || selection === null) return undefined
  return {
    provider: selection.provider,
    model: selection.model,
    ...(selection.reasoningEffort === undefined ? {} : { reasoningEffort: selection.reasoningEffort }),
  }
}

/** Resume the lead session so it can own background workers directly. */
export async function resumeLeadAgent(ctx, sessionId) {
  const agents = ctx.get?.('agents')
  if (agents === undefined) throw new Error('agent service is unavailable; cannot resume the lead session')
  const agentOptions = defaultAgentOptions(ctx)
  const handle = await agents.resume({
    resumeSessionId: sessionId,
    ...(agentOptions === undefined ? {} : { agentOptions }),
  })
  return { id: String(handle.agent.id), agent: handle.agent, handle }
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
