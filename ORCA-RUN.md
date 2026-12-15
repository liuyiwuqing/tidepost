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

### M5 首轮审查 · 暂不合并

用户分别确认后，两岗按原分派完成交接。两个原生任务已结算。Codex 核对未跟踪清单、全部文件内容、暂存差异及空白检查。没有越界文件或外部资源。仅在各自本地分支保留初稿，两个写集没有交集。

|分支及初稿|实际新增文件|Codex 独立复跑|
|---|---|---|
|tidepost/core 6eae64e|src/core.ts、src/levels.ts、tests/core.test.mjs、tests/routes.test.mjs|Node 22.22.0，node --experimental-strip-types --test tests/core.test.mjs tests/routes.test.mjs，21/21，退出 0。两源文件严格 ES2022 无 DOM 类型检查通过|
|tidepost/web 67e281b|index.html、src/main.ts、src/sea.ts、src/input.ts、src/style.css、tests/input.test.mjs|node --experimental-strip-types --test tests/input.test.mjs，13/13，退出 0。仅输入和绘图两模块分项严格类型检查通过|

1. 阻断项。先将首关右下胜局记入最好成绩并设静音，再记录右左右左右负局。encode 后 decode 得 damaged=true，最好 2 变 0，静音丢失。合法负局应能读回和撤销，拒绝胜局或终局后多走的步。Web 同时须恢复失败结算。邮册选关从 album 进入，不能以 game 场景判断是否提示放弃续局。
2. 主控按航次数枚举可达状态。初稿最短步为 2、4、3、4、4、3、3、3、3、4、5、7。第 7 至 9 关均可右下左，11 关为 7 行 6 列。第 5 关右左下右右上下能实际末步获胜，替换不可能的首关合成测试。校准中后段解法、形状和潮门的必要性。
3. Ego Lite 隔离渲染原 HTML 和样式，未加载游戏脚本。390×844 主操作止于约 237px，邮戳遮灯塔，截图在工作项 e305。844×390 游戏布局的方向下键底边约 508px，重来底边 564px。320×568 页面高 576px。其他问题包括首关第二步缺少方向提示、动画期间撤销、背景暂停后音频恢复以及末关重复入口。修复后仍需用集成构建实玩。
4. 两个目录于 21:20 分别用 team.py pick --live 核实原会话 hy4flash-free，regular，coding 和 tools 可用，费率为 0.0 credits multiplier，配额和实际账单未知。复用原 Dispatch 的独立会话做一次定向返工。保留同一接口和原写集，不修改工程配置、审批或权限。
