/* dsh-blackboard client half: a Cairn-style board panel for the Web GUI. */
window.__ModuleLoader__.load({
  id: 'dsh-blackboard',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const EN = {
      'panel.title': 'Blackboard',
      'panel.tagline': 'Goal-directed search · facts, intents, hints',
      'panel.all': 'All',
      'panel.active': 'Active',
      'panel.stopped': 'Stopped',
      'panel.completed': 'Completed',
      'panel.facts': 'Facts',
      'panel.intents': 'Intents',
      'panel.hints': 'Hints',
      'panel.runs': 'Runs',
      'panel.log': 'Log',
      'panel.openIntents': 'open intents',
      'panel.runningWorkers': 'running workers',
      'panel.noFacts': 'No facts yet.',
      'panel.noIntents': 'No intents yet.',
      'panel.noHints': 'No hints yet. Add guidance below.',
      'panel.noRuns': 'No worker runs yet.',
      'panel.noLog': 'No events yet.',
      'panel.addHint': 'Add hint',
      'panel.hintPlaceholder': 'Guidance, constraint, or correction…',
      'panel.send': 'Send',
      'panel.cancel': 'Cancel',
      'panel.create': 'Create',
      'panel.titleField': 'Title',
      'panel.originField': 'Origin',
      'panel.goalField': 'Goal',
      'panel.hintField': 'Initial hint (optional)',
      'panel.reopenPrompt': 'Why is the completed result wrong? The correction becomes a new fact.',
      'panel.reopen': 'Reopen',
      'panel.stop': 'Stop',
      'panel.resume': 'Resume',
      'panel.exportYaml': 'YAML',
      'panel.exportTimeline': 'Timeline',
      'panel.refresh': 'Refresh',
      'panel.loading': 'Loading…',
      'panel.error': 'Board request failed',
      'panel.retry': 'Retry',
      'panel.close': 'Close',
      'panel.workerSessions': 'Worker sessions',
      'panel.openWorkerSession': 'Open worker session',
      'panel.noWorkers': 'No worker runs yet.',
      'panel.noWorkerSession': 'no session',
      'panel.graphUnavailable': 'Graph component failed to load',
      'panel.unclaimed': 'unclaimed',
      'panel.inProgress': 'in progress',
      'panel.concluded': 'concluded',
      'panel.cancelled': 'cancelled',
      'panel.running': 'running',
      'panel.paused': 'paused',
      'panel.worker': 'worker',
      'panel.from': 'from',
      'panel.to': 'to',
      'panel.via': 'via',
      'panel.created': 'created',
      'panel.concludedAt': 'concluded',
      'panel.started': 'started',
      'panel.trigger': 'trigger',
      'panel.heartbeat': 'heartbeat',
      'panel.reasonRunning': 'Reason running',
      'panel.workspace': 'Workspace',
      'panel.origin': 'Origin',
      'panel.goal': 'Goal',
      'panel.search': 'Filter…',
      'panel.allFacts': 'All facts',
      'panel.openOnly': 'Open',
      'panel.doneOnly': 'Concluded',
      'panel.selected': 'Selected',
      'panel.fit': 'Fit',
      'panel.justNow': 'just now',
      'panel.minutesAgo': 'm ago',
      'panel.hoursAgo': 'h ago',
      'panel.daysAgo': 'd ago',
      'panel.openBoard': 'Open board',
      'panel.sessionEmpty': 'This session has no blackboard yet.',
      'panel.noOpenIntents': 'No open intents.',
      'panel.backToChat': 'Back to chat',
    }
    const ZH = {
      'panel.title': '黑板',
      'panel.tagline': '目标导向探索 · 事实、意图、提示',
      'panel.all': '全部',
      'panel.active': '进行中',
      'panel.stopped': '已停止',
      'panel.completed': '已完成',
      'panel.facts': '事实',
      'panel.intents': '意图',
      'panel.hints': '提示',
      'panel.runs': '运行',
      'panel.log': '日志',
      'panel.openIntents': '待结论意图',
      'panel.runningWorkers': '运行中 worker',
      'panel.noFacts': '还没有事实。',
      'panel.noIntents': '还没有意图。',
      'panel.noHints': '还没有提示，可以在下方添加。',
      'panel.noRuns': '还没有 worker 运行记录。',
      'panel.noLog': '还没有事件。',
      'panel.addHint': '添加提示',
      'panel.hintPlaceholder': '策略、约束或纠错信息…',
      'panel.send': '发送',
      'panel.cancel': '取消',
      'panel.create': '创建',
      'panel.titleField': '标题',
      'panel.originField': '起点',
      'panel.goalField': '目标',
      'panel.hintField': '初始提示（可选）',
      'panel.reopenPrompt': '为什么当前完成结果是错的？纠错说明会成为一条新事实。',
      'panel.reopen': '重新打开',
      'panel.stop': '停止',
      'panel.resume': '恢复',
      'panel.exportYaml': 'YAML',
      'panel.exportTimeline': '时间线',
      'panel.refresh': '刷新',
      'panel.loading': '加载中…',
      'panel.error': '黑板请求失败',
      'panel.retry': '重试',
      'panel.close': '关闭',
      'panel.workerSessions': 'Worker 会话',
      'panel.openWorkerSession': '打开 Worker 会话',
      'panel.noWorkers': '还没有 worker 运行记录。',
      'panel.noWorkerSession': '无会话',
      'panel.graphUnavailable': '图组件加载失败',
      'panel.unclaimed': '待认领',
      'panel.inProgress': '进行中',
      'panel.concluded': '已结论',
      'panel.cancelled': '已取消',
      'panel.running': '运行中',
      'panel.paused': '已暂停',
      'panel.worker': 'worker',
      'panel.from': '来自',
      'panel.to': '指向',
      'panel.via': '经由',
      'panel.created': '创建',
      'panel.concludedAt': '结论',
      'panel.started': '开始',
      'panel.trigger': '触发',
      'panel.heartbeat': '心跳',
      'panel.reasonRunning': 'Reason 运行中',
      'panel.workspace': '工作目录',
      'panel.origin': '起点',
      'panel.goal': '目标',
      'panel.search': '过滤…',
      'panel.allFacts': '全部事实',
      'panel.openOnly': '待结论',
      'panel.doneOnly': '已结论',
      'panel.selected': '已选中',
      'panel.fit': '适配',
      'panel.justNow': '刚刚',
      'panel.minutesAgo': ' 分钟前',
      'panel.hoursAgo': ' 小时前',
      'panel.daysAgo': ' 天前',
      'panel.openBoard': '打开黑板',
      'panel.sessionEmpty': '这个会话还没有黑板。',
      'panel.noOpenIntents': '没有待结论意图。',
      'panel.backToChat': '返回对话',
    }

    const CSS = `
.bb-root{--bb-bg:var(--dsw-alias-bg-base);--bb-surface:var(--dsw-alias-bg-layer-1);--bb-surface-2:var(--dsw-alias-bg-layer-2);--bb-border:var(--dsw-alias-border-l1);--bb-border-strong:var(--dsw-alias-border-l2);--bb-text:var(--dsw-alias-label-primary);--bb-muted:var(--dsw-alias-label-secondary);--bb-brand:var(--dsw-alias-brand-primary);--bb-ok:var(--dsw-alias-state-success-primary);--bb-warn:var(--dsw-alias-state-warn-primary);--bb-err:var(--dsw-alias-state-error-primary);--bb-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;--bb-origin:#14b8a6;--bb-goal:#f43f5e;--bb-fact:#6366f1;--bb-open:#f59e0b;--bb-idle:#94a3b8;display:flex;flex-direction:column;height:100%;min-height:0;background:var(--bb-bg);color:var(--bb-text);font:inherit;font-size:13px;overflow:hidden}
.bb-root *{box-sizing:border-box}
.bb-topbar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;row-gap:6px;padding:10px 16px;border-bottom:1px solid var(--bb-border);background:color-mix(in srgb,var(--bb-bg) 90%,transparent);backdrop-filter:blur(10px);flex-shrink:0;min-height:54px}
.bb-brand{display:flex;align-items:center;gap:10px;min-width:0}
.bb-brand-icon{width:34px;height:34px;border-radius:11px;border:1px solid var(--bb-border);background:linear-gradient(145deg,color-mix(in srgb,var(--bb-brand) 16%,var(--bb-surface-2)),var(--bb-surface-2));display:flex;align-items:center;justify-content:center;color:var(--bb-brand);flex-shrink:0}
.bb-brand-title{font-size:15px;font-weight:650;line-height:1.2;letter-spacing:-.01em}
.bb-brand-sub{font-size:10.5px;color:var(--bb-muted);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bb-spacer{flex:1;min-width:0}
.bb-kpis{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.bb-kpi{display:inline-flex;align-items:center;gap:6px;font-size:11px;color:var(--bb-muted);white-space:nowrap}
.bb-kpi b{color:var(--bb-text);font-weight:650;font-variant-numeric:tabular-nums}
.bb-kpi-dot{width:6px;height:6px;border-radius:50%;background:currentColor}
.bb-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.bb-btn{height:28px;padding:0 10px;border-radius:8px;border:1px solid var(--bb-border);background:var(--bb-surface-2);color:var(--bb-text);font:inherit;font-size:11.5px;font-weight:550;display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;white-space:nowrap;transition:background .15s,border-color .15s,color .15s,transform .15s}
.bb-btn:hover{background:color-mix(in srgb,var(--bb-surface-2) 70%,var(--bb-brand) 8%);border-color:var(--bb-border-strong)}
.bb-btn:active{transform:translateY(1px)}
.bb-btn:disabled{opacity:.4;cursor:not-allowed;transform:none}
.bb-btn.primary{background:var(--bb-brand);border-color:var(--bb-brand);color:var(--bb-bg)}
.bb-btn.primary:hover{filter:brightness(1.06)}
.bb-btn.ghost{background:transparent}
.bb-btn.danger{color:var(--bb-err);border-color:color-mix(in srgb,var(--bb-err) 26%,var(--bb-border));background:color-mix(in srgb,var(--bb-err) 6%,var(--bb-surface-2))}
.bb-btn.sm{height:24px;padding:0 8px;font-size:10.5px;border-radius:7px}
.bb-iconbtn{width:28px;padding:0}
.bb-iconbtn.sm{width:24px}
.bb-dash-scroll{flex:1;min-height:0;overflow:auto;padding:22px 24px 36px}
.bb-dash-head{display:flex;align-items:baseline;gap:8px;margin:0 0 14px}
.bb-dash-title{font-size:19px;font-weight:650;letter-spacing:-.02em;margin:0}
.bb-dash-count{font-size:11px;color:var(--bb-muted)}
.bb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
.bb-card{position:relative;overflow:hidden;background:var(--bb-surface-2);border:1px solid var(--bb-border);border-radius:16px;padding:16px;cursor:pointer;transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease;display:flex;flex-direction:column;gap:10px}
.bb-card::before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at 100% 0%,color-mix(in srgb,var(--bb-brand) 12%,transparent),transparent 46%);opacity:0;transition:opacity .2s}
.bb-card:hover{transform:translateY(-2px);border-color:var(--bb-border-strong);box-shadow:0 16px 38px color-mix(in srgb,var(--bb-text) 8%,transparent)}
.bb-card:hover::before{opacity:1}
.bb-card>*{position:relative}
.bb-card-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
.bb-card-id{font-family:var(--bb-mono);font-size:10.5px;color:var(--bb-muted);letter-spacing:.02em}
.bb-card-title{font-size:15px;font-weight:650;line-height:1.35;margin:0;letter-spacing:-.01em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.bb-card-goal{font-size:11.5px;line-height:1.55;color:var(--bb-muted);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:34px}
.bb-card-stats{display:flex;gap:12px;flex-wrap:wrap;font-size:10.5px;color:var(--bb-muted);border-top:1px solid var(--bb-border);padding-top:10px}
.bb-card-stats span{display:inline-flex;align-items:center;gap:4px}
.bb-card-stats b{color:var(--bb-text);font-weight:650;font-variant-numeric:tabular-nums}
.bb-card-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:10px;color:var(--bb-muted)}
.bb-status{display:inline-flex;align-items:center;gap:5px;height:20px;padding:0 8px;border-radius:999px;font-size:9px;font-weight:750;letter-spacing:.08em;text-transform:uppercase;border:1px solid transparent;white-space:nowrap}
.bb-status::before{content:"";width:5px;height:5px;border-radius:50%;background:currentColor;flex-shrink:0}
.bb-status.active{color:var(--bb-ok);background:color-mix(in srgb,var(--bb-ok) 11%,transparent);border-color:color-mix(in srgb,var(--bb-ok) 26%,transparent)}
.bb-status.stopped{color:var(--bb-warn);background:color-mix(in srgb,var(--bb-warn) 11%,transparent);border-color:color-mix(in srgb,var(--bb-warn) 26%,transparent)}
.bb-status.completed{color:var(--bb-muted);background:color-mix(in srgb,var(--bb-muted) 10%,transparent);border-color:color-mix(in srgb,var(--bb-muted) 24%,transparent)}
.bb-pill{display:inline-flex;align-items:center;gap:4px;height:19px;padding:0 7px;border-radius:999px;font-size:9.5px;font-weight:650;border:1px solid transparent;white-space:nowrap}
.bb-pill.unclaimed{color:var(--bb-idle);background:color-mix(in srgb,var(--bb-idle) 10%,transparent);border-color:color-mix(in srgb,var(--bb-idle) 24%,transparent)}
.bb-pill.working{color:var(--bb-warn);background:color-mix(in srgb,var(--bb-warn) 12%,transparent);border-color:color-mix(in srgb,var(--bb-warn) 28%,transparent)}
.bb-pill.concluded{color:var(--bb-ok);background:color-mix(in srgb,var(--bb-ok) 11%,transparent);border-color:color-mix(in srgb,var(--bb-ok) 26%,transparent)}
.bb-pill.failed{color:var(--bb-err);background:color-mix(in srgb,var(--bb-err) 10%,transparent);border-color:color-mix(in srgb,var(--bb-err) 26%,transparent)}
.bb-detail{display:flex;flex-direction:column;flex:1;min-height:0}
.bb-titlebar{display:flex;align-items:center;gap:8px;min-width:0}
.bb-title-id{font-family:var(--bb-mono);font-size:10.5px;color:var(--bb-muted);flex-shrink:0}
.bb-title{font-size:15px;font-weight:650;letter-spacing:-.01em;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:38vw}
.bb-work{display:flex;flex:1;min-height:0}
.bb-graph-pane{position:relative;flex:1;min-width:0;overflow:hidden;background-color:var(--bb-bg);background-image:radial-gradient(color-mix(in srgb,var(--bb-muted) 16%,transparent) 1px,transparent 1px);background-size:22px 22px}
.bb-graph-pane.reasoning::after{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at 72% 16%,color-mix(in srgb,var(--bb-brand) 12%,transparent),transparent 46%);animation:bb-glow 3.4s ease-in-out infinite}
.bb-graph-scroll{position:absolute;inset:0;overflow:hidden;padding:0;background:transparent}
.bb-graph-loading{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--bb-muted);pointer-events:none;z-index:2}
.bb-graph-svg{display:block;margin:0 auto;user-select:none}
.bb-node{cursor:pointer}
.bb-node:hover{filter:brightness(1.07)}
.bb-edge{fill:none}
.bb-toolbar{position:absolute;top:12px;left:12px;z-index:3;display:flex;gap:6px;align-items:center}
.bb-toolbar .bb-btn{background:color-mix(in srgb,var(--bb-surface-2) 88%,transparent);backdrop-filter:blur(8px);box-shadow:0 4px 14px color-mix(in srgb,var(--bb-text) 6%,transparent)}
.bb-reason{position:absolute;top:12px;right:12px;z-index:3;display:flex;align-items:flex-start;gap:10px;max-width:300px;padding:11px 13px;border-radius:14px;border:1px solid color-mix(in srgb,var(--bb-brand) 30%,var(--bb-border));background:color-mix(in srgb,var(--bb-surface-2) 92%,transparent);backdrop-filter:blur(10px);box-shadow:0 12px 30px color-mix(in srgb,var(--bb-brand) 12%,transparent)}
.bb-reason-dot{width:9px;height:9px;border-radius:50%;background:var(--bb-brand);margin-top:5px;flex-shrink:0;box-shadow:0 0 0 4px color-mix(in srgb,var(--bb-brand) 16%,transparent);animation:bb-pulse 1.8s ease-in-out infinite}
.bb-reason-label{font-size:9.5px;font-weight:750;letter-spacing:.12em;text-transform:uppercase;color:var(--bb-brand)}
.bb-reason-worker{font-size:12px;font-weight:650;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bb-reason-meta{font-size:10px;color:var(--bb-muted);margin-top:4px;display:flex;gap:8px;flex-wrap:wrap}
.bb-rail{width:clamp(330px,34vw,430px);flex-shrink:0;display:flex;flex-direction:column;min-height:0;border-left:1px solid var(--bb-border);background:var(--bb-surface)}
.bb-tabs{display:flex;align-items:stretch;border-bottom:1px solid var(--bb-border);flex-shrink:0;padding:0 4px}
.bb-tab{appearance:none;background:none;border:0;border-bottom:2px solid transparent;color:var(--bb-muted);font:inherit;font-size:10px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;padding:11px 4px 9px;cursor:pointer;flex:1;display:flex;align-items:center;justify-content:center;gap:5px;transition:color .15s,border-color .15s}
.bb-tab:hover{color:var(--bb-text)}
.bb-tab.active{color:var(--bb-brand);border-bottom-color:var(--bb-brand)}
.bb-tab-count{font-size:9px;opacity:.75;background:var(--bb-surface-2);border-radius:999px;padding:1px 5px;font-variant-numeric:tabular-nums}
.bb-rail-body{flex:1;min-height:0;overflow:auto;padding:12px}
.bb-search{width:100%;height:30px;padding:0 10px;border-radius:8px;border:1px solid var(--bb-border);background:var(--bb-bg);color:var(--bb-text);font:inherit;font-size:11.5px;outline:none;margin-bottom:10px}
.bb-search:focus{border-color:var(--bb-brand);box-shadow:0 0 0 2px color-mix(in srgb,var(--bb-brand) 16%,transparent)}
.bb-search::placeholder{color:var(--bb-muted)}
.bb-item{padding:11px 12px;border-radius:12px;border:1px solid var(--bb-border);background:var(--bb-surface-2);margin-bottom:8px;cursor:pointer;transition:border-color .15s,box-shadow .15s,transform .15s}
.bb-item:hover{border-color:var(--bb-border-strong)}
.bb-item.selected{border-color:var(--bb-brand);box-shadow:0 0 0 1px var(--bb-brand)}
.bb-item-head{display:flex;align-items:center;gap:7px;margin-bottom:5px;flex-wrap:wrap}
.bb-id{font-family:var(--bb-mono);font-size:9.5px;font-weight:750;padding:2px 6px;border-radius:6px;background:color-mix(in srgb,var(--bb-fact) 12%,transparent);color:var(--bb-fact);flex-shrink:0}
.bb-id.origin{background:color-mix(in srgb,var(--bb-origin) 14%,transparent);color:var(--bb-origin)}
.bb-id.goal{background:color-mix(in srgb,var(--bb-goal) 14%,transparent);color:var(--bb-goal)}
.bb-item-kind{font-size:9px;text-transform:uppercase;letter-spacing:.08em;color:var(--bb-muted)}
.bb-item-time{font-size:9.5px;color:var(--bb-muted);margin-left:auto;white-space:nowrap}
.bb-desc{font-size:12px;line-height:1.55;white-space:pre-wrap;word-break:break-word;color:var(--bb-text)}
.bb-meta{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;font-size:9.5px;color:var(--bb-muted)}
.bb-meta code{font-family:var(--bb-mono);font-size:9.5px}
.bb-flow{display:flex;align-items:center;gap:4px;flex-wrap:wrap;font-family:var(--bb-mono);font-size:9.5px;color:var(--bb-muted);margin:4px 0 2px}
.bb-flow b{font-weight:600;color:var(--bb-text)}
.bb-empty{text-align:center;padding:34px 16px;color:var(--bb-muted);font-size:11.5px}
.bb-empty-icon{opacity:.45;margin-bottom:8px;display:flex;justify-content:center}
.bb-composer{border-top:1px solid var(--bb-border);padding:10px 12px;display:flex;gap:8px;align-items:flex-end;background:var(--bb-surface);flex-shrink:0}
.bb-textarea{flex:1;min-height:36px;max-height:110px;resize:none;padding:8px 10px;border-radius:9px;border:1px solid var(--bb-border);background:var(--bb-bg);color:var(--bb-text);font:inherit;font-size:12px;line-height:1.4;outline:none}
.bb-textarea:focus{border-color:var(--bb-brand);box-shadow:0 0 0 2px color-mix(in srgb,var(--bb-brand) 16%,transparent)}
.bb-textarea::placeholder{color:var(--bb-muted)}
.bb-error{display:flex;align-items:center;gap:8px;padding:8px 14px;background:color-mix(in srgb,var(--bb-err) 10%,var(--bb-bg));border-bottom:1px solid color-mix(in srgb,var(--bb-err) 26%,var(--bb-border));color:var(--bb-err);font-size:11.5px;flex-shrink:0}
.bb-modal-back{position:absolute;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:24px;background:color-mix(in srgb,#020617 48%,transparent);backdrop-filter:blur(4px)}
.bb-modal{width:min(560px,100%);max-height:90%;overflow:auto;border-radius:16px;border:1px solid var(--bb-border-strong);background:var(--bb-surface-2);box-shadow:0 28px 70px color-mix(in srgb,#020617 42%,transparent);padding:18px}
.bb-modal h3{margin:0 0 14px;font-size:15px;font-weight:650;letter-spacing:-.01em}
.bb-field{display:flex;flex-direction:column;gap:5px;margin-bottom:10px}
.bb-field label{font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--bb-muted)}
.bb-field input,.bb-field textarea{width:100%;padding:8px 10px;border-radius:9px;border:1px solid var(--bb-border);background:var(--bb-bg);color:var(--bb-text);font:inherit;font-size:12px;outline:none}
.bb-field input:focus,.bb-field textarea:focus{border-color:var(--bb-brand);box-shadow:0 0 0 2px color-mix(in srgb,var(--bb-brand) 16%,transparent)}
.bb-field textarea{resize:vertical;min-height:74px;line-height:1.45}
.bb-modal-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}
.bb-muted{color:var(--bb-muted)}
.bb-mono{font-family:var(--bb-mono)}
.bb-scroll::-webkit-scrollbar,.bb-dash-scroll::-webkit-scrollbar,.bb-rail-body::-webkit-scrollbar,.bb-graph-scroll::-webkit-scrollbar{width:8px;height:8px}
.bb-scroll::-webkit-scrollbar-thumb,.bb-dash-scroll::-webkit-scrollbar-thumb,.bb-rail-body::-webkit-scrollbar-thumb,.bb-graph-scroll::-webkit-scrollbar-thumb{background:color-mix(in srgb,var(--bb-muted) 34%,transparent);border-radius:8px}
.bb-scroll::-webkit-scrollbar-track,.bb-dash-scroll::-webkit-scrollbar-track,.bb-rail-body::-webkit-scrollbar-track,.bb-graph-scroll::-webkit-scrollbar-track{background:transparent}
.bb-view{display:flex;flex-direction:column;height:100%;min-height:0;position:relative}
.bb-workers{position:absolute;top:48px;left:12px;z-index:4;width:min(360px,calc(100% - 24px));max-height:55%;overflow:auto;border-radius:14px;border:1px solid var(--bb-border-strong);background:color-mix(in srgb,var(--bb-surface-2) 94%,transparent);backdrop-filter:blur(10px);box-shadow:0 18px 45px color-mix(in srgb,#000 24%,transparent);padding:8px}
.bb-workers-head{display:flex;align-items:center;gap:8px;padding:2px 2px 4px;font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--bb-muted)}
.bb-worker{display:flex;flex-direction:column;gap:3px;width:100%;text-align:left;border:1px solid var(--bb-border);background:var(--bb-surface-2);border-radius:10px;padding:8px 10px;margin-top:6px;color:var(--bb-text);cursor:pointer;font:inherit;font-size:11px}
.bb-worker:hover{border-color:var(--bb-brand)}
.bb-worker:disabled{opacity:.5;cursor:default}
.bb-worker .bb-pill{align-self:flex-start}
.bb-modal-backdrop{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.48);backdrop-filter:blur(4px)}
.bb-modal{width:min(860px,100%);max-height:min(84vh,820px);overflow:auto;padding:24px 28px;border-radius:18px;border:1px solid var(--bb-border-strong);background:var(--bb-surface-2);color:var(--bb-text);box-shadow:0 24px 70px rgba(0,0,0,.48)}
.bb-modal-head{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.bb-modal .bb-btn{margin-left:auto}
.bb-modal .bb-desc{font-size:14px;line-height:1.7}
.bb-modal .bb-meta{margin-top:16px;gap:12px;font-size:10.5px}
.bb-link{appearance:none;border:0;background:transparent;padding:0;color:var(--bb-brand);font:inherit;cursor:pointer;text-decoration:underline;text-decoration-style:dotted;text-underline-offset:2px}
.bb-link:hover{color:var(--bb-text)}
.bb-view-head{display:flex;align-items:center;gap:10px;padding:9px 14px;border-bottom:1px solid var(--bb-border);background:var(--bb-surface);flex-shrink:0;min-height:42px}
.bb-view-head .bb-title{max-width:none;font-size:14px}
.bb-view-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:var(--bb-muted);font-size:12px}
.bb-mini{height:auto;min-height:0;overflow:visible;background:transparent;padding:10px 12px;gap:9px}
.bb-mini-head{display:flex;align-items:center;gap:8px;min-width:0}
.bb-mini-head .bb-brand-icon{width:28px;height:28px;border-radius:9px}
.bb-mini-title{font-size:12px;font-weight:650;line-height:1.3;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bb-mini-sub{font-size:9.5px;color:var(--bb-muted);font-family:var(--bb-mono);margin-top:1px}
.bb-mini-kpis{display:flex;gap:10px;flex-wrap:wrap;font-size:10px;color:var(--bb-muted)}
.bb-mini-kpis b{color:var(--bb-text);font-weight:650}
.bb-mini-list{display:flex;flex-direction:column;gap:5px}
.bb-mini-intent{display:flex;gap:6px;align-items:flex-start;font-size:10.5px;line-height:1.45;color:var(--bb-text)}
.bb-mini-dot{width:6px;height:6px;border-radius:50%;margin-top:4px;flex-shrink:0;background:var(--bb-open)}
.bb-mini-dot.unclaimed{background:var(--bb-idle)}
.bb-mini-intent b{font-family:var(--bb-mono);font-size:9.5px;font-weight:700;color:var(--bb-muted);flex-shrink:0}
.bb-mini-hint{display:flex;gap:6px;align-items:center}
.bb-mini-hint .bb-search{margin:0;height:28px;font-size:11px}
.bb-mini-empty{font-size:11px;color:var(--bb-muted);line-height:1.5;padding:4px 0}
.bb-mini-actions{display:flex;gap:6px;align-items:center}
.bb-mini-error{font-size:10.5px;color:var(--bb-err)}
@keyframes bb-pulse{0%,100%{opacity:.55;transform:scale(1)}50%{opacity:1;transform:scale(1.18)}}
@keyframes bb-glow{0%,100%{opacity:.35}50%{opacity:.75}}
@media (max-width:980px){.bb-work{flex-direction:column}.bb-rail{width:100%;max-height:48%;border-left:0;border-top:1px solid var(--bb-border)}.bb-title{max-width:52vw}}
@media (max-width:720px){.bb-topbar{flex-wrap:wrap}.bb-kpis{display:none}.bb-actions{width:100%;justify-content:flex-start}.bb-grid{grid-template-columns:1fr}}
`

    const ICONS = {
      back: ['M15 19l-7-7 7-7'],
      plus: ['M12 5v14', 'M5 12h14'],
      refresh: ['M20 11a8 8 0 1 0-2.34 5.66', 'M20 4v7h-7'],
      stop: ['M6 6h12v12H6z'],
      play: ['m8 5 11 7-11 7V5Z'],
      reopen: ['M3 12a9 9 0 1 0 3-6.708', 'M3 3v6h6'],
      download: ['M12 3v12', 'm7 10 5 5 5-5', 'M5 21h14'],
      hint: ['M9 18h6', 'M10 22h4', 'M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2Z'],
      fit: ['M8 3H5a2 2 0 0 0-2 2v3', 'M16 3h3a2 2 0 0 1 2 2v3', 'M8 21H5a2 2 0 0 1-2-2v-3', 'M16 21h3a2 2 0 0 0 2-2v-3'],
      zoomIn: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'M21 21l-4.3-4.3', 'M11 8v6', 'M8 11h6'],
      zoomOut: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'M21 21l-4.3-4.3', 'M8 11h6'],
      close: ['M6 6l12 12', 'M18 6 6 18'],
      chevron: ['m9 18 6-6-6-6'],
      workers: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'],
    }

    function Icon({ name, size = 14, strokeWidth = 1.8 }) {
      const paths = ICONS[name] ?? []
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      }, paths.map((d, index) => h('path', { key: index, d })))
    }

    function relTime(seconds, t) {
      if (seconds === null || seconds === undefined) return ''
      const delta = Math.max(0, Math.floor(Date.now() / 1000) - Number(seconds))
      if (delta < 45) return t('panel.justNow')
      if (delta < 3600) return `${Math.floor(delta / 60)}${t('panel.minutesAgo')}`
      if (delta < 86400) return `${Math.floor(delta / 3600)}${t('panel.hoursAgo')}`
      return `${Math.floor(delta / 86400)}${t('panel.daysAgo')}`
    }

    function short(text, limit) {
      const value = String(text ?? '')
      return value.length <= limit ? value : value.slice(0, limit - 1) + '…'
    }

    function charWidth(char, fontSize) {
      const codePoint = char.codePointAt(0) ?? 0
      if (/\s/.test(char)) return fontSize * 0.32
      if (codePoint >= 0x2e80) return fontSize * 1.0
      if (codePoint >= 0x30 && codePoint <= 0x39) return fontSize * 0.56
      if ((codePoint >= 0x41 && codePoint <= 0x5a) || (codePoint >= 0x61 && codePoint <= 0x7a)) return fontSize * 0.56
      return fontSize * 0.46
    }

    let textMeasureContext = null

    function measureText(text, fontSize) {
      if (textMeasureContext === null && typeof document !== 'undefined') {
        try {
          const canvas = document.createElement('canvas')
          textMeasureContext = canvas.getContext('2d')
        } catch { textMeasureContext = null }
      }
      if (textMeasureContext !== null) {
        let family = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif'
        try {
          if (typeof document !== 'undefined' && document.body !== null) family = getComputedStyle(document.body).fontFamily || family
        } catch { /* keep fallback */ }
        textMeasureContext.font = `600 ${fontSize}px ${family}`
        return textMeasureContext.measureText(text).width
      }
      let width = 0
      for (const char of text) width += charWidth(char, fontSize)
      return width
    }

    function fitWithEllipsis(text, maxWidth, fontSize) {
      let value = text
      while (value.length > 0 && measureText(value + '…', fontSize) > maxWidth) value = value.slice(0, -1)
      return value.replace(/\s+$/u, '') + '…'
    }

    /** Visual-width wrapping for mixed CJK/Latin labels. */
    function wrapText(text, maxWidth, fontSize = 11, maxLines = 2) {
      const normalized = String(text ?? '').replace(/\s+/g, ' ').trim()
      if (normalized.length === 0) return []
      const chars = Array.from(normalized)
      const lines = []
      let line = ''
      let width = 0
      let index = 0
      while (index < chars.length) {
        const char = chars[index]
        const nextWidth = measureText(line + char, fontSize)
        if (nextWidth > maxWidth && line.length > 0) {
          let cut = line.length
          const minCut = Math.floor(line.length * 0.55)
          for (const delimiter of [' ', '/', '-', '_', '.', ',', '，', '：']) {
            const position = line.lastIndexOf(delimiter)
            if (position >= minCut && position + 1 < cut) cut = position + 1
          }
          const head = line.slice(0, cut).replace(/\s+$/u, '')
          const tail = line.slice(cut).replace(/^\s+/u, '')
          lines.push(head)
          line = tail
          width = measureText(line, fontSize)
          if (lines.length >= maxLines) {
            lines[maxLines - 1] = fitWithEllipsis(lines[maxLines - 1], maxWidth, fontSize)
            return lines
          }
          continue
        }
        line += char
        width = nextWidth
        index += 1
      }
      if (line.trim().length > 0) lines.push(line.trim())
      return lines.slice(0, maxLines)
    }

    function truncateText(text, maxWidth, fontSize = 11) {
      const normalized = String(text ?? '').replace(/\s+/g, ' ').trim()
      if (normalized.length === 0) return ''
      if (measureText(normalized, fontSize) <= maxWidth) return normalized
      return fitWithEllipsis(normalized, maxWidth, fontSize)
    }

    async function request(path, options) {
      const response = await fetch(path, options)
      if (!response.ok) {
        let detail = response.statusText
        try { detail = (await response.json()).error ?? detail } catch { /* ignore */ }
        throw new Error(detail)
      }
      return response.json()
    }

    function cx(...values) {
      return values.filter(Boolean).join(' ')
    }

    function layoutGraph(detail) {
      const PAD = 26
      const NODE_W = 200
      const NODE_H = 54
      const ROW_H = 54
      const GAP_X = 56
      const GAP_Y = 44
      const BOOT_W = 176
      const BOOT_H = 42
      const OPEN_W = 168
      const OPEN_H = 42
      const facts = detail.facts.map((fact) => ({ ...fact }))
      const factIds = new Set(facts.map((fact) => fact.id))
      const concluded = detail.intents.filter((intent) => intent.to !== null && factIds.has(intent.to))
      const open = detail.intents.filter((intent) => intent.to === null)
      const isBootstrap = (intent) => intent.creator === 'dispatcher.bootstrap' && intent.description === 'bootstrap'

      const rank = new Map(facts.map((fact) => [fact.id, 0]))
      for (let pass = 0; pass < facts.length + 3; pass += 1) {
        for (const intent of concluded) {
          if (intent.to === 'goal') continue
          const base = Math.max(0, ...intent.from.map((id) => rank.get(id) ?? 0))
          rank.set(intent.to, Math.max(rank.get(intent.to) ?? 0, base + 1))
        }
      }

      const nodes = facts.map((fact) => ({
        id: fact.id,
        kind: fact.id === 'origin' ? 'origin' : fact.id === 'goal' ? 'goal' : 'fact',
        type: 'fact',
        fact,
        w: NODE_W,
        h: NODE_H,
        rank: rank.get(fact.id) ?? 0,
      }))
      const placeholders = open.map((intent) => {
        const base = Math.max(0, ...intent.from.map((id) => rank.get(id) ?? 0))
        const bootstrap = isBootstrap(intent)
        const kind = bootstrap
          ? (intent.worker === null ? 'bootstrap_pending' : 'bootstrap_running')
          : (intent.worker === null ? 'unclaimed' : 'in_progress')
        return {
          id: `_ph_${intent.id}`,
          kind,
          type: 'intent',
          intent,
          w: bootstrap ? BOOT_W : OPEN_W,
          h: bootstrap ? BOOT_H : OPEN_H,
          rank: base + 1,
        }
      })

      const goalRanks = concluded.filter((intent) => intent.to === 'goal')
        .map((intent) => Math.max(0, ...intent.from.map((id) => rank.get(id) ?? 0)) + 1)
      const maxOther = Math.max(0, ...nodes.map((node) => node.rank), ...placeholders.map((node) => node.rank))
      const goalRank = Math.max(1, ...goalRanks, maxOther + 1)
      const goalNode = nodes.find((node) => node.id === 'goal')
      if (goalNode !== undefined) goalNode.rank = goalRank

      const allNodes = [...nodes, ...placeholders]
      const byId = new Map(allNodes.map((node) => [node.id, node]))
      const rawEdges = []
      for (const intent of concluded) {
        const target = byId.get(intent.to)
        if (target === undefined) continue
        for (const sourceId of intent.from) {
          const source = byId.get(sourceId)
          if (source === undefined) continue
          rawEdges.push({ id: `${intent.id}_${sourceId}`, sourceId, targetId: target.id, status: 'concluded', intent })
        }
      }
      for (const intent of open) {
        const target = byId.get(`_ph_${intent.id}`)
        if (target === undefined) continue
        const bootstrap = isBootstrap(intent)
        const status = bootstrap
          ? (intent.worker === null ? 'bootstrap_pending' : 'bootstrap_running')
          : (intent.worker === null ? 'unclaimed' : 'in_progress')
        for (const sourceId of intent.from) {
          const source = byId.get(sourceId)
          if (source === undefined) continue
          rawEdges.push({ id: `${intent.id}_${sourceId}`, sourceId, targetId: target.id, status, intent })
        }
        const goal = byId.get('goal')
        if (goal !== undefined && bootstrap) {
          rawEdges.push({ id: `${intent.id}_goal`, sourceId: target.id, targetId: goal.id, status, intent, dotted: true })
        }
      }

      // Crossing reduction: a few barycenter sweeps over the layered graph.
      const incoming = new Map(allNodes.map((node) => [node.id, []]))
      const outgoing = new Map(allNodes.map((node) => [node.id, []]))
      for (const edge of rawEdges) {
        incoming.get(edge.targetId).push(edge.sourceId)
        outgoing.get(edge.sourceId).push(edge.targetId)
      }
      const columns = new Map()
      for (const node of allNodes) {
        if (!columns.has(node.rank)) columns.set(node.rank, [])
        columns.get(node.rank).push(node)
      }
      const baseOrder = (node) => node.kind === 'origin' ? -1e9
        : node.kind === 'goal' ? 1e9
        : node.type === 'fact' ? node.fact.seq
        : (node.intent.createdAt ?? 0)
      const rankList = [...columns.keys()].sort((left, right) => left - right)
      for (const rankValue of rankList) {
        const column = columns.get(rankValue)
        column.sort((left, right) => baseOrder(left) - baseOrder(right))
        column.forEach((node, index) => { node.globalOrder = rankValue * 10000 + index })
      }
      for (let pass = 0; pass < 6; pass += 1) {
        for (const rankValue of rankList) {
          const column = columns.get(rankValue)
          for (const node of column) {
            if (node.kind === 'origin') { node._key = -1e9; continue }
            if (node.kind === 'goal') { node._key = 1e9; continue }
            const sources = incoming.get(node.id)
            if (sources.length === 0) { node._key = node.globalOrder; continue }
            node._key = sources.reduce((sum, id) => sum + (byId.get(id)?.globalOrder ?? 0), 0) / sources.length
          }
          column.sort((left, right) => (left._key - right._key) || (left.globalOrder - right.globalOrder))
          column.forEach((node, index) => { node.globalOrder = rankValue * 10000 + index })
        }
        for (const rankValue of [...rankList].reverse()) {
          const column = columns.get(rankValue)
          for (const node of column) {
            if (node.kind === 'origin') { node._key = -1e9; continue }
            if (node.kind === 'goal') { node._key = 1e9; continue }
            const targets = outgoing.get(node.id)
            if (targets.length === 0) { node._key = node.globalOrder; continue }
            node._key = targets.reduce((sum, id) => sum + (byId.get(id)?.globalOrder ?? 0), 0) / targets.length
          }
          column.sort((left, right) => (left._key - right._key) || (left.globalOrder - right.globalOrder))
          column.forEach((node, index) => { node.globalOrder = rankValue * 10000 + index })
        }
      }
      for (const column of columns.values()) column.sort((left, right) => left.globalOrder - right.globalOrder)

      // Each rank is a horizontal row. The graph is only as wide as its
      // widest row; narrower rows are centered under/over it.
      const rowWidths = new Map()
      for (const rankValue of rankList) {
        const column = columns.get(rankValue)
        const total = column.reduce((sum, node) => sum + node.w, 0) + Math.max(0, column.length - 1) * GAP_X
        rowWidths.set(rankValue, total)
      }
      const width = PAD * 2 + Math.max(...rowWidths.values())
      const height = PAD * 2 + (Math.max(...rankList) + 1) * (ROW_H + GAP_Y) - GAP_Y
      for (const rankValue of rankList) {
        const column = columns.get(rankValue)
        let x = PAD + (width - PAD * 2 - rowWidths.get(rankValue)) / 2
        for (const node of column) {
          node.x = x
          node.y = PAD + rankValue * (ROW_H + GAP_Y) + (ROW_H - node.h) / 2
          x += node.w + GAP_X
        }
      }
      const edges = rawEdges.map((edge) => ({
        ...edge,
        source: byId.get(edge.sourceId),
        target: byId.get(edge.targetId),
      }))
      return { nodes: allNodes, edges, width, height }
    }

    const EDGE_COLORS = {
      concluded: '#34d399',
      in_progress: '#fbbf24',
      unclaimed: '#94a3b8',
      bootstrap_pending: '#fdba74',
      bootstrap_running: '#fb923c',
    }

    let graphLibraryPromise = null

    function loadGraphScript(file) {
      return new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = `/dsh-blackboard/vendor/${file}`
        script.async = false
        script.dataset.bbVendor = file
        script.onload = () => resolve()
        script.onerror = () => {
          script.remove()
          reject(new Error(`failed to load ${file}`))
        }
        document.head.appendChild(script)
      })
    }

    function ensureGraphLibraries() {
      if (typeof window === 'undefined' || typeof document === 'undefined') {
        return Promise.reject(new Error('graph libraries require a browser'))
      }
      if (window.cytoscape !== undefined && window.cytoscapeDagre !== undefined) return Promise.resolve()
      if (graphLibraryPromise !== null) return graphLibraryPromise
      graphLibraryPromise = (async () => {
        if (window.dagre === undefined) await loadGraphScript('dagre.min.js')
        if (window.cytoscape === undefined) await loadGraphScript('cytoscape.min.js')
        if (window.cytoscapeDagre === undefined) await loadGraphScript('cytoscape-dagre.js')
        if (window.cytoscape === undefined || window.cytoscapeDagre === undefined) {
          throw new Error('graph libraries did not register')
        }
      })().catch((error) => {
        graphLibraryPromise = null
        throw error
      })
      return graphLibraryPromise
    }

    function boardColor(container, variable, fallback) {
      try {
        const value = getComputedStyle(container).getPropertyValue(variable).trim()
        return value.length > 0 ? value : fallback
      } catch {
        return fallback
      }
    }

    function kindClass(value) {
      return `kind-${String(value).replaceAll('_', '-')}`
    }

    function graphElements(detail, layout) {
      const elements = []
      for (const node of layout.nodes) {
        const isFact = node.type === 'fact'
        const bootstrap = node.kind === 'bootstrap_pending' || node.kind === 'bootstrap_running'
        const title = isFact ? node.fact.description : node.intent.description
        const normalized = String(title).replace(/\s+/g, ' ').trim()
        let label
        if (isFact) {
          label = `${node.id}\n${truncateText(normalized, node.w - 28, 10)}`
        } else if (bootstrap) {
          label = `${node.intent.id} · bootstrap`
        } else {
          label = `${node.intent.id} · ${truncateText(normalized, node.w - 28, 9.5)}`
        }
        elements.push({
          group: 'nodes',
          data: {
            id: node.id,
            label,
            kind: node.kind,
            type: node.type,
            description: title,
            ...(isFact ? { factId: node.id } : { intentId: node.intent.id }),
            width: node.w,
            height: isFact ? 58 : 38,
          },
          classes: kindClass(node.kind),
        })
      }
      const labeledIntents = new Set()
      for (const edge of layout.edges) {
        let label = ''
        if (edge.intent.to !== null && !edge.dotted && !labeledIntents.has(edge.intent.id)) {
          labeledIntents.add(edge.intent.id)
          label = truncateText(`${edge.intent.id} · ${edge.intent.description}`, 150, 9.5)
        }
        elements.push({
          group: 'edges',
          data: {
            id: edge.id,
            source: edge.source.id,
            target: edge.target.id,
            intentId: edge.intent.id,
            status: edge.status,
            dotted: edge.dotted === true,
            label,
            description: edge.intent.description,
            from: edge.intent.from,
            to: edge.intent.to,
          },
          classes: `status-${String(edge.status).replaceAll('_', '-')}${edge.dotted === true ? ' dotted' : ''}`,
        })
      }
      return elements
    }

    function graphStyle(container) {
      const color = (name, fallback) => boardColor(container, name, fallback)
      const c = {
        origin: color('--bb-origin', '#14b8a6'),
        fact: color('--bb-fact', '#6366f1'),
        goal: color('--bb-goal', '#f43f5e'),
        open: color('--bb-open', '#f59e0b'),
        idle: color('--bb-idle', '#94a3b8'),
        brand: color('--bb-brand', '#38bdf8'),
        text: color('--bb-text', '#e6edf7'),
        muted: color('--bb-muted', '#8fa1bd'),
        bg: color('--bb-bg', '#0b1220'),
      }
      return [
        {
          selector: 'node',
          style: {
            'shape': 'round-rectangle',
            'width': 'data(width)',
            'height': 'data(height)',
            'background-color': c.fact,
            'color': '#ffffff',
            'label': 'data(label)',
            'font-family': 'system-ui, -apple-system, "Segoe UI", sans-serif',
            'font-size': 10.5,
            'font-weight': 500,
            'text-wrap': 'wrap',
            'text-max-width': 174,
            'text-valign': 'center',
            'text-halign': 'center',
            'text-line-height': 1.2,
            'border-width': 0,
            'border-color': c.idle,
            'border-style': 'solid',
            'padding': 6,
          },
        },
        { selector: 'node.kind-origin', style: { 'background-color': c.origin } },
        { selector: 'node.kind-goal', style: { 'background-color': c.goal } },
        { selector: 'node.kind-fact', style: { 'background-color': c.fact } },
        { selector: 'node.kind-unclaimed', style: { 'background-color': c.idle, 'color': '#0f172a', 'border-width': 1.5, 'border-color': c.idle, 'border-style': 'dashed' } },
        { selector: 'node.kind-in-progress', style: { 'background-color': c.open, 'color': '#ffffff' } },
        { selector: 'node.kind-bootstrap-pending', style: { 'background-color': '#f59e0b', 'color': '#ffffff', 'border-width': 1.5, 'border-color': c.open, 'border-style': 'dashed' } },
        { selector: 'node.kind-bootstrap-running', style: { 'background-color': '#fb923c', 'color': '#ffffff' } },
        { selector: 'node.selected', style: { 'border-width': 2.2, 'border-color': c.brand, 'border-style': 'solid' } },
        {
          selector: 'edge',
          style: {
            'curve-style': 'bezier',
            'target-arrow-shape': 'triangle',
            'width': 1.8,
            'line-style': 'dashed',
            'line-color': c.idle,
            'target-arrow-color': c.idle,
            'label': 'data(label)',
            'font-family': 'system-ui, -apple-system, "Segoe UI", sans-serif',
            'font-size': 9.5,
            'font-weight': 600,
            'color': c.text,
            'text-background-color': c.bg,
            'text-background-opacity': 0.85,
            'text-background-padding': 2,
            'text-wrap': 'wrap',
            'text-max-width': 170,
            'text-rotation': 'none',
          },
        },
        { selector: 'edge.status-concluded', style: { 'line-color': EDGE_COLORS.concluded, 'target-arrow-color': EDGE_COLORS.concluded, 'line-style': 'solid' } },
        { selector: 'edge.status-in-progress', style: { 'line-color': EDGE_COLORS.in_progress, 'target-arrow-color': EDGE_COLORS.in_progress } },
        { selector: 'edge.status-unclaimed', style: { 'line-color': EDGE_COLORS.unclaimed, 'target-arrow-color': EDGE_COLORS.unclaimed } },
        { selector: 'edge.status-bootstrap-pending', style: { 'line-color': EDGE_COLORS.bootstrap_pending, 'target-arrow-color': EDGE_COLORS.bootstrap_pending } },
        { selector: 'edge.status-bootstrap-running', style: { 'line-color': EDGE_COLORS.bootstrap_running, 'target-arrow-color': EDGE_COLORS.bootstrap_running } },
        { selector: 'edge.dotted', style: { 'line-style': 'dotted' } },
        { selector: 'edge.selected', style: { 'line-color': c.brand, 'target-arrow-color': c.brand, 'width': 3 } },
      ]
    }

    function Graph({ detail, selected, onSelect, runs = [], onOpenWorker = null, t }) {
      const [librariesReady, setLibrariesReady] = React.useState(false)
      const [libraryError, setLibraryError] = React.useState(null)
      const [graphVersion, setGraphVersion] = React.useState(0)
      const [workersOpen, setWorkersOpen] = React.useState(false)
      const containerRef = React.useRef(null)
      const cyRef = React.useRef(null)
      const signatureRef = React.useRef(null)
      const onSelectRef = React.useRef(onSelect)
      onSelectRef.current = onSelect
      const layout = React.useMemo(() => layoutGraph(detail), [detail])

      React.useEffect(() => {
        let alive = true
        ensureGraphLibraries()
          .then(() => { if (alive) setLibrariesReady(true) })
          .catch((error) => { if (alive) setLibraryError(error.message) })
        return () => { alive = false }
      }, [])

      const capZoom = (cy) => {
        if (cy.zoom() > 1.15) {
          cy.zoom(1.15)
          cy.center()
        }
      }
      const fit = () => {
        const cy = cyRef.current
        if (cy === null) return
        cy.fit(undefined, 30)
        capZoom(cy)
      }
      const zoomBy = (factor) => {
        const cy = cyRef.current
        if (cy === null) return
        const level = Math.max(cy.minZoom(), Math.min(cy.maxZoom(), cy.zoom() * factor))
        cy.zoom({ level, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } })
      }

      React.useEffect(() => {
        if (!librariesReady || containerRef.current === null) return
        const container = containerRef.current
        const style = graphStyle(container)
        const elements = graphElements(detail, layout)
        const signature = JSON.stringify(elements)
        if (cyRef.current !== null && signature === signatureRef.current) {
          // Re-read theme tokens so a light/dark switch is picked up on the next refresh.
          cyRef.current.style(style)
          return
        }
        signatureRef.current = signature

        if (cyRef.current === null) {
          container.style.background = 'transparent'
          const cy = window.cytoscape({
            container,
            elements,
            style,
            layout: { name: 'dagre', rankDir: 'TB', nodeSep: 28, rankSep: 66, edgeSep: 14, padding: 30, fit: true, animate: false },
            minZoom: 0.25,
            maxZoom: 2.5,
            wheelSensitivity: 0.2,
            autoungrabify: false,
            boxSelectionEnabled: false,
          })
          cy.on('tap', 'node', (event) => {
            const node = event.target
            const factId = node.data('factId')
            const intentId = node.data('intentId')
            if (factId !== undefined) onSelectRef.current?.({ type: 'fact', id: factId })
            else if (intentId !== undefined) onSelectRef.current?.({ type: 'intent', id: intentId })
          })
          cy.on('tap', 'edge', (event) => {
            const intentId = event.target.data('intentId')
            if (intentId !== undefined) onSelectRef.current?.({ type: 'intent', id: intentId })
          })
          cy.on('tap', (event) => {
            if (event.target === cy) onSelectRef.current?.(null)
          })
          capZoom(cy)
          cyRef.current = cy
        } else {
          const cy = cyRef.current
          cy.elements().remove()
          cy.add(elements)
          cy.style(style)
          cy.layout({ name: 'dagre', rankDir: 'TB', nodeSep: 28, rankSep: 66, edgeSep: 14, padding: 30, fit: true, animate: false }).run()
          capZoom(cy)
        }
        setGraphVersion((value) => value + 1)
      }, [librariesReady, detail, layout, t])

      React.useEffect(() => {
        if (!librariesReady) return undefined
        const element = containerRef.current
        const cy = cyRef.current
        if (element === null || cy === null) return undefined
        const observer = new ResizeObserver(() => cy.resize())
        observer.observe(element)
        return () => observer.disconnect()
      }, [librariesReady, graphVersion])

      React.useEffect(() => {
        const cy = cyRef.current
        if (cy === null) return
        cy.elements().removeClass('selected')
        if (selected?.type === 'fact') {
          cy.getElementById(selected.id).addClass('selected')
        } else if (selected?.type === 'intent') {
          cy.elements().filter((element) => element.data('intentId') === selected.id).addClass('selected')
        }
      }, [selected, graphVersion])

      React.useEffect(() => () => {
        if (cyRef.current !== null) {
          cyRef.current.destroy()
          cyRef.current = null
        }
      }, [])

      return h('section', { key: 'graph', className: cx('bb-graph-pane', detail.board.reason !== null && 'reasoning') }, [
        h('div', { key: 'toolbar', className: 'bb-toolbar' }, [
          h('button', { key: 'fit', className: 'bb-btn sm', onClick: fit, title: t('panel.fit') }, h(Icon, { name: 'fit', size: 13 }), t('panel.fit')),
          h('button', { key: 'minus', className: 'bb-btn sm bb-iconbtn', onClick: () => zoomBy(0.85), title: 'Zoom out' }, h(Icon, { name: 'zoomOut', size: 13 })),
          h('button', { key: 'plus', className: 'bb-btn sm bb-iconbtn', onClick: () => zoomBy(1.15), title: 'Zoom in' }, h(Icon, { name: 'zoomIn', size: 13 })),
          h('button', { key: 'workers', className: 'bb-btn sm', onClick: () => setWorkersOpen((value) => !value), title: t('panel.workerSessions') }, h(Icon, { name: 'workers', size: 13 }), `${t('panel.workerSessions')} ${runs.length}`),
        ]),
        workersOpen ? h('div', { key: 'workers', className: 'bb-workers' }, [
          h('div', { key: 'head', className: 'bb-workers-head' }, [
            h('span', { key: 't' }, t('panel.workerSessions')),
            h('button', { key: 'close', className: 'bb-btn sm bb-iconbtn', style: { marginLeft: 'auto' }, onClick: () => setWorkersOpen(false), title: t('panel.close') }, h(Icon, { name: 'close', size: 12 })),
          ]),
          runs.length === 0
            ? h('div', { key: 'empty', className: 'bb-mini-empty' }, t('panel.noWorkers'))
            : runs.slice(0, 25).map((run) => h('button', {
                key: run.id,
                className: 'bb-worker',
                disabled: run.childSessionId === null,
                title: run.childSessionId === null ? t('panel.noWorkerSession') : `${t('panel.openWorkerSession')} · ${run.childSessionId}`,
                onClick: () => {
                  if (run.childSessionId !== null) {
                    onOpenWorker?.({
                      parentSessionId: detail.board.sessionId,
                      childSessionId: run.childSessionId,
                      mode: 'continuable',
                    })
                  }
                },
              }, [
                h('span', { key: 'status', className: cx('bb-pill', run.status === 'success' ? 'concluded' : run.status === 'running' ? 'working' : 'failed') }, run.status),
                h('span', { key: 'type', className: 'bb-mini-sub' }, `${run.taskType}${run.intentId === null ? '' : ' · ' + run.intentId}`),
                h('span', { key: 'session', className: 'bb-mini-sub' }, `${run.workerName} · ${run.childSessionId === null ? t('panel.noWorkerSession') : short(run.childSessionId, 18)}`),
              ])),
        ]) : null,
        detail.board.reason === null ? h('span', {
          key: 'status',
          className: cx('bb-status', detail.board.status),
          style: { position: 'absolute', top: 12, right: 12, zIndex: 3 },
        }, t(detail.board.status === 'active' ? 'panel.active' : detail.board.status === 'stopped' ? 'panel.stopped' : 'panel.completed')) : null,
        detail.board.reason !== null ? h('div', { key: 'reason', className: 'bb-reason' }, [
          h('span', { key: 'dot', className: 'bb-reason-dot' }),
          h('div', { key: 'body', style: { minWidth: 0 } }, [
            h('div', { key: 'l', className: 'bb-reason-label' }, t('panel.reasonRunning')),
            h('div', { key: 'w', className: 'bb-reason-worker' }, detail.board.reason.worker),
            h('div', { key: 'm', className: 'bb-reason-meta' }, [
              detail.board.reason.trigger ? h('span', { key: 't' }, `${t('panel.trigger')} ${detail.board.reason.trigger}`) : null,
              h('span', { key: 'h' }, `${t('panel.heartbeat')} ${relTime(detail.board.reason.lastHeartbeatAt, t)}`),
            ]),
          ]),
        ]) : null,
        h('div', { key: 'canvas', className: 'bb-graph-scroll bb-scroll', ref: containerRef }),
        libraryError === null ? null : h('div', { key: 'error', className: 'bb-graph-loading' }, t('panel.graphUnavailable')),
        librariesReady || libraryError !== null ? null : h('div', { key: 'loading', className: 'bb-graph-loading' }, t('panel.loading')),
      ])
    }

    function BoardView(props) {
      const t = React.useCallback((key) => {
        try { return props?.t?.(key) ?? EN[key] ?? key } catch { return EN[key] ?? key }
      }, [props?.t])
      const sessionId = String(props?.sessionId ?? '')
      const [data, setData] = React.useState(null)
      const [focus, setFocus] = React.useState(null)
      const [error, setError] = React.useState(null)

      React.useEffect(() => {
        if (focus === null) return undefined
        const onKeyDown = (event) => { if (event.key === 'Escape') setFocus(null) }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [focus])

      const load = React.useCallback(async () => {
        if (sessionId.length === 0) return
        try {
          const next = await request('/dsh-blackboard/session?' + new URLSearchParams({ session: sessionId, view: 'board' }).toString())
          setData(next)
          setError(null)
        } catch (cause) {
          setError(cause.message)
        }
      }, [sessionId])

      React.useEffect(() => {
        if (sessionId.length === 0) return undefined
        void load()
        const timer = setInterval(() => { void load() }, 2500)
        return () => clearInterval(timer)
      }, [load, sessionId])

      if (error !== null) {
        return h('div', { className: 'bb-root bb-view' }, [
          h('style', { key: 'style' }, CSS),
          h('div', { key: 'empty', className: 'bb-view-empty' }, [
            h('div', { key: 'i', className: 'bb-empty-icon' }, h(PanelIcon, { size: 46 })),
            h('div', { key: 't', style: { color: 'var(--bb-err)' } }, error),
            h('button', { key: 'r', className: 'bb-btn sm', onClick: () => { void load() } }, t('panel.retry')),
          ]),
        ])
      }
      if (data === null) {
        return h('div', { className: 'bb-root bb-view' }, [
          h('style', { key: 'style' }, CSS),
          h('div', { key: 'empty', className: 'bb-view-empty' }, t('panel.loading')),
        ])
      }
      const detail = data.board ?? null
      if (detail === null) {
        return h('div', { className: 'bb-root bb-view' }, [
          h('style', { key: 'style' }, CSS),
          h('div', { key: 'empty', className: 'bb-view-empty' }, [
            h('div', { key: 'i', className: 'bb-empty-icon' }, h(PanelIcon, { size: 46 })),
            h('div', { key: 't', style: { fontSize: 13, fontWeight: 600, color: 'var(--bb-text)' } }, t('panel.sessionEmpty')),
          ]),
        ])
      }
      const runs = data.runs ?? []
      const findWorkerRun = (intent) => {
        if (intent === null) return null
        const direct = runs.filter((run) => run.intentId === intent.id && run.childSessionId !== null)
        const successful = direct.filter((run) => run.status === 'success')
        const candidates = successful.length > 0 ? successful : direct
        if (candidates.length > 0) return candidates.slice().sort((left, right) => right.startedAt - left.startedAt)[0]
        if (intent.to === 'goal' && intent.worker !== null) {
          const target = intent.concludedAt ?? intent.createdAt
          return runs
            .filter((run) => run.taskType === 'reason' && run.workerName === intent.worker && run.childSessionId !== null)
            .slice()
            .sort((left, right) => Math.abs((left.endedAt ?? left.startedAt) - target) - Math.abs((right.endedAt ?? right.startedAt) - target))[0] ?? null
        }
        return null
      }
      const openWorkerRun = (run) => {
        if (run?.childSessionId === null || run?.childSessionId === undefined || typeof props?.openWorkerSession !== 'function') return
        props.openWorkerSession({ parentSessionId: detail.board.sessionId, childSessionId: run.childSessionId, mode: 'continuable' })
      }
      const workerName = (name, run) => {
        if (name === null || name === undefined) return null
        if (run?.childSessionId !== null && run?.childSessionId !== undefined && typeof props?.openWorkerSession === 'function') {
          return h('button', { className: 'bb-link', title: t('panel.openWorkerSession'), onClick: () => openWorkerRun(run) }, name)
        }
        return h('span', null, name)
      }
      const selectedFact = focus?.type === 'fact' ? detail.facts.find((fact) => fact.id === focus.id) : null
      const selectedIntent = focus?.type === 'intent' ? detail.intents.find((intent) => intent.id === focus.id) : null
      const selectedIntentRun = selectedIntent === null ? null : findWorkerRun(selectedIntent)
      const selectedIntentWorker = selectedIntent === null ? null : (selectedIntent.worker ?? selectedIntentRun?.workerName ?? null)
      const producing = selectedFact === null ? null : detail.intents.find((intent) => intent.to === selectedFact.id) ?? null
      const selection = selectedFact !== null || selectedIntent !== null
        ? h('div', {
            key: 'selection',
            className: 'bb-modal-backdrop',
            onClick: () => setFocus(null),
          }, [
            h('div', {
              key: 'modal',
              className: 'bb-modal',
              role: 'dialog',
              'aria-modal': true,
              onClick: (event) => event.stopPropagation(),
            }, [
              h('div', { key: 'head', className: 'bb-modal-head' }, [
                h('span', {
                  key: 'id',
                  className: cx('bb-id', selectedFact?.id === 'origin' ? 'origin' : selectedFact?.id === 'goal' ? 'goal' : 'fact'),
                }, selectedFact?.id ?? selectedIntent.id),
                h('span', { key: 'kind', className: 'bb-item-kind' }, selectedFact !== null ? t('panel.facts') : t('panel.intents')),
                h('button', {
                  key: 'close',
                  className: 'bb-btn sm bb-iconbtn',
                  title: t('panel.close'),
                  onClick: () => setFocus(null),
                }, h(Icon, { name: 'close', size: 12 })),
              ]),
              h('div', { key: 'desc', className: 'bb-desc' }, selectedFact !== null ? selectedFact.description : selectedIntent.description),
              h('div', { key: 'meta', className: 'bb-meta' }, selectedFact !== null
                ? [
                    h('span', { key: 'created' }, `${t('panel.created')} ${relTime(selectedFact.createdAt, t)}`),
                    producing !== null ? h('span', { key: 'via' }, [
                      `${t('panel.via')} `,
                      h('button', {
                        key: 'intent',
                        className: 'bb-link',
                        title: t('panel.intents'),
                        onClick: () => setFocus({ type: 'intent', id: producing.id }),
                      }, producing.id),
                      producing.worker === null ? null : ' · ',
                      producing.worker === null ? null : workerName(producing.worker, findWorkerRun(producing)),
                    ]) : null,
                  ]
                : [
                    h('span', { key: 'from' }, `${t('panel.from')} ${selectedIntent.from.join(', ')}`),
                    h('span', { key: 'to' }, `${t('panel.to')} ${selectedIntent.to ?? '?'}`),
                    h('span', { key: 'status' }, selectedIntent.to !== null ? t('panel.concluded') : selectedIntent.worker === null ? (selectedIntentRun?.status === 'cancelled' ? t('panel.cancelled') : t('panel.unclaimed')) : t('panel.inProgress')),
                    selectedIntentWorker === null ? null : h('span', { key: 'worker' }, [
                      `${t('panel.worker')} `,
                      workerName(selectedIntentWorker, selectedIntentRun),
                    ]),
                  ]),
            ]),
          ])
        : null
      return h('div', { className: 'bb-root bb-view' }, [
        h('style', { key: 'style' }, CSS),        h(Graph, { key: 'graph', detail, selected: focus, onSelect: setFocus, runs: data.runs ?? [], onOpenWorker: props?.openWorkerSession, t }),
        selection,
      ])
    }

    function BoardHeaderAction(props) {
      const sessionId = String(props?.sessionId ?? '')
      const [isBoard, setIsBoard] = React.useState(false)
      React.useEffect(() => {
        if (sessionId.length === 0) return undefined
        let alive = true
        const check = async () => {
          try {
            const next = await request('/dsh-blackboard/session?' + new URLSearchParams({ session: sessionId, probe: '1' }).toString())
            if (alive) setIsBoard(next.isBoard === true)
          } catch { /* board route unavailable */ }
        }
        void check()
        const timer = setInterval(() => { void check() }, 5000)
        return () => { alive = false; clearInterval(timer) }
      }, [sessionId])
      React.useEffect(() => {
        props?.setView?.(isBoard)
        return () => { if (isBoard) props?.setView?.(false) }
      }, [isBoard, props?.setView])
      return null
    }

    function PanelIcon(props) {
      const size = typeof props?.size === 'number' ? props.size : 16
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true },
        h('g', { fill: 'currentColor' }, [
          h('ellipse', { key: 'a', cx: 7, cy: 17.5, rx: 4.4, ry: 2.2 }),
          h('ellipse', { key: 'b', cx: 16.5, cy: 17.5, rx: 4.4, ry: 2.2 }),
          h('ellipse', { key: 'c', cx: 11.5, cy: 11.5, rx: 3.8, ry: 2 }),
          h('ellipse', { key: 'd', cx: 14.5, cy: 6, rx: 2.5, ry: 1.5 }),
        ]))
    }

    function apply(ctx) {
      const locale = ctx.get?.('locale') ?? ctx.locale
      if (locale !== undefined) {
        const registerLocale = (localeId, dict) => {
          const register = () => locale.register('dsh-blackboard', localeId, dict)
          if (typeof ctx.effect === 'function') ctx.effect(register, `dsh-blackboard: locale ${localeId}`)
          else {
            try { register() } catch { /* duplicate on HMR */ }
          }
        }
        registerLocale('en', EN)
        registerLocale('zh', ZH)
      }
      const translate = (key) => {
        try {
          const value = locale?.bind?.('dsh-blackboard')?.(key)
          return value === undefined || value === key ? (EN[key] ?? key) : value
        } catch {
          return EN[key] ?? key
        }
      }
      let disposeView = null
      const setBoardView = (visible) => {
        if (visible === true) {
          if (disposeView === null) {
            disposeView = ctx.slots.inject('conversation.view', () => ctx.slots.register(
              { name: 'conversation.view', id: 'blackboard', order: 20, label: () => translate('panel.title') },
              ViewWithLocale,
            ))
          }
        } else if (disposeView !== null) {
          const dispose = disposeView
          disposeView = null
          dispose()
        }
      }
      const openWorkerSession = (target) => {
        const childSessionId = typeof target === 'string' ? target : target?.childSessionId
        if (typeof childSessionId !== 'string' || childSessionId.length === 0) return
        const parentSessionId = typeof target === 'object' && target !== null ? target.parentSessionId : null
        const mode = typeof target === 'object' && target !== null && target.mode ? target.mode : 'continuable'
        const address = typeof parentSessionId === 'string' && parentSessionId.length > 0
          ? { parentSessionId, childSessionId, mode }
          : childSessionId
        try {
          // Workers are direct children of the lead session, so DSH's native
          // SubagentAddress navigation gives the same breadcrumb/back behavior
          // as other modes.
          const uiWorkspace = ctx.get?.('uiWorkspace')
          if (typeof uiWorkspace?.openSession === 'function') {
            uiWorkspace.openSession(address)
            return
          }
          const sessions = ctx.get?.('sessions')
          if (typeof sessions?.open === 'function' && typeof address === 'string') sessions.open(address)
        } catch { /* navigation unavailable */ }
      }
      const ViewWithLocale = (props) => h(BoardView, { ...props, t: translate, openWorkerSession })
      const HeaderWithLocale = (props) => h(BoardHeaderAction, { ...props, setView: setBoardView })
      ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register(
        { name: 'conversation.session.header.actions', id: 'dsh-blackboard', order: 20, label: () => translate('panel.title') },
        HeaderWithLocale,
      ))
    }

    return { inject: ['slots', 'locale'], apply }
  },
})
