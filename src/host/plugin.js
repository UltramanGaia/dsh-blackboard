import { join } from 'node:path'
import { resolveConfig } from './config.js'
import { openDatabase } from './db.js'
import { Dispatcher } from './dispatcher.js'
import { WorkerRunner } from './runner.js'
import { Store } from './store.js'
import { buildTools } from './tools.js'
import { registerRoutes } from './routes.js'

export const name = 'dsh-blackboard'
export const inject = ['tools']

/**
 * Host half of the blackboard bundle.
 *
 * The plugin owns one SQLite database and one in-process dispatcher. Every
 * board mutation goes through the Store (the protocol service); autonomous
 * workers are DSH subagents spawned by the dispatcher.
 */
export function apply(ctx, rawConfig) {
  const config = resolveConfig(rawConfig)
  const logger = ctx.logger ?? console
  const db = openDatabase(join(config.dataDir, 'board.db'))
  const store = new Store(db)
  store.markRunningAsInterrupted()

  const runner = new WorkerRunner({ ctx, logger })
  const dispatcher = new Dispatcher({ ctx, store, config, runner, logger })

  const allowedPresets = new Set(config.tools.presets)
  const inBoardPreset = (agent) => {
    if (agent === undefined || agent === null) return false
    try {
      const preset = ctx.get?.('agentPresets')?.presetForSession?.(agent.session)
      return typeof preset === 'string' && (allowedPresets.has('*') || allowedPresets.has(preset))
    } catch {
      return false
    }
  }
  for (const tool of buildTools({ store, config, dispatcher, logger, authorize: inBoardPreset })) {
    ctx.effect(
      () => ctx.tools.register(tool, { when: (context) => inBoardPreset(context?.agent) }),
      `dsh-blackboard: tool ${tool.name}`,
    )
  }

  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(
      () => registerRoutes({ ctx: webCtx, store, config, dispatcher, logger }),
      'dsh-blackboard: routes',
    )
  })

  ctx.effect(() => {
    dispatcher.start()
    return () => {
      void dispatcher.stop().finally(() => store.close())
    }
  }, 'dsh-blackboard: dispatcher')
}
