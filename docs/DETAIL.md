# Blackboard

A fact/intent blackboard for DeepSeek Harness. It turns a goal-directed search into a shared graph that autonomous worker sessions grow while you watch or steer.

## What it does

- **Start the blackboard** for the current session from an `origin` and a `goal`. The plugin creates a dedicated root session and a per-board workspace; the board is keyed directly by the session id.
- **Workers explore** as DSH subagents. They receive a graph snapshot and a task (bootstrap / reason / explore), do real work with shell and file tools, and return one structured conclusion.
- **The dispatcher is the only writer.** It validates each result, claims/heartbeats intents, writes facts, and decides when the goal is met using the reference scheduling rules.
- **Hints** are out-of-graph guidance you can add at any time; workers see them on the next task.
- **The session's Blackboard tab** shows only this session's board graph (facts, intents, open intents); the chat and board tools remain the control surface for hints, stop, resume, and reopen.

## Concepts

| Concept | Meaning |
|---|---|
| Fact | A confirmed result. Append-only. `origin` and `goal` seed the graph; ordinary facts are `f001`, … |
| Intent | A declared exploration edge from one or more facts. Unconcluded intents can be claimed; concluded intents are immutable. |
| Hint | Guidance outside the graph, read on the next task. |
| Blackboard | One per session, keyed by the session id. `active`, `stopped`, or `completed`. Stopping clears claims immediately; a completed board can be reopened with a correction fact. |

## Use

1. Create a session with the **黑板模式** (Blackboard mode) agent preset. Board tools are gated to that preset.
2. Ask the agent to start the blackboard, or call `blackboard_start` directly.
3. Watch progress in the session's **黑板** tab; add `blackboard_hint` when the search drifts.
4. On completion, this session receives a follow-up message. If the result is wrong, `blackboard_reopen` writes an `external_feedback` fact and resumes exploration.

## Limits

- Board tools are only visible in presets listed in `tools.presets` (default `blackboard`); workers and ordinary coding sessions cannot see them.
- One DSH process is the dispatcher; do not share a data directory between profiles.
- Workers run with the board preset's tools. If that preset lacks shell/file tools, workers cannot act — keep the default `standard` worker preset or configure one with real tools.
- The protocol trusts worker-reported facts; there is no automatic artifact oracle. Prompts require tool-verified results, and `blackboard_status` exposes worker runs for auditing.
- `workspace.mode: isolated` gives the board an empty directory. Choose `inherit` for tasks that must operate on the calling session's repository.
