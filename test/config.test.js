import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveConfig } from '../src/host/config.js'

test('defaults keep board tools scoped to the blackboard preset', () => {
  const config = resolveConfig({})
  assert.deepEqual(config.tools.presets, ['blackboard'])
  assert.equal(config.board.agentPreset, 'standard')
  assert.equal(config.workspace.mode, 'inherit')
  assert.equal(config.runtime.interval, 3)
  assert.equal(config.runtime.maxWorkers, 8)
  assert.equal(config.settings.intentTimeout, 15)
  assert.equal(config.tasks.reason.maxIntents, 2)
})

test('overrides merge and invalid numbers fall back', () => {
  const config = resolveConfig({
    runtime: { interval: 1, maxWorkers: 'nope' },
    tools: { presets: ['blackboard', 'custom'] },
    board: { agentPreset: 'custom' },
  })
  assert.equal(config.runtime.interval, 1)
  assert.equal(config.runtime.maxWorkers, 8)
  assert.deepEqual(config.tools.presets, ['blackboard', 'custom'])
  assert.equal(config.board.agentPreset, 'custom')
})
