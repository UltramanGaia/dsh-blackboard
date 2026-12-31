import { formatTimestamp, yamlString } from './util.js'

/** Cairn-compatible YAML snapshot (blackboard / hints / facts / intents). */
export function exportYaml(detail) {
  const { board, facts, intents, hints } = detail
  const lines = []
  lines.push('blackboard:')
  lines.push(`  origin: ${yamlString(board.origin)}`)
  lines.push(`  goal: ${yamlString(board.goal)}`)
  lines.push(`  bootstrap_enabled: ${board.bootstrapEnabled ? 'true' : 'false'}`)

  if (hints.length > 0) {
    lines.push('hints:')
    for (const hint of hints) {
      lines.push(`- content: ${yamlString(hint.content)}`)
      lines.push(`  creator: ${yamlString(hint.creator)}`)
      lines.push(`  created_at: ${yamlString(formatTimestamp(hint.createdAt) ?? '')}`)
    }
  }

  lines.push('facts:')
  for (const fact of facts) {
    lines.push(`- id: ${fact.id}`)
    lines.push(`  description: ${yamlString(fact.description)}`)
  }

  if (intents.length > 0) {
    lines.push('intents:')
    for (const intent of intents) {
      lines.push(`- from: [${intent.from.join(', ')}]`)
      lines.push(`  to: ${intent.to === null ? 'null' : intent.to}`)
      lines.push(`  description: ${yamlString(intent.description)}`)
      lines.push(`  creator: ${yamlString(intent.creator)}`)
      lines.push(`  worker: ${intent.worker === null ? 'null' : yamlString(intent.worker)}`)
      lines.push(`  created_at: ${yamlString(formatTimestamp(intent.createdAt) ?? '')}`)
      lines.push(`  concluded_at: ${intent.concludedAt === null ? 'null' : yamlString(formatTimestamp(intent.concludedAt) ?? '')}`)
    }
  }

  return `${lines.join('\n')}\n`
}

/** Cairn-compatible timeline derived from the current graph. */
export function exportTimeline(detail) {
  const { board, facts, intents, hints } = detail
  const factsById = new Map(facts.map((fact) => [fact.id, fact.description]))
  const events = [] // {time, order, text}
  let order = 0

  events.push({
    time: board.createdAt,
    order: order++,
    text: `[${formatTimestamp(board.createdAt) ?? ''}] BLACKBOARD CREATED\n  origin: ${factsById.get('origin') ?? ''}\n  goal: ${factsById.get('goal') ?? ''}`,
  })

  for (const hint of hints) {
    events.push({
      time: hint.createdAt,
      order: order++,
      text: `[${formatTimestamp(hint.createdAt) ?? ''}] HINT by ${hint.creator}\n  ${hint.content}`,
    })
  }

  for (const intent of intents) {
    const from = intent.from.join(', ')
    let meta = `  from: ${from}`
    if (intent.worker !== null && intent.concludedAt === null) meta += `\n  worker: ${intent.worker} (in progress)`
    events.push({
      time: intent.createdAt,
      order: order++,
      text: `[${formatTimestamp(intent.createdAt) ?? ''}] INTENT DECLARED ${intent.id} by ${intent.creator}\n${meta}\n  ${intent.description}`,
    })
    if (intent.concludedAt === null || intent.to === null) continue
    const actor = intent.worker ?? intent.creator
    const concluded = formatTimestamp(intent.concludedAt) ?? ''
    if (intent.to === 'goal') {
      events.push({
        time: intent.concludedAt,
        order: order++,
        text: `[${concluded}] BLACKBOARD COMPLETED by ${actor}\n  via: ${intent.id} from ${from}`,
      })
    } else {
      events.push({
        time: intent.concludedAt,
        order: order++,
        text: `[${concluded}] INTENT CONCLUDED ${intent.id} by ${actor}\n  from: ${from}\n  produced: ${intent.to}\n  ${factsById.get(intent.to) ?? ''}`,
      })
    }
  }

  events.sort((left, right) => (left.time - right.time) || (left.order - right.order))
  return `${events.map((event) => event.text).join('\n\n')}\n`
}

/** Compact JSON for debugging. */
export function exportJson(detail, runs = []) {
  return JSON.stringify({ ...detail, runs }, null, 2)
}
