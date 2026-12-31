import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

/** Resolve the DSH home directory the same way the rest of the harness does. */
export function dshHome() {
  const override = process.env.DSH_HOME
  return resolve(override !== undefined && override.length > 0 ? override : join(homedir(), '.dsh'))
}

/** Deep-merge plain objects; arrays replace. */
function merge(base, override) {
  if (override === undefined || override === null) return base
  if (Array.isArray(base) || Array.isArray(override)) return override
  if (typeof base !== 'object' || typeof override !== 'object') return override
  const out = { ...base }
  for (const [key, value] of Object.entries(override)) {
    out[key] = merge(base[key], value)
  }
  return out
}

/** Default configuration; every field can be overridden from cordis.patch.yml. */
export function defaultConfig() {
  const dataDir = join(dshHome(), 'blackboard')
  return {
    dataDir,
    workspace: {
      // inherit = use the lead session's cwd; isolated = per-board directory
      mode: 'inherit',
      root: join(dataDir, 'workspaces'),
    },
    runtime: {
      interval: 3,
      maxWorkers: 8,
      maxRunningBoards: 3,
      maxBoardWorkers: 4,
      promptGroup: 'default',
      // Optional hard pause of the scheduler (tools still work).
      enabled: true,
    },
    tasks: {
      bootstrap: { timeout: 300, concludeTimeout: 90 },
      reason: { timeout: 300, maxIntents: 2 },
      explore: { timeout: 300, concludeTimeout: 90 },
    },
    settings: {
      intentTimeout: 15,
      reasonTimeout: 15,
    },
    workers: [
      {
        name: 'default',
        type: 'spawn',
        taskTypes: ['bootstrap', 'reason', 'explore'],
        maxRunning: 2,
        priority: 0,
        model: null,
        provider: null,
        reasoningEffort: null,
        agentPreset: null,
      },
    ],
    board: {
      completedAction: 'keep',
      agentPreset: 'standard',
    },
    tools: {
      // Board tools are visible only in these agent presets. The bundle
      // ships a `blackboard` preset for exactly this purpose.
      presets: ['blackboard'],
    },
    ui: {
      enabled: true,
    },
  }
}

/** Narrow and validate a user config without throwing on unknown keys. */
export function resolveConfig(raw) {
  const config = merge(defaultConfig(), raw ?? {})
  const numeric = (value, fallback, min) => {
    const number = Number(value)
    return Number.isFinite(number) && number >= min ? number : fallback
  }
  config.runtime.interval = numeric(config.runtime.interval, 3, 0.5)
  config.runtime.maxWorkers = numeric(config.runtime.maxWorkers, 8, 1)
  config.runtime.maxRunningBoards = numeric(config.runtime.maxRunningBoards, 3, 1)
  config.runtime.maxBoardWorkers = numeric(config.runtime.maxBoardWorkers, 4, 1)
  config.runtime.enabled = config.runtime.enabled !== false
  config.settings.intentTimeout = numeric(config.settings.intentTimeout, 15, 5)
  config.settings.reasonTimeout = numeric(config.settings.reasonTimeout, 15, 5)
  config.tasks.bootstrap.timeout = numeric(config.tasks.bootstrap.timeout, 300, 1)
  config.tasks.bootstrap.concludeTimeout = numeric(config.tasks.bootstrap.concludeTimeout, 90, 1)
  config.tasks.reason.timeout = numeric(config.tasks.reason.timeout, 300, 1)
  config.tasks.reason.maxIntents = numeric(config.tasks.reason.maxIntents, 2, 1)
  config.tasks.explore.timeout = numeric(config.tasks.explore.timeout, 300, 1)
  config.tasks.explore.concludeTimeout = numeric(config.tasks.explore.concludeTimeout, 90, 1)
  config.workspace.mode = config.workspace.mode === 'inherit' ? 'inherit' : 'isolated'
  config.tools.presets = Array.isArray(config.tools.presets) && config.tools.presets.length > 0
    ? config.tools.presets.filter((preset) => typeof preset === 'string' && preset.length > 0)
    : ['blackboard']
  if (!Array.isArray(config.workers) || config.workers.length === 0) config.workers = defaultConfig().workers
  config.workers = config.workers.map((worker, index) => ({
    name: typeof worker.name === 'string' && worker.name.length > 0 ? worker.name : `worker-${index + 1}`,
    type: worker.type === undefined ? 'spawn' : String(worker.type),
    taskTypes: Array.isArray(worker.taskTypes) && worker.taskTypes.length > 0
      ? worker.taskTypes.filter((type) => type === 'bootstrap' || type === 'reason' || type === 'explore')
      : ['bootstrap', 'reason', 'explore'],
    maxRunning: numeric(worker.maxRunning, 2, 1),
    priority: numeric(worker.priority, 0, -1000000),
    model: worker.model ?? null,
    provider: worker.provider ?? null,
    reasoningEffort: worker.reasoningEffort ?? null,
    agentPreset: worker.agentPreset ?? null,
  }))
  return config
}
