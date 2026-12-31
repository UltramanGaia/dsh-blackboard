/**
 * Worker output contracts, ported from Cairn's dispatcher/contracts.py.
 * Workers must return one JSON object; both the wrapped `{accepted, data}`
 * form and a bare data object are accepted, and fenced blocks are tolerated.
 */

const FENCED_BLOCK_RE = /```(?:json)?\s*\n?([\s\S]*?)```/gi

function tryParse(segment) {
  const text = segment.trim()
  if (text.length === 0) return undefined
  const attempts = [text]
  attempts.push(...[...text.matchAll(FENCED_BLOCK_RE)].map((match) => match[1].trim()))
  for (const candidate of attempts) {
    try {
      const parsed = JSON.parse(candidate)
      if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
    } catch { /* try next */ }
  }
  // Last resort: decode the first balanced object starting at each `{`.
  for (const candidate of attempts) {
    for (let index = 0; index < candidate.length; index += 1) {
      if (candidate[index] !== '{') continue
      let depth = 0
      let inString = false
      let escaped = false
      for (let cursor = index; cursor < candidate.length; cursor += 1) {
        const char = candidate[cursor]
        if (inString) {
          if (escaped) escaped = false
          else if (char === '\\') escaped = true
          else if (char === '"') inString = false
          continue
        }
        if (char === '"') inString = true
        else if (char === '{') depth += 1
        else if (char === '}') {
          depth -= 1
          if (depth === 0) {
            try {
              const parsed = JSON.parse(candidate.slice(index, cursor + 1))
              if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
            } catch { /* keep scanning */ }
            break
          }
        }
      }
    }
  }
  return undefined
}

/** Extract the first JSON object from arbitrary worker text. */
export function extractJsonObject(text) {
  const parsed = tryParse(typeof text === 'string' ? text : '')
  if (parsed === undefined) throw new Error('no JSON object found in output')
  return parsed
}

function unwrap(payload) {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('worker output must be a JSON object')
  }
  const accepted = payload.accepted
  if (accepted === false) return { rejected: true, data: undefined }
  if (accepted === true) {
    const data = payload.data
    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('data must be an object')
    }
    return { rejected: false, data }
  }
  return { rejected: false, data: undefined }
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function looksLikeReasonData(payload) {
  const keys = Object.keys(payload)
  if (keys.length === 1 && keys[0] === 'complete') {
    const complete = payload.complete
    return isObject(complete) && 'from' in complete && 'description' in complete
  }
  if (keys.length === 1 && keys[0] === 'intents') return Array.isArray(payload.intents)
  if (keys.length === 1 && keys[0] === 'intent') {
    const intent = payload.intent
    return isObject(intent) && 'from' in intent && 'description' in intent
  }
  return false
}

function looksLikeBootstrapExecute(payload) {
  const keys = Object.keys(payload).sort()
  if (keys.length !== 2 || keys[0] !== 'complete' || keys[1] !== 'fact') return false
  return isObject(payload.fact) && isObject(payload.complete)
}

function looksLikeBootstrapConclude(payload) {
  const keys = Object.keys(payload).sort()
  if (keys.length !== 1 && keys.length !== 2) return false
  if (keys.some((key) => key !== 'fact' && key !== 'complete')) return false
  return isObject(payload.fact)
}

function looksLikeExplore(payload) {
  const keys = Object.keys(payload)
  return keys.length === 1 && keys[0] === 'description'
}

function nonEmptyString(value, field) {
  if (typeof value !== 'string' || value.trim().length === 0) throw new Error(`${field} is required`)
  return value.trim()
}

/** @returns {{kind:'complete'|'intents'|'noop'|'rejected', data: unknown}} */
export function validateReasonPayload(payload, openIntentsEmpty, maxIntents) {
  const { rejected, data } = unwrap(payload)
  if (rejected) return { kind: 'rejected' }
  let value = data
  if (value === undefined) {
    if (!looksLikeReasonData(payload)) throw new Error('accepted must be true or false')
    value = payload
  }
  let complete = value.complete
  let intents = value.intents
  if (intents === undefined && isObject(value.intent)) intents = [value.intent]
  if (complete !== undefined) {
    if (intents !== undefined) throw new Error('complete and intents cannot coexist')
    if (!isObject(complete) || !('from' in complete) || !('description' in complete)) {
      throw new Error('invalid complete payload')
    }
    return { kind: 'complete', data: complete }
  }
  if (intents !== undefined) {
    if (!Array.isArray(intents)) throw new Error('intents must be an array')
    intents.forEach((intent, index) => {
      if (!isObject(intent) || !('from' in intent) || !('description' in intent)) {
        throw new Error(`invalid intent at index ${index}`)
      }
    })
    if (intents.length === 0 && openIntentsEmpty) {
      throw new Error('intents must not be empty when open_intents is empty')
    }
    const capped = intents.slice(0, maxIntents)
    if (capped.length === 0) return { kind: 'noop', data: undefined }
    return { kind: 'intents', data: capped }
  }
  if (openIntentsEmpty) throw new Error('intents is required when open_intents is empty')
  return { kind: 'noop', data: undefined }
}

export function validateBootstrapExecutePayload(payload) {
  const { rejected, data } = unwrap(payload)
  if (rejected) return { kind: 'rejected' }
  let value = data
  if (value === undefined) {
    if (!looksLikeBootstrapExecute(payload)) throw new Error('accepted must be true or false')
    value = payload
  }
  if (!isObject(value.fact)) throw new Error('fact is required')
  const factDescription = nonEmptyString(value.fact.description, 'fact.description')
  if (!isObject(value.complete)) throw new Error('complete is required')
  const completeDescription = nonEmptyString(value.complete.description, 'complete.description')
  return { kind: 'complete', data: { factDescription, completeDescription } }
}

export function validateBootstrapConcludePayload(payload) {
  const { rejected, data } = unwrap(payload)
  if (rejected) return { kind: 'rejected' }
  let value = data
  if (value === undefined) {
    if (!looksLikeBootstrapConclude(payload)) throw new Error('accepted must be true or false')
    value = payload
  }
  const extra = Object.keys(value).filter((key) => key !== 'fact' && key !== 'complete')
  if (extra.length > 0) throw new Error('unexpected keys in conclude payload')
  if (!isObject(value.fact)) throw new Error('fact is required')
  return { kind: 'fact', data: nonEmptyString(value.fact.description, 'fact.description') }
}

export function validateExplorePayload(payload) {
  const { rejected, data } = unwrap(payload)
  if (rejected) return { kind: 'rejected' }
  let value = data
  if (value === undefined) {
    if (!looksLikeExplore(payload)) throw new Error('accepted must be true or false')
    value = payload
  }
  return { kind: 'fact', data: nonEmptyString(value.description, 'description') }
}

/** Use the structured result when the provider supplied one, else parse content. */
export function resultPayload(result) {
  if (result !== null && typeof result === 'object' && result.structured !== undefined && result.structured !== null) {
    return result.structured
  }
  const output = result?.output
  if (Array.isArray(output)) {
    const text = output.filter((block) => block?.type === 'text').map((block) => block.text).join('\n')
    if (text.trim().length > 0) return extractJsonObject(text)
  }
  throw new Error('worker produced no structured result')
}
