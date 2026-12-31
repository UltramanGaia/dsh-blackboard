import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { exportYaml } from './export.js'
import { writeGraphSnapshot } from './workspace.js'

const PROMPT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'prompts')

const cache = new Map()

export function loadPrompt(name) {
  if (!cache.has(name)) cache.set(name, readFileSync(join(PROMPT_DIR, name), 'utf8'))
  return cache.get(name)
}

function json(value) {
  return JSON.stringify(value, null, 2)
}

function render(template, replacements) {
  let text = template
  for (const [key, value] of Object.entries(replacements)) {
    text = text.replaceAll(`{${key}}`, value)
  }
  return text
}

function hintPayload(detail) {
  return detail.hints.map((hint) => ({
    id: hint.id,
    content: hint.content,
    creator: hint.creator,
    created_at: hint.createdAt,
  }))
}

const EXECUTION_NOTE = `

# Execution Environment
You are running inside DeepSeek Harness with shell and file tools in the current working directory. Use them to actually perform the work. Do not claim a result you have not verified with a tool.
`

export function bootstrapPrompt(detail) {
  return render(loadPrompt('bootstrap.md'), {
    origin: detail.board.origin,
    goal: detail.board.goal,
    hints: json(hintPayload(detail)),
  }) + EXECUTION_NOTE
}

export function bootstrapConcludePrompt(detail) {
  return render(loadPrompt('bootstrap_conclude.md'), {
    origin: detail.board.origin,
    goal: detail.board.goal,
    hints: json(hintPayload(detail)),
  }) + EXECUTION_NOTE
}

function graphBlock(detail, phase) {
  const yaml = exportYaml(detail).trim()
  return writeGraphSnapshot(detail.board.sessionId, phase, yaml)
}

export function reasonPrompt(detail, maxIntents, phase = 'reason_execute') {
  const openIntents = detail.intents
    .filter((intent) => intent.to === null)
    .map((intent) => ({ id: intent.id, from: intent.from, description: intent.description, worker: intent.worker }))
  const allowedFactIds = detail.facts.filter((fact) => fact.id !== 'goal').map((fact) => fact.id)
  return render(loadPrompt('reason.md'), {
    graph_yaml: graphBlock(detail, phase),
    fact_ids: json(allowedFactIds),
    open_intents: json(openIntents),
    max_intents: String(maxIntents),
  })
}

export function explorePrompt(detail, intent) {
  return render(loadPrompt('explore.md'), {
    graph_yaml: graphBlock(detail, 'explore_execute'),
    intent_id: intent.id,
    intent_description: intent.description,
  }) + EXECUTION_NOTE
}

export function exploreConcludePrompt(detail, intent) {
  return render(loadPrompt('explore_conclude.md'), {
    graph_yaml: graphBlock(detail, 'explore_conclude'),
    intent_id: intent.id,
    intent_description: intent.description,
  }) + EXECUTION_NOTE
}
