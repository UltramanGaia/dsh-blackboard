import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { openDatabase, SCHEMA_VERSION } from '../src/host/db.js'

test('old schema version is discarded instead of migrated', () => {
  const directory = mkdtempSync(join(tmpdir(), 'dsh-bb-db-'))
  const file = join(directory, 'board.db')
  try {
    const old = new DatabaseSync(file)
    old.exec('CREATE TABLE projects (id TEXT PRIMARY KEY, owner_session_id TEXT)')
    old.exec('CREATE TABLE facts (project_id TEXT, id TEXT, description TEXT)')
    old.exec("INSERT INTO projects (id, owner_session_id) VALUES ('proj_001', 'session-a')")
    old.exec('PRAGMA user_version = 1')
    old.close()

    const db = openDatabase(file)
    assert.equal(db.prepare('PRAGMA user_version').get().user_version, SCHEMA_VERSION)
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = 'projects'").get().n, 0)
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM boards').get().n, 0)
    db.close()
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
