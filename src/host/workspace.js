import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { randomId } from './util.js'

/** Resolve (and create) the board workspace directory. */
export function ensureWorkspace(config, sessionId, { inheritDir } = {}) {
  if (config.workspace.mode === 'inherit') {
    return resolve(inheritDir ?? process.cwd())
  }
  const directory = resolve(config.workspace.root, sessionId)
  mkdirSync(directory, { recursive: true })
  return directory
}

/**
 * Write a graph snapshot next to the work, then return the instruction block
 * Cairn's prompts expect in the `{graph_yaml}` slot.
 */
export function writeGraphSnapshot(sessionId, phase, yaml) {
  const directory = join(tmpdir(), 'dsh-blackboard', sessionId, `${phase}-${randomId('')}`)
  mkdirSync(directory, { recursive: true })
  const file = join(directory, 'graph.yaml')
  writeFileSync(file, yaml, 'utf8')
  return `The graph YAML snapshot is stored in this file in the current working directory:\n\n${file}\n\nBefore using the graph, read the entire file and treat its contents as the YAML snapshot for this Graph section.`
}

/** Apply the configured completed-board action to the workspace. */
export function finishWorkspace(config, workspaceDir) {
  if (config.board.completedAction !== 'remove-workspace') return
  if (config.workspace.mode === 'inherit') return
  if (typeof workspaceDir !== 'string' || workspaceDir.length === 0) return
  try {
    rmSync(workspaceDir, { recursive: true, force: true })
  } catch {
    // best effort; a busy workspace is not a protocol failure
  }
}
