# dsh-blackboard

Fact/intent blackboard for DeepSeek Harness. **Each blackboard-mode session has one blackboard**, keyed directly by the session id. It starts from an `origin` and a `goal`; autonomous **worker** sessions explore toward the goal and write confirmed **facts** back to the graph. **Intents** record declared exploration directions; **hints** are human or agent guidance outside the graph.

The engine implements a Fact/Intent/Hint protocol and dispatcher as a single DSH Host plugin: no HTTP server, no Docker, no CLI adapters. Workers are DSH subagents in a dedicated root session owned by the blackboard.

## Install

The bundle is a normal DSH plugin package. Install the directory through **Plugins → Add plugin**, or from an agent session:

```text
plugin_manager action=install_bundle target=/absolute/path/to/dsh-blackboard
```

The bundle adds two things to the profile:

- the `dsh-blackboard` plugin row (Host tools + a session-scoped **黑板** tab);
- an agent preset named **黑板模式** (Blackboard mode).

## Use

1. Start a **new session** and choose the **黑板模式** (Blackboard mode) preset. Board tools and the **黑板** view tab are gated to this preset; ordinary coding sessions do not see them.
2. Ask the agent to start the blackboard, e.g.:

   > Start a blackboard: origin is the empty directory `/tmp/ctf`, goal is to obtain the flag, hint: focus on the web service.

   The agent calls `blackboard_start`; a dedicated root session is created and the dispatcher begins spawning workers.
3. After sending the prompt, a **黑板** (Blackboard) tab appears beside **对话 / Chat** and **轨迹 / Trajectory**. It shows only this session's own board: a top-to-bottom DAG of its facts and open intents rendered with vendored **Cytoscape.js + dagre** (a reason-running beacon when applicable). It refreshes automatically; you do not need the agent to poll. There is no global list or dashboard; the session's tab is the board.
4. The chat remains the control surface: use the board tools (or ask the agent) to hint, stop, resume, or reopen. The graph toolbar's **Worker sessions** button lists recent worker runs; clicking one opens that worker's DSH session. On completion this session receives a follow-up message.

### Board tools

| Tool | Purpose |
|---|---|
| `blackboard_start` | start this session's blackboard and the dispatcher |
| `blackboard_status` | read **this session's own board** only: facts, counts, open intents, runs |
| `blackboard_hint` | append guidance to this session's board (allowed in active/stopped/completed) |
| `blackboard_stop` / `blackboard_resume` | pause this session's board (stop cancels workers and clears claims); resume re-admits it |
| `blackboard_reopen` | reopen this session's completed board after a wrong result, writing an `external_feedback` fact |

Board tools are registered with a preset gate: only sessions whose agent preset is listed in `tools.presets` (default `blackboard`) can see and call them. Every board tool targets **that session's own board**; tools are keyed by session id, not by a separate project id. Board-spawned worker sessions are always rejected by the write guard.

## How it works

- **Blackboard**: `active` / `stopped` / `completed`; one per session, keyed by the session id. It has its own root DSH session and workspace directory. The tab shows this session's board; there is no global list.
- **Fact**: append-only confirmed result. `origin` and `goal` are seeded facts; ordinary facts get `f001`, `f002`, …
- **Intent**: a `from[] → fact` edge. Unconcluded intents are claimable, with 15 s heartbeats; concluded intents are immutable.
- **Hint**: out-of-graph guidance, visible to workers on their next task.
- **Dispatcher**: one in-process loop (3 s tick) replicating the reference order: bootstrap → reason on a new situation → explore. It is the only writer to the graph.
- **Workers**: `spawn` subagents with the board's preset and model route; they return structured JSON, which the dispatcher validates and writes back.
- **Storage**: SQLite (`node:sqlite`, WAL) under `$DSH_HOME/blackboard/board.db`.

## Configuration

Override through the profile patch (`cordis.patch.yml`) on the `dsh-blackboard` row. Defaults:

```yaml
- id: dsh-blackboard
  name: dsh-blackboard
  config:
    dataDir: <DSH_HOME>/blackboard
    workspace:
      mode: inherit           # inherit (lead session cwd) | isolated
      root: <dataDir>/workspaces
    runtime:
      enabled: true
      interval: 3
      maxWorkers: 8
      maxRunningBoards: 3
      maxBoardWorkers: 4
    tasks:
      bootstrap: { timeout: 300, concludeTimeout: 90 }
      reason: { timeout: 300, maxIntents: 2 }
      explore: { timeout: 300, concludeTimeout: 90 }
    settings: { intentTimeout: 15, reasonTimeout: 15 }
    board:
      completedAction: keep   # keep | remove-workspace
      agentPreset: standard   # preset used by the board root and workers
    tools:
      presets: [blackboard]   # sessions allowed to see board tools; "*" = all
    workers:
      - name: default
        type: spawn
        taskTypes: [bootstrap, reason, explore]
        maxRunning: 2
        priority: 0
        model: null           # null = inherit the board root route
        provider: null
        agentPreset: null     # null = use board.agentPreset
```

`workspace.mode: inherit` (the default) makes the board use the calling session's cwd; set `isolated` to give it an empty per-board directory instead.

## Fidelity and limits

- Protocol, scheduling order, constants, prompts and validators follow the reference design. `reopen` writes `external_feedback`; stopped boards clear claims immediately.
- Worker failures are not retried beyond the one-shot conclude fallback; a rejected worker cools down for 5 s.
- One DSH process is the single dispatcher. Do not share one `dataDir` between profiles.
- Board storage is schema-versioned and **not backward compatible**: an older `board.db` is discarded and recreated on startup. Old board data is not migrated.
- Wall-clock task timeouts are enforced; a worker stuck in an approval prompt eventually times out and releases its intent.
- The board trusts worker-reported facts. A worker that fabricates a result without using tools can complete a blackboard incorrectly; the prompts explicitly require tool-verified results, but there is no post-hoc artifact oracle.

## Verification

- `npm test` covers protocol operations, leases, validation, session scoping, and dispatcher flows with a mock runner.
- An end-to-end smoke test was run against a real worker: a bootstrap worker created `proof.txt` with the correct sha256, wrote the fact, and completed the blackboard. The dispatcher's claim/heartbeat/writeback path and the worker preset/model route were verified this way.

## License

AGPL-3.0-only. This package implements the Fact/Intent/Hint protocol, scheduler rules, and prompt templates; see [NOTICE](NOTICE) and [LICENSE](LICENSE).
