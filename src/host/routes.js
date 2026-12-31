import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PREFIX = '/dsh-blackboard'
const VENDOR_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'vendor')
const VENDOR_FILES = new Map([
  ['dagre.min.js', 'dagre.min.js'],
  ['cytoscape.min.js', 'cytoscape.min.js'],
  ['cytoscape-dagre.js', 'cytoscape-dagre.js'],
])

function json(res, status, value) {
  const body = JSON.stringify(value)
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(body)
}

/**
 * Browser-facing read route. The DSH web server has already authenticated the
 * peer; the only addressable object is the board bound to the given session.
 */
export function registerRoutes({ ctx, store, config, dispatcher, logger = console }) {
  const handler = async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://x')
      const path = url.pathname
      const method = req.method ?? 'GET'

      if (method === 'GET' && path.startsWith(`${PREFIX}/vendor/`)) {
        const name = path.slice(`${PREFIX}/vendor/`.length)
        const file = VENDOR_FILES.get(name)
        if (file === undefined) return json(res, 404, { error: 'not_found' })
        try {
          const body = readFileSync(join(VENDOR_DIR, file))
          res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-store' })
          res.end(body)
          return
        } catch (error) {
          logger.warn?.(`[dsh-blackboard] vendor asset failed: ${error instanceof Error ? error.message : String(error)}`)
          return json(res, 404, { error: 'not_found' })
        }
      }

      if (method === 'GET' && path === `${PREFIX}/session`) {
        const sessionId = url.searchParams.get('session')
        if (typeof sessionId !== 'string' || sessionId.length === 0) {
          return json(res, 400, { error: 'session is required' })
        }
        const agents = ctx.get?.('agents')
        const agent = agents?.get?.(sessionId)
        let preset = null
        if (agent !== undefined) {
          try { preset = ctx.get?.('agentPresets')?.presetForSession?.(agent.session) ?? null } catch { preset = null }
        }
        const allowed = config.tools.presets.includes('*') || (preset !== null && config.tools.presets.includes(preset))
        if (url.searchParams.get('probe') === '1') return json(res, 200, { isBoard: allowed, preset })
        if (!allowed) return json(res, 200, { isBoard: false, preset, board: null, runs: [], events: [], running: 0 })

        let running = 0
        for (const entry of dispatcher.running.values()) {
          if (entry.sessionId === sessionId) running += 1
        }
        const detail = store.findBoard(sessionId) === undefined ? null : store.detail(sessionId)
        return json(res, 200, {
          isBoard: true,
          preset,
          board: detail,
          runs: detail === null ? [] : store.listRuns(sessionId),
          events: detail === null ? [] : store.eventsAfter(sessionId, 0, 100),
          running,
        })
      }

      return json(res, 404, { error: 'not_found' })
    } catch (error) {
      const status = typeof error?.status === 'number' ? error.status : 400
      logger.warn?.(`[dsh-blackboard] route failed: ${error instanceof Error ? error.message : String(error)}`)
      return json(res, status, { error: error instanceof Error ? error.message : String(error) })
    }
  }

  const webServer = ctx.get?.('webServer')
  if (webServer === undefined) return () => {}
  return webServer.register({ kind: 'prefix', path: PREFIX, handler })
}
