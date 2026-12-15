# 潮汐邮局 · 研发记录

2026-12-15，Orca 1.4.310，本地 Run run_41b453f9c296，工作项 25，独立仓库 0469fa0c-20ae-44a9-8eed-451eeeaf9ca1。用户仅授权新游戏本地提交与合并。工作室目录和校准项目不纳入此仓。

|里程碑|原生 Task|已观察事实|
|---|---|---|
|环境至工程|见 TASK-BOARD.md|设计 720943b，工程 910e13826cf888e852bb3b58ef27fea644c3f196|
|规则|task_40568339462a|分支 tidepost/core，工作树 /Users/lywq/orca/workspaces/game-001-tidepost/tidepost-core|
|交互|task_70e5bcb79284|分支 tidepost/web，工作树 /Users/lywq/orca/workspaces/game-001-tidepost/tidepost-web|
|集成|task_947d4a92e995|依赖两个 M4 任务和主控审核|
|签收|task_511863b972bb|依赖集成|
|下版|task_b24e85b81fd9|依赖签收|

两岗独立选模，同一基线。CodeBuddy 2.191.3 的 hy4flash-free 在两个工作树的实时目录均为 x0.00 credits，coding 和 tools 通过。前端首选 Trae 的 26 个候选分别因不可用 1、能力 17、访问 8 被过滤。新增 Codex 工作进程未获费用放行。执行模型仍以实际会话证据为准。

### 首次启动检查

两工作树写集互斥、已预留两个并发名额。两个 CodeBuddy 会话各有独立的就绪标记，终端画面却仍显示目录信任提示。交互界面优先，禁止凭空闲事件假定可以派发。此时原生 worker-list 为空。没有 Dispatch 结算、代码或游戏测试，探针用量和实际账单均未知。

### M4 并行启动与首个审批点

用户确认两处目录信任后，复核各自工作树、就绪回显、独立会话与模型。两次原生 worker-start 在同一批并发执行，退出码均为 0，回执均为 ready，关联工作项 25。两岗实际显示 CodeBuddy hy4flash-free high，费用与用量未取得独立账单。

|任务|Orca 会话|Worker 终端|Dispatch|
|---|---|---|---|
|规则|9696401a-9a72-45dc-b24d-e5cb76ca2114|term_866695ca-3c92-4a54-9949-c8cb1f41abeb|ctx_aaac61b68e05|
|交互|246f98cb-0688-4a07-a6fd-7878cae65d0e|term_9b848dca-71ac-488c-b88d-8d0bea04be56|ctx_2dc64235ddff|

两份任务均已读取，首条内部 task-update 进度命令触发人工确认。两份 Dispatch 保持打开。没有可供主控处理的单次审批标识。此处记录实际启动，不代表已完成实现或通过测试。
