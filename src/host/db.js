import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export const SCHEMA_VERSION = 3

const SCHEMA = `
CREATE TABLE IF NOT EXISTS boards (
  session_id          TEXT PRIMARY KEY,
  origin              TEXT NOT NULL,
  goal                TEXT NOT NULL,
  status              TEXT NOT NULL CHECK (status IN ('active','stopped','completed')),
  bootstrap_enabled   INTEGER NOT NULL DEFAULT 1,
  created_at          INTEGER NOT NULL,
  reason_worker       TEXT,
  reason_trigger      TEXT,
  reason_started_at   INTEGER,
  reason_heartbeat_at INTEGER,
  root_session_id     TEXT,
  agent_preset        TEXT,
  workspace_dir       TEXT,
  runtime_state       TEXT NOT NULL DEFAULT 'paused' CHECK (runtime_state IN ('running','paused')),
  last_error          TEXT
);

CREATE TABLE IF NOT EXISTS facts (
  session_id   TEXT NOT NULL REFERENCES boards(session_id) ON DELETE CASCADE,
  id           TEXT NOT NULL,
  description  TEXT NOT NULL,
  created_at   INTEGER NOT NULL,
  seq          INTEGER NOT NULL,
  PRIMARY KEY (session_id, id)
);

CREATE TABLE IF NOT EXISTS intents (
  session_id        TEXT NOT NULL REFERENCES boards(session_id) ON DELETE CASCADE,
  id                TEXT NOT NULL,
  description       TEXT NOT NULL,
  creator           TEXT NOT NULL,
  worker            TEXT,
  last_heartbeat_at INTEGER,
  created_at        INTEGER NOT NULL,
  concluded_at      INTEGER,
  to_fact_id        TEXT,
  seq               INTEGER NOT NULL,
  PRIMARY KEY (session_id, id)
);

CREATE TABLE IF NOT EXISTS intent_sources (
  session_id TEXT NOT NULL,
  intent_id  TEXT NOT NULL,
  fact_id    TEXT NOT NULL,
  position   INTEGER NOT NULL,
  PRIMARY KEY (session_id, intent_id, position),
  FOREIGN KEY (session_id, intent_id) REFERENCES intents(session_id, id) ON DELETE CASCADE,
  FOREIGN KEY (session_id, fact_id)   REFERENCES facts(session_id, id)
);

CREATE TABLE IF NOT EXISTS hints (
  session_id TEXT NOT NULL REFERENCES boards(session_id) ON DELETE CASCADE,
  id         TEXT NOT NULL,
  content    TEXT NOT NULL,
  creator    TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  seq        INTEGER NOT NULL,
  PRIMARY KEY (session_id, id)
);

CREATE TABLE IF NOT EXISTS worker_runs (
  id               TEXT PRIMARY KEY,
  session_id       TEXT NOT NULL REFERENCES boards(session_id) ON DELETE CASCADE,
  task_type        TEXT NOT NULL CHECK (task_type IN ('bootstrap','reason','explore')),
  intent_id        TEXT,
  worker_name      TEXT NOT NULL,
  child_session_id TEXT,
  started_at       INTEGER NOT NULL,
  ended_at         INTEGER,
  status           TEXT NOT NULL,
  phase            TEXT NOT NULL DEFAULT 'execute',
  output_json      TEXT,
  error            TEXT
);

CREATE TABLE IF NOT EXISTS events (
  seq        INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL REFERENCES boards(session_id) ON DELETE CASCADE,
  type       TEXT NOT NULL,
  payload    TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS id_counters (
  scope TEXT NOT NULL,
  kind  TEXT NOT NULL,
  value INTEGER NOT NULL,
  PRIMARY KEY (scope, kind)
);

CREATE TABLE IF NOT EXISTS settings (
  id             INTEGER PRIMARY KEY CHECK (id = 1),
  intent_timeout INTEGER NOT NULL DEFAULT 15,
  reason_timeout INTEGER NOT NULL DEFAULT 15
);

CREATE INDEX IF NOT EXISTS facts_session_seq     ON facts(session_id, seq);
CREATE INDEX IF NOT EXISTS intents_session_seq   ON intents(session_id, seq);
CREATE INDEX IF NOT EXISTS intents_open          ON intents(session_id, to_fact_id, worker);
CREATE INDEX IF NOT EXISTS hints_session_seq     ON hints(session_id, seq);
CREATE INDEX IF NOT EXISTS events_session_seq    ON events(session_id, seq);
CREATE INDEX IF NOT EXISTS worker_runs_session   ON worker_runs(session_id, started_at);
`

/** Open the board database, discarding any incompatible old schema. */
export function openDatabase(file) {
  mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA synchronous = NORMAL')
  db.exec('PRAGMA foreign_keys = ON')
  db.exec('PRAGMA busy_timeout = 5000')
  const version = db.prepare('PRAGMA user_version').get().user_version ?? 0
  if (version > SCHEMA_VERSION) {
    throw new Error(`board database version ${version} is newer than this plugin supports (${SCHEMA_VERSION})`)
  }
  if (version !== SCHEMA_VERSION) resetDatabase(db)
  db.exec(SCHEMA)
  db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`)
  db.exec('INSERT OR IGNORE INTO settings (id, intent_timeout, reason_timeout) VALUES (1, 15, 15)')
  return db
}

/** Old schemas and old board data are discarded; there is no migration. */
function resetDatabase(db) {
  const tables = db.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
  ).all()
  if (tables.length === 0) return
  db.exec('PRAGMA foreign_keys = OFF')
  try {
    for (const table of tables) {
      const name = String(table.name).replaceAll('"', '""')
      db.exec(`DROP TABLE IF EXISTS "${name}"`)
    }
  } finally {
    db.exec('PRAGMA foreign_keys = ON')
  }
}
