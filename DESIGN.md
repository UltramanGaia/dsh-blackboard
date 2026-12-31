# dsh-blackboard 设计

> 目标：把参考实现的黑板协议与调度器**尽量原样**搬进 DSH，作为一个原生插件运行。
> 原则：协议、状态机、调度规则、常量、prompt、校验逻辑照搬；只替换参考实现中与 DSH 重复的基础设施（HTTP Server、容器、CLI 适配层）。
> **实现状态（v0.1.0）**：Host 协议层、调度器、子代理 Worker、SQLite 存储、YAML/timeline 导出、lead 工具、会话内黑板视图均已实现；已用一个真实 Worker 完成任务闭环验证。工程形态改为纯 ESM JavaScript（无构建链），测试用 `node:test`。所有 DSH API 结论基于本机 DSH `0.2.3-alpha.2` 与 `0.4.1-alpha.1` 的运行时检查。

---

## 1. 目标与非目标

### 目标

- 一个常驻的 Host 插件，提供 Fact / Intent / Hint 黑板。
- 多个 Worker 按 OODA 循环并发探索，Dispatcher 是唯一的协议写者。
- 黑板生命周期与参考实现对齐：`active` / `stopped` / `completed`，支持 `reopen`。
- 黑板不依赖某个用户会话存活：每个黑板有自己的 root session。
- 数据落 SQLite，可导出参考实现兼容的 YAML / timeline。
- Web GUI 里有一个会话内黑板标签页：只呈现当前会话自己的黑板图。

### 非目标（首版）

- 不实现参考实现的 HTTP Server 或兼容 API；不暴露 `blackboard_export` 工具或导出 route，`exportYaml` 仅用于 worker prompt 的图快照。
- 不做多 Dispatcher / 多进程协作。
- 不做容器镜像、网络隔离、Linux capabilities。
- 不做参考实现的 CLI 驱动（claudecode / codex / pi）；Worker 是 DSH 子代理。
- 不在首版做图编辑、人工改 Fact / Intent（只允许追加 Hint 和 reopen）。

---

## 2. 忠实度：照搬什么，必须偏离什么

### 照搬

| 项 | 照搬内容 |
|---|---|
| 数据模型 | Board / Fact / Intent / Hint 字段与语义 |
| Fact | 只增不改；`origin` / `goal` 特殊 Fact；p 描述是结论而非原始数据 |
| Intent | `from[]` 超边、`to=null` 未结论、`worker` 认领语义、已结论不可改 |
| Hint | 图外输入，任何黑板状态都可追加 |
| 租约 | intent claim / heartbeat / release / timeout；board `reason` lease |
| 状态机 | active / stopped / completed；stopped 立即清 claim；completed 只能 reopen |
| 调度 | 初始态 `bootstrap` 优先；新态势 `reason` 优先；否则 `explore`；黑板 round-robin |
| reason 触发 | Fact 数增加 / Hint 数增加 / open intents 归零；checkpoint 按派发时快照更新 |
| 任务契约 | bootstrap / bootstrap_conclude / reason / explore / explore_conclude 的输出结构与校验 |
| 常量 | interval 3s、max_workers 8、max_running_boards 3、max_board_workers 4、300s / 90s、max_intents 2、lease 15s |
| Prompt | 英文、严格 JSON、explore 失败也要写客观结论、conclude 覆盖探索指令 |
| 完成 | 自动完成，无人工确认；`reopen` 写 `external_feedback` Fact |
| 导出 | YAML 图快照与 timeline 纯文本 |

### 必须偏离（DSH 已经提供了更底层的实现）

| 参考实现 | dsh-blackboard | 原因 |
|---|---|---|
| FastAPI + SQLite Server | 插件内 `BlackboardService` + SQLite | 不需要 HTTP 层；单进程即可 |
| 每黑板 Docker 容器 | 每黑板独立目录 + DSH 子代理 | 不做容器；隔离降级为目录隔离 |
| CLI 进程 + stdout JSON | `ctx.subagents.startActivation({ provider: 'spawn', outputSchema })` | 结构化输出由 DSH 保证 |
| 容器健康检查 | spawn 失败 / `accepted:false` 的 5s 冷却 | 没有进程可探活 |
| 双阶段 = 同一 CLI session 起第二个进程 | 同一子代理会话追加一条 conclude 消息 | 子代理是可续的会话 |
| FastAPI 静态 Web UI | `conversation.view` 会话标签页 | 使用宿主主题与导航；没有全局黑板列表 |
| Dispatcher 独立进程 | 插件内定时器 | 生命周期跟随 DSH 进程 |
| 多 Dispatcher 不支持 | 单进程 + SQLite 文件锁 | 明确不支持多实例共享数据目录 |

### DSH 新增的概念（参考实现没有）

- **board root session**：每个黑板一个专用会话，作为所有 Worker 的父级，负责容量、命名目录和持久化锚点。用户会话只是控制面。
- **worker_runs 表**：`Intent.worker` 仍是 Worker 名（协议兼容），另存 `child_session_id` 供 UI 跳转与审计。
- **lead session id**：黑板主键；完成/失败时直接唤醒这个会话，root session 只存 `root_session_id`。
- **events 表**：给会话内视图做增量推送（SSE 预留），不参与协议正确性。

---

## 3. 总体架构

```
┌────────────────────────────────────────────────────────────┐
│ dsh-blackboard Host Plugin                                 │
│                                                            │
│  Tools (lead only)        Client Panel (Web)               │
│  blackboard_start/…       board list / graph / hints     │
│        │                         │                         │
│        ▼                         ▼                         │
│  BlackboardService  ◄──── HTTP route / SSE ──── UI         │
│  (协议唯一写者)                                             │
│        │  SQLite (WAL)                                     │
│        ▼                                                   │
│  Dispatcher Loop  ── 每 3s tick                             │
│        │  claim / heartbeat / writeback                    │
│        ▼                                                   │
│  WorkerRunner ── ctx.subagents.startActivation('spawn')    │
│        │                                                   │
│        ▼                                                   │
│  board root Session ── Worker 子代理 ×N                   │
└────────────────────────────────────────────────────────────┘
```

职责边界：

- **BlackboardService**：只维护图一致性，不做推理；所有写入必须经过它；返回与参考实现 HTTP 语义一致的结果（403 / 409 / 422）。
- **Dispatcher**：读图、决定任务、选 Worker、claim、起子代理、解析结果、写回、维护 checkpoint。
- **WorkerRunner**：一次任务的生命周期（启动、超时、conclude 收尾、取消、结果解析）。
- **Worker**：只拿快照和任务，不接触协议写接口；结论以结构化 JSON 返回。
- **Client**：只读快照 + 发 Hint / 控制命令，不直接改图。

---

## 4. 数据模型

SQLite（`node:sqlite`，WAL）。时间统一为 Unix 秒。**一块黑板直接以 lead session id 为主键**；没有独立的 project/board 映射实体，也没有额外 board id。版本不匹配的旧数据库会被直接清空重建，不做迁移。

```sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
PRAGMA user_version = 3;

CREATE TABLE boards (
  session_id          TEXT PRIMARY KEY,             -- 当前黑板模式会话的 id
  origin              TEXT NOT NULL,
  goal                TEXT NOT NULL,
  status              TEXT NOT NULL CHECK (status IN ('active','stopped','completed')),
  bootstrap_enabled   INTEGER NOT NULL DEFAULT 1,
  created_at          INTEGER NOT NULL,

  -- board.reason lease（参考实现的黑板级协调状态）
  reason_worker       TEXT,
  reason_trigger      TEXT,
  reason_started_at   INTEGER,
  reason_heartbeat_at INTEGER,

  -- DSH 运行期字段（不属于协议）
  root_session_id     TEXT,                         -- 专用 root session
  agent_preset        TEXT,                         -- board root / worker 的 preset
  workspace_dir       TEXT,
  runtime_state       TEXT NOT NULL DEFAULT 'paused'
                      CHECK (runtime_state IN ('running','paused')),
  last_error          TEXT
);

CREATE TABLE facts (
  session_id   TEXT NOT NULL REFERENCES boards(session_id) ON DELETE CASCADE,
  id           TEXT NOT NULL,                       -- origin | goal | f001
  description  TEXT NOT NULL,
  created_at   INTEGER NOT NULL,
  seq          INTEGER NOT NULL,                    -- 图内顺序
  PRIMARY KEY (session_id, id)
);

CREATE TABLE intents (
  session_id        TEXT NOT NULL REFERENCES boards(session_id) ON DELETE CASCADE,
  id                TEXT NOT NULL,                  -- i001
  description       TEXT NOT NULL,
  creator           TEXT NOT NULL,
  worker            TEXT,
  last_heartbeat_at INTEGER,
  created_at        INTEGER NOT NULL,
  concluded_at      INTEGER,
  to_fact_id        TEXT,                           -- NULL = 未结论
  seq               INTEGER NOT NULL,
  PRIMARY KEY (session_id, id)
);

CREATE TABLE intent_sources (
  session_id TEXT NOT NULL,
  intent_id  TEXT NOT NULL,
  fact_id    TEXT NOT NULL,
  position   INTEGER NOT NULL,
  PRIMARY KEY (session_id, intent_id, position),
  FOREIGN KEY (session_id, intent_id) REFERENCES intents(session_id, id) ON DELETE CASCADE,
  FOREIGN KEY (session_id, fact_id)   REFERENCES facts(session_id, id)
);

CREATE TABLE hints (
  session_id  TEXT NOT NULL REFERENCES boards(session_id) ON DELETE CASCADE,
  id          TEXT NOT NULL,                        -- h001
  content     TEXT NOT NULL,
  creator     TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  seq         INTEGER NOT NULL,
  PRIMARY KEY (session_id, id)
);

CREATE TABLE worker_runs (
  id               TEXT PRIMARY KEY,                -- run_...
  session_id       TEXT NOT NULL REFERENCES boards(session_id) ON DELETE CASCADE,
  task_type        TEXT NOT NULL CHECK (task_type IN ('bootstrap','reason','explore')),
  intent_id        TEXT,
  worker_name      TEXT NOT NULL,
  child_session_id TEXT,
  started_at       INTEGER NOT NULL,
  ended_at         INTEGER,
  status           TEXT NOT NULL,                   -- running|success|failed|timeout|cancelled|rejected
  phase            TEXT NOT NULL DEFAULT 'execute', -- execute|conclude
  output_json      TEXT,
  error            TEXT
);

CREATE TABLE events (
  seq        INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL REFERENCES boards(session_id) ON DELETE CASCADE,
  type       TEXT NOT NULL,
  payload    TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE id_counters (
  scope  TEXT NOT NULL,                             -- lead session id
  kind   TEXT NOT NULL,                             -- fact|intent|hint
  value  INTEGER NOT NULL,
  PRIMARY KEY (scope, kind)
);

CREATE TABLE settings (
  id             INTEGER PRIMARY KEY CHECK (id = 1),
  intent_timeout INTEGER NOT NULL DEFAULT 15,
  reason_timeout INTEGER NOT NULL DEFAULT 15
);
```

索引：

```sql
CREATE INDEX facts_session_seq     ON facts(session_id, seq);
CREATE INDEX intents_session_seq   ON intents(session_id, seq);
CREATE INDEX intents_open          ON intents(session_id, to_fact_id, worker);
CREATE INDEX hints_session_seq     ON hints(session_id, seq);
CREATE INDEX events_session_seq    ON events(session_id, seq);
CREATE INDEX worker_runs_session   ON worker_runs(session_id, started_at);
```

约定：

- `session_id` 就是 lead session 的 id；一个 session 至多一块 board。`blackboard_start` 在已有 board 时幂等返回已有状态。
- `intent.worker` 写 **Worker 配置名**（如 `default`），与参考实现的 `workers[].name` 语义一致；子代理会话 id 只在 `worker_runs` 里。
- `origin` / `goal` 在创建黑板时写入 facts；Fact 只能通过 conclude / complete / reopen 追加。
- 软删除不做；删除 board 对应级联删除 + 取消任务 + 处理工作目录。
- 不兼容旧数据：`user_version` 不等于当前 `SCHEMA_VERSION`（3）时，启动时删除旧表并重建 schema。没有迁移代码，也没有旧 project 兼容层。

## 5. 协议语义

### 5.1 租约

- `intent_timeout` / `reason_timeout` 默认 15s，仅对未结论的 Intent 与 reason lease 生效。
- 每次读取前先做过期清理（与参考实现 Server 一致），不依赖单独的后台清理。
- claim 是原子 UPDATE，条件为：`to_fact_id IS NULL` 且 `worker IS NULL OR worker = ? OR last_heartbeat_at <= now - timeout`。
- `release` 只允许当前 holder；幂等。
- `conclude` 允许未认领时直接写；其他 holder 未过期时 409；写入后 `worker` 永久保留。
- Board 切到 `stopped`：事务内清空所有未结论 Intent 的 `worker`/`last_heartbeat_at`，清空 reason lease。
- `completed` 时清空 reason lease；未结论 Intent 保留（参考实现行为），但不再调度。

### 5.2 完成与 reopen

- `complete(from[], description, worker)`：
  - 黑板必须 active；
  - `from` 非空、不含 `goal`、全部存在；
  - 新增一条已结论 Intent：`from[] -> goal`，`creator = worker = 调用者`；
  - 黑板状态变 `completed`，reason lease 清空。
- `reopen(description, creator)`：
  - 只允许 completed；
  - 找到唯一一条 `to = goal` 的 Intent，记下它的 `from`；
  - 删除该 Intent 及其 sources（与参考实现一致，不保留“曾完成”图内历史）；
  - 新增 Fact（纠错说明）；
  - 新增已结论 Intent：`from` 继承原完成边，`to` 新 Fact，`description = "external_feedback"`，creator/worker 均为调用者；
  - 黑板回到 active；reason lease 清空。
- 完成判定是自动的：`bootstrap` 主阶段可同时返回 fact + complete；`reason` 返回 `data.complete` 时直接写。没有人工确认环节；需要人工兜底就用 reopen。

### 5.3 文本与校验

- 所有文本字段先 trim；空串返回 422 语义的错误。
- `description` 不允许是拒绝/安全说教；这是 prompt 约束，不是服务端校验。
- reason 的 `complete` 与 `intents` 不能同时出现；`intents` 最多截断到 `max_intents`；open intents 为空时必须给 `intents`（参考实现行为）。
- 兼容裸 JSON：同时接受 `{accepted:true,data:{...}}` 和直接的数据对象；reason 兼容单数 `intent`。

### 5.4 导出

- 不暴露 `blackboard_export` 工具，也不提供导出 HTTP route。
- `exportYaml(detail)` 仍用于 worker prompt 的图快照：与参考实现字段对齐（origin/goal/bootstrap_enabled、hints、facts、intents；顶层 key 为 `blackboard`）。不输出 reason、heartbeat；未结论 Intent 的 `worker` 反映当前状态；时间格式化为 `YYYY-MM-DD HH:mm:ss`。
- `exportTimeline` / `exportJson` 仅保留为内部/调试辅助，不面向 agent 或 UI。

---

## 6. 调度器

### 6.1 循环

```text
every runtime.interval (3s):
  cleanupExpiredLeases()
  cancelTasksForInactiveBoards()
  summaries = listBoardsWithCounts()
  refreshRuntimeBoards(summaries)
  initializeReasonCheckpoints(summaries)
  if runningTasks >= maxWorkers: return
  dispatchAvailable(summaries)
  reapFinishedTasks()
```

### 6.2 派发

与参考实现 `loop.py` 对齐：

```text
active = summaries.filter(status == active)
runningBoards = ordered(active.filter(id in runtimeBoardIds))
idleBoards    = ordered(active.filter(id not in runtimeBoardIds))

while dispatched and runningTasks < maxWorkers:
  for p in runningBoards:
    if tryDispatchBoard(p): continue
  if runningBoardCount(active) >= maxRunningBoards: return
  for p in idleBoards:            // 一次只接纳一个
    if tryDispatchBoard(p):
      runningBoardIds.add(p.id)
      break
```

- `ordered()`：按 id 排序，使用轮转游标（参考实现的 round-robin）。
- 黑板内并发已达 `maxBoardWorkers` 则跳过。
- 任务数统计包含 bootstrap / reason / explore。

### 6.3 单黑板决策

```text
if board.status != active: skip
if runtime tasks for board >= maxBoardWorkers: skip

if isInitial(board):                       // facts 只有 origin+goal，且 intents 为空或只有 bootstrap 保留 intent
  if board.reason != null: skip
  if requiresBootstrap(board):
     ensure reserved bootstrap intent (from=["origin"], description="bootstrap", creator="dispatcher.bootstrap")
     if bootstrap running or claimed: skip
     dispatchBootstrap()
  else:
     dispatchReason(trigger="initial")
  return

if board.reason == null:
  trigger = reasonTrigger(board)
  if trigger != null:
     dispatchReason(trigger)              // 即使还有 unclaimed intent 也优先（以参考实现代码为准）
     return

unclaimed = intents where to IS NULL and worker IS NULL
            and id not in locallyRunningExploreIntents
            and not isBootstrapIntent
if unclaimed:
  dispatchExplore(newest unclaimed by created_at)
  return

// 否则不写图，等待
```

### 6.4 reason 触发

- 内存 checkpoint：`{factCount, hintCount, openIntentCount}`，按黑板保存。
- 启动时只为“active 且有 open intents”的黑板建立基线 checkpoint（参考实现 `_initialize_reason_checkpoints`）。
- 首次无 checkpoint → `initial`。
- 之后仅以下变化触发：
  - `factCount > checkpoint.factCount`
  - `hintCount > checkpoint.hintCount`
  - `checkpoint.openIntentCount > 0 && 当前 openIntentCount == 0`
- reason 成功后，用**派发时捕获**的 `{factCount, hintCount, openIntentCount}` 更新 checkpoint；reason 自己创建的 intent 不算新态势。
- explore 失败 / 释放不触发 reason。

### 6.5 Worker 选择

照搬参考实现：

1. 过滤 `taskTypes` 不含当前类型的 Worker；
2. 过滤达到 `maxRunning` 的 Worker；
3. 过滤处于冷却窗口的 Worker（spawn 失败 / `accepted:false` 后 5s，键为 board + taskType + worker）；
4. 按 `priority` 升序；
5. 同优先级选当前 running 数最少；
6. 仍相同则随机。

### 6.6 全局常量

照搬 `dispatch.example.yaml`：

| 项 | 值 |
|---|---|
| tick | 3s |
| maxWorkers | 8 |
| maxRunningBoards | 3 |
| maxBoardWorkers | 4 |
| intent / reason lease | 15s |
| bootstrap | 300s + 90s |
| explore | 300s + 90s |
| reason | 300s |
| reason max intents | 2 |
| 冷却 | 5s |

> 黑板各自有独立 root session，所以每个黑板拥有自己的 8 个子代理预算；`maxWorkers` 是插件自己的全局上限，不是 DSH 的容量限制。

---

## 7. 三类任务

### 7.1 bootstrap

- 触发：初始态 + `bootstrap_enabled` + 有支持 bootstrap 的 Worker（或已存在保留 intent）。
- 输入：origin、goal、hints（JSON 数组），**不读图 YAML**。
- 主阶段输出（必须同时给 fact 和 complete）：

```json
{"accepted": true, "data": {
  "fact": {"description": "关键结果 + 证据文件引用"},
  "complete": {"description": "为什么这些结果满足 goal"}
}}
```

- 写回顺序：先 `conclude` 写入 fact，成功后再 `complete`。
- 主阶段超时 / 解析失败 / 契约不满足 → 进入 `bootstrap_conclude`：
  - 同一子代理追加收尾指令：“停止推进，只总结当前已确认的最关键事实”；
  - 只接受 `{fact}`；
  - 成功则 conclude，保留 intent 结论，黑板不再是初始态。
- 两阶段都失败 → release，保留 intent 仍 open，下轮重试。
- 主阶段 complete 写回失败：fact 保留，后续 reason 可再完成。

### 7.2 reason

- 触发：见 6.4。
- 输入：graph YAML、合法 fact ids、open intents JSON。
- 输出四种：
  - `data.complete` → 立即 complete；
  - `data.intents[]`（≤2）→ 逐条创建，creator = 当前 Worker 名，worker = null；
  - `data` 为空 → 不写图；
  - `accepted:false` / 解析失败 / 超时 → 作废，不写图。
- 无论是否写图，结束都 release reason lease（黑板仍 active 时）。
- 成功后更新 checkpoint（用派发时快照）。

### 7.3 explore

- 触发：存在未认领、未结论、非 bootstrap 的 Intent；选 `created_at` 最新的。
- 流程：先 heartbeat claim，成功后才启动子代理。
- 输出：

```json
{"accepted": true, "data": {"description": "客观探索结论"}}
```

- 即使没有发现，也要写客观结论；不允许空响应或拒绝。
- 成功 → conclude；写回失败 → release，本次作废。
- 超时 / 解析失败 → `explore_conclude` 收尾（同一子代理），成功则 conclude；仍失败则 release。
- 黑板变为 stopped / completed / deleted：立即取消，**不进入 conclude 收尾**。

### 7.4 校验器

直接移植 `contracts.py`：

- bootstrap execute：`fact.description` + `complete.description` 必填。
- bootstrap conclude：只允许 `fact`（`complete` 可忽略）。
- reason：complete / intents 二选一；open intents 为空时必须给 intents；单数 `intent` 兼容。
- explore：数据对象只能有 `description`，且非空。
- 同时接受包裹与裸对象；JSON 解析允许被 Markdown 代码块或解释文字包围。

---

## 8. Worker 执行

### 8.1 启动

```ts
const activation = await ctx.subagents.startActivation({
  provider: 'spawn',
  parent: boardRootAgent,          // 每个黑板自己的 root
  delivery: 'caller',                // 结果由调度器消费，不发给父会话
  label: `${board.id}/${taskType}`,
  cwd: board.workspaceDir,
  agentOptions: worker.agentOptions, // model / reasoningEffort
  agentPreset: worker.agentPreset,
  prompt: [{ type: 'text', text: renderedPrompt }],
  outputSchema: schemaFor(taskType),
  signal: controller.signal,
})
```

- `delivery: 'caller'`：不产生父级 settlement 消息，也不进子代理目录；`result` 由 WorkerRunner await。
- `outputSchema`：spawn provider 支持；拿到的 `structured` 直接走校验器。若 provider 不支持，则回退到文本 JSON 解析。
- 子代理的 `childId` 写入 `worker_runs.child_session_id`；`Intent.worker` 仍写 Worker 配置名。

### 8.2 超时与收尾

- 主阶段计时器 = `tasks.*.timeout`。触发后**不立即 abort**，而是发送 conclude 指令，给 `concludeTimeout`。
- conclude 指令通过 `ctx.subagents.sendMessage(root, childId, [text], { signal })` 投递；prompt 里明确“conclude 指令覆盖当前探索，立即停止并总结”。
- 收尾阶段仍无结果 → abort；取消激活；release。
- 黑板非 active 时直接 abort，不进入收尾。
- 硬上限：`timeout + concludeTimeout + 15s` 后强制 abort。

### 8.3 结果写回

- WorkerRunner 只返回解析后的结果对象。
- 调度器按任务类型调用 Service：`conclude` / `createIntent` / `complete` / `release`。
- 任何写回失败都不立即重试；记录 `worker_runs.error`，按参考实现规则 release / 作废。

### 8.4 Worker 工具与权限

- Worker 使用配置的 agent preset，默认继承黑板 root 的默认组合；需要 bash / read / write / web 等实际执行能力。
- Worker **不注册**黑板写工具。
- `blackboard_*` 工具全局注册，但通过 `ctx.tools.register(tool, { when })` 按 **agent preset** 门控：默认只有 `blackboard` preset 的会话能看到这些工具（`config.tools.presets` 可配）。
- 执行时再校验 `exec.agent.id`：黑板自己派出的 worker 会话（`worker_runs.child_session_id`）一律拒绝写操作；用户自己委派的 subagent 不算 worker。
- 审批策略继承会话策略；插件不自动批准。等待审批超过任务超时按失败/release 处理，worker run 记录中会体现。

---

## 9. 黑板生命周期与恢复

### 9.1 创建

1. `blackboard_start` 校验参数，创建黑板记录（origin/goal Fact、hints、settings）。
2. 分配工作目录 `<workspaceRoot>/<sessionId>/`（isolated 模式）。
3. 通过 `ctx.agents.create` 创建专用 root session：
   - `sessionId = randomUUID()`
   - `meta.cwd = workspaceDir`
   - `meta.agentPreset = board.agentPreset`（默认 `standard`，必须包含 shell/file 工具）
   - `agentOptions = agentDefaultModel.currentSelection()`，否则 root 没有 provider/model，所有子代理会在 turn/end 报 `has no provider/model`
   - 不发送任何 prompt；它只作为父级和容量锚点。
4. 每个 Worker activation 都显式传 `agentPreset = worker.agentPreset ?? board.agentPreset`；不传时 spawn 子代理不会继承 root 的组合，会退化成没有 shell/file 工具的最小集合。
4. 记录 `root_session_id`，`runtime_state = running`；board 主键就是调用 lead 的 session id。
5. tick 时按 `maxRunningBoards` 决定是否真正派发。

### 9.2 停止 / 恢复 / 删除

- `blackboard_stop`：status → stopped；取消所有运行任务；清 claim/reason；root session 保留（idle）。
- `blackboard_resume`：只允许 stopped → active；重新进入调度。
- `blackboard_delete`（可选 M3）：取消任务、删除 DB、按配置处理工作目录与 root session。
- `completed`：取消其他运行任务；按 `completedAction` 保留或归档 root session / 工作目录。

### 9.3 DSH 重启

- 插件加载时：
  1. 打开 DB；版本不匹配时清空旧表，再建 schema；
  2. 把所有 `worker_runs.status = 'running'` 标记为 `interrupted`；
  3. 清理过期租约；
  4. 对 `runtime_state = running` 且 `root_session_id` 非空的黑板，尝试 `ctx.agents.resume({ resumeSessionId })`；
  5. resume 失败 → `runtime_state = paused`，记录错误；等 `blackboard_resume` 重试；
  6. 重启后 checkpoint 按参考实现规则重建（只为有 open intents 的黑板建基线）。
- 插件卸载 / DSH 退出：abort 运行中的子代理，标记 interrupted；DB 落盘。

### 9.4 通知

- 完成、停止、连续失败、resume 失败时，向当前 session（board 主键）发 `agent.followup(UserMessage)`。
- 不逐条 Fact 通知，避免打断 lead。

---

## 10. 工具面

bundle 还会声明一个 `blackboard` agent preset；board 工具只在 `config.tools.presets` 列出的 preset 中可见。所有工具都只操作**当前会话自己的黑板**；黑板由 session id 唯一确定，没有 project/board 参数。

| 工具 | 作用 | 约束 |
|---|---|---|
| `blackboard_start` | 创建当前 session 的黑板并启动调度 | origin/goal 必填；hints 可选；已有黑板时幂等返回状态 |
| `blackboard_status` | 读当前会话自己的黑板：状态 / 计数 / 最近 Fact / open intents / 运行中 Worker | 不接受 board 参数 |
| `blackboard_hint` | 给当前会话的黑板追加 Hint | active / stopped / completed 均可 |
| `blackboard_stop` | 当前会话黑板 active → stopped | 只暂停，不代表完成；完成必须有 fact→goal 完成边 |
| `blackboard_resume` | 当前会话黑板 stopped → active | 重新调度 |
| `blackboard_reopen` | 当前会话黑板 completed → active + 纠错 Fact | 只允许 completed |

设计要点：

- 工具通过 `ctx.tools.register(tool, { when })` 按 agent preset 门控；默认只有 `blackboard` preset 的会话能看到，普通编码会话的工具目录里不会出现 `blackboard_*`。
- 写接口只允许 lead（`exec.agent` 校验），黑板 Worker 拿不到。
- `status` 输出有长度上限；超出部分给 id/路径。
- 工具描述里写清“黑板会自动跑，不需要每轮手动推进”，避免 lead 反复轮询。

---

## 11. 配置

```yaml
dataDir: <DSH_HOME>/blackboard       # board.db + workspaces

workspace:
  mode: inherit                      # inherit (lead cwd) | isolated
  root: <dataDir>/workspaces

runtime:
  interval: 3
  maxWorkers: 8
  maxRunningBoards: 3
  maxBoardWorkers: 4
  promptGroup: default

tasks:
  bootstrap: { timeout: 300, concludeTimeout: 90 }
  reason:    { timeout: 300, maxIntents: 2 }
  explore:   { timeout: 300, concludeTimeout: 90 }

settings:
  intentTimeout: 15
  reasonTimeout: 15

workers:
  - name: default
    type: spawn
    taskTypes: [bootstrap, reason, explore]
    maxRunning: 2
    priority: 0
    model: null                      # null = 黑板 root 的默认路由
    agentPreset: null

board:
  completedAction: keep              # keep | archive-root | remove-workspace
  agentPreset: standard              # board root / worker preset

tools:
  presets: [blackboard]              # 只有这些 preset 的会话能看到 board 工具；"*" = 所有
```

- `workspace.mode=inherit`（默认）时使用 lead 的 cwd，适合直接改仓库；`isolated` 才使用独立空目录。
- 配置项全部进插件 `Config`，用户可在 `cordis.patch.yml` 覆盖。
- `dataDir` 默认放 profile 数据目录，不放 workspace，保证跨会话可见。

---

## 12. 工作目录

- 默认 `inherit`：Worker 在 lead session 的仓库 cwd 中执行；`isolated` 则每黑板一个空目录（参考实现的 per-board 工作区对比项）。
- 目录在整个黑板生命周期内保留；`completedAction` 决定：
  - `keep`：保留现场；
  - `remove-workspace`：删除目录，保留图；
  - `archive-root`：归档 root session，目录保留。
- 并发写同一工作区没有额外锁；同一黑板内 Worker 共享该目录（与参考实现容器内多 Worker 一致）。
- 不做跨黑板目录隔离以外的沙箱；Worker 与 DSH 同权限。

---

## 13. UI

UI 是 **session-scoped** 的，没有全局黑板列表或 dashboard：

- `blackboard` preset 的会话会在 **conversation.view** 中动态注册一个 **黑板 / Blackboard** 标签页，排在「对话」「轨迹」之后。普通会话不注册这个 tab。
- 标签页只显示当前会话自己的那块黑板：**自上而下分层 DAG**（origin → facts → goal）。open intent 收成小胶囊节点（`i00x` + 截断短描述；未认领灰色虚线、进行中琥珀色），bootstrap 的 open intent 用同款胶囊并点线连到 goal；已结论边绿色、未结论虚线，已结论 intent 在其中一条边上显示一次 `i00x · 描述` 短标签；点击节点或边弹出详情卡。图由 **Cytoscape.js + dagre**（MIT，随插件 vendor 本地加载，无 CDN）渲染；dagre 分层布局负责节点排布和边交叉，交互（pan/zoom/点击）由 Cytoscape 提供。带 fit/缩放工具栏、reason 运行信标和图例。
- 点节点或边会弹出一个小详情卡（完整 description、from/to、worker、时间）；不点时不占空间。
- 节点标签用 Cytoscape 的多行文本 + 截断短描述；长描述全文在详情卡里。
- 标签页本身只有图；没有黑板列表、黑板卡片、头部摘要、侧栏详情或全局导航。没有 reason 任务时，图右上角显示黑板状态 pill（进行中 / 已停止 / 已完成），避免把“停止”误认为“完成”。
- 标签页动态注册：一个不可见的 session header action 观察 `/dsh-blackboard/session`，当当前会话的 agent preset 属于 `tools.presets` 时注册 `conversation.view` 的 `blackboard` 项；切换 preset 或切换会话时自动注销。
- `blackboard_status` 只读当前会话自己的黑板；`blackboard_start` 创建一个黑板并绑定当前会话。
- 数据刷新：视图每 2.5s 轮询 `/dsh-blackboard/session?session=...&view=board`；SSE 尚未实现。
- 颜色全部使用宿主 `--dsw-alias-*` token，图形语义色（teal/rose/indigo/amber）在明暗模式下保持对比；没有写死的浅色面板。
- 控制操作（hint/stop/resume/reopen）仍通过 chat 中的 board 工具完成，视图本身只呈现图。
- 工具栏的 **Worker sessions** 按钮打开 worker 运行记录列表；每条记录显示 worker、task、intent、状态和子会话 id，点击用 `uiWorkspace.openSession(childSessionId)` 打开对应的 worker 会话。

---

## 14. 目录结构

```text
dsh-blackboard/
  package.json
  cordis.patch.yml                 # plugin row + blackboard agent preset
  index.js                         # Host 入口：apply(ctx, config)
  client.js                        # Window ModuleLoader 会话视图
  prompts/
    bootstrap.md bootstrap_conclude.md reason.md explore.md explore_conclude.md
  DESIGN.md
  README.md
  docs/DETAIL.md
  icon.svg
  locale/en.json
  locale/zh.json
  src/host/
    config.js
    db.js                          # schema + version reset
    store.js                       # SQLite 读写 + 协议状态机
    validation.js                  # contracts.py 移植
    dispatcher.js                  # 调度循环 + task writeback
    runner.js                      # spawn / timeout / conclude / dispose
    agents.js                      # board root + notification
    prompts.js                     # prompt rendering + snapshot files
    export.js                      # YAML / timeline / JSON
    workspace.js
    tools.js
    routes.js                      # /dsh-blackboard/* panel API
    plugin.js                      # tool registration + preset gate + lifecycle
  test/
    store.test.js validation.test.js dispatcher.test.js
```

- 纯 ESM JavaScript，无构建步骤：Host 入口是根目录 `index.js`，Client 是 `client.js`（Window ModuleLoader 包装，React 由宿主模块表提供）。
- 不引入运行时依赖；SQLite 用 `node:sqlite`；YAML 手写 emitter（固定 schema）。
- 测试用 `node --test`，不需要 vitest/tsdown。

---

## 15. 里程碑

### 已实现（v0.1.0）

- M0：bundle/preset、SQLite、Service、校验器、导出、lead 工具。
- M1：root session、spawn worker、三类任务、双阶段收尾、调度循环、checkpoint、complete/reopen、通知、重启恢复。
- M2（首版）：会话内黑板标签页（当前会话的 DAG）、动态注册、reason 信标、fit/缩放；没有全局黑板列表。
- 已发现并修复：root 必须显式设置默认模型；worker 必须显式设置包含 shell/file 工具的 preset；board 工具必须按 preset 门控。

### 原始里程碑（保留作后续）

#### M0 — 骨架与协议层

- bundle manifest、patch、locale、icon；
- SQLite schema + version reset + Store；
- Service 全协议方法 + 校验器 + YAML/timeline 导出；
- 工具：start / status / hint / stop / resume / reopen；
- 用 fake Worker 手动验证黑板创建、Hint、导出。
- **验证 spike**：root session 创建/可见性/resume；`agents.create` 在无 workspace 时的行为。

### M1 — 调度器与 Worker

- board root session + WorkerRunner（spawn + outputSchema）；
- 三类任务 + 双阶段收尾 + 取消；
- 调度循环、checkpoint、Worker 选择、冷却；
- complete / reopen / stop / resume / 通知；
- 重启恢复；
- 端到端跑一个真实小问题。

### M2 — 会话视图

- 会话内黑板标签页 / DAG / 动态注册 / 控制（后续）；
- SSE + 轮询兜底；
- 主题、locale、详情页、图标。

### M3 — 硬化

- 多 Worker 路由（不同模型/预设）、失败预算、观测日志；
- 删除黑板、归档 root session；
- 安装/升级验证、README、DETAIL 文档；
- 可选：Chat 行、导入参考实现 YAML。

---

## 16. 测试

- **单元**：校验器（所有非法组合）、租约过期与并发 claim、初始态判定、reason 触发与 checkpoint、ID、导出格式、时间线。
- **集成**：用 mock WorkerRunner 按脚本返回结果，推进完整黑板：
  - bootstrap 成功 → complete；
  - bootstrap 超时 → conclude → 继续；
  - reason 提 intent → explore → 新 fact → reason → complete；
  - stop 中途取消、不写图；
  - completed 后 reopen；
  - 进程重启后恢复。
- **端到端**：授权环境下的小型 CTF/靶场任务；验证图增长、worker 会话、导出。
- SQLite 测试用临时目录 + 内存/文件模式；不依赖真实 LLM。

---

## 17. 风险与待验证

| 风险 | 处理 |
|---|---|
| `agents.create` 创建的 root session 出现在会话列表，可能干扰用户 | 标题加前缀；M3 评估归档/隐藏；先接受 |
| `sendMessage` 对正在跑工具的子代理不能立即生效 | conclude 指令入队 + 硬超时；prompt 明确覆盖 |
| 结构化输出受模型/provider 限制 | spawn 支持 outputSchema；仍保留文本解析回退 |
| 审批/提问卡住后台任务 | 不自动批准；超时 release；worker run 记录显示等待状态 |
| 单 SQLite 写连接阻塞事件循环 | 图很小；写操作同步且短；必要时用 worker thread（M3） |
| 每黑板目录让编码任务看不到仓库 | `workspace.mode=inherit` 配置；文档写清 |
| 多 DSH 实例共享 dataDir | 明确不支持；启动时加文件锁检测 |
| 子代理预算（8/黑板）被单个黑板打满 | 与参考实现 `maxBoardWorkers=4` 一致；留余量 |
| Prompt 照搬英文，但用户/黑板内容是中文 | 允许；prompt 不绑定语言，结论语言由 Worker 决定 |
| Worker 的 preset 没有 shell/file 工具，会“纸上谈兵”并伪造 Fact | root/worker 显式使用 `boards.agentPreset`（默认 standard）；prompt 追加“必须用工具验证”；worker run 记录供审计；不做自动批准 |
| board 工具污染普通会话的工具目录 | 用 `when` 按 agent preset 门控，默认只对 `blackboard` preset 可见 |
| 参考实现的容器隔离无法复现 | 明确降级为目录隔离；文档标注安全边界 |

---

## 18. 与参考实现的对照清单（验收用）

- [ ] Fact 只增不改，状态变化通过新 Fact 表达。
- [ ] `origin` / `goal` 特殊 Fact；普通 Fact `f001` 递增。
- [ ] Intent `from[]` 超边、`to=null`、worker 三态语义。
- [ ] Intent 已结论不可改；worker 永久保留。
- [ ] Hint 任何状态可加。
- [ ] stopped 立即清 claim 与 reason lease。
- [ ] completed 只能 reopen；reopen 写 `external_feedback`。
- [ ] bootstrap 保留 intent 的 description/creator/from 固定。
- [ ] bootstrap 主阶段必须 fact + complete；收尾只 fact。
- [ ] reason 输出 complete / intents / 空；最多 2 个。
- [ ] explore 永远产出客观 Fact（包括否定结论）。
- [ ] 超时进入 conclude 收尾；stopped 取消不进收尾。
- [ ] 调度顺序 bootstrap → reason（新态势）→ explore。
- [ ] reason checkpoint 用派发时快照；explore 失败不触发 reason。
- [ ] 黑板 round-robin；新黑板按 maxRunningBoards 接纳。
- [ ] 常量 3/8/3/4/300/90/2/15 可配置且默认一致。
- [ ] YAML / timeline 导出与参考实现字段对齐。
