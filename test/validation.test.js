import test from 'node:test'
import assert from 'node:assert/strict'
import {
  extractJsonObject,
  resultPayload,
  validateBootstrapConcludePayload,
  validateBootstrapExecutePayload,
  validateExplorePayload,
  validateReasonPayload,
} from '../src/host/validation.js'

test('extracts JSON from fenced and noisy output', () => {
  assert.deepEqual(extractJsonObject('```json\n{"accepted": true}\n```'), { accepted: true })
  assert.deepEqual(extractJsonObject('Here you go:\n{"a": {"b": 1}}\nthanks'), { a: { b: 1 } })
})

test('bootstrap execute requires fact and complete descriptions', () => {
  const payload = { accepted: true, data: { fact: { description: ' f ' }, complete: { description: ' c ' } } }
  assert.deepEqual(validateBootstrapExecutePayload(payload), {
    kind: 'complete',
    data: { factDescription: 'f', completeDescription: 'c' },
  })
  assert.throws(() => validateBootstrapExecutePayload({ accepted: true, data: { fact: { description: 'f' } } }))
  assert.deepEqual(validateBootstrapConcludePayload({ accepted: true, data: { fact: { description: 'f' } } }), {
    kind: 'fact',
    data: 'f',
  })
})

test('explore requires exactly a description', () => {
  assert.deepEqual(validateExplorePayload({ accepted: true, data: { description: 'nothing found' } }), {
    kind: 'fact',
    data: 'nothing found',
  })
  assert.throws(() => validateExplorePayload({ description: 'x', extra: 1 }))
  assert.deepEqual(validateExplorePayload({ accepted: false, reason: 'policy_refusal' }), { kind: 'rejected' })
})

test('reason accepts complete, intents and noop, and caps intents', () => {
  assert.equal(validateReasonPayload({ accepted: true, data: { complete: { from: ['f001'], description: 'ok' } } }, false, 2).kind, 'complete')
  const intents = validateReasonPayload({
    accepted: true,
    data: { intents: [{ from: ['f001'], description: 'a' }, { from: ['f001'], description: 'b' }, { from: ['f001'], description: 'c' }] },
  }, false, 2)
  assert.equal(intents.kind, 'intents')
  assert.equal(intents.data.length, 2)
  assert.equal(validateReasonPayload({ accepted: true, data: {} }, false, 2).kind, 'noop')
  assert.throws(() => validateReasonPayload({ accepted: true, data: {} }, true, 2))
  assert.equal(validateReasonPayload({ accepted: true, data: { intent: { from: ['f001'], description: 'single' } } }, false, 2).kind, 'intents')
})

test('prefers structured results and falls back to text blocks', () => {
  assert.deepEqual(resultPayload({ structured: { accepted: true }, output: [] }), { accepted: true })
  assert.deepEqual(resultPayload({ output: [{ type: 'text', text: '{"accepted":true}' }] }), { accepted: true })
})
