import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolveConfig } from '../src/host/config.js'
import { ensureWorkspace } from '../src/host/workspace.js'

test('default workspace mode inherits the lead session cwd', () => {
  const config = resolveConfig({})
  assert.equal(config.workspace.mode, 'inherit')
  assert.equal(ensureWorkspace(config, 'session-a', { inheritDir: '/home/user/repo' }), '/home/user/repo')
})

test('isolated workspace mode uses a per-session directory', () => {
  const root = mkdtempSync(join(tmpdir(), 'dsh-bb-ws-'))
  try {
    const config = resolveConfig({ workspace: { mode: 'isolated', root } })
    assert.equal(ensureWorkspace(config, 'session-a'), join(root, 'session-a'))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
