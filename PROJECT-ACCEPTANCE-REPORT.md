# 《潮汐邮局》0.1.0 项目验收报告

2026-12-15　MiniGame Studio　验收负责人 Codex

**本地 Web MVP 通过。** 在生产构建预览和离线 HTML 中分别从首关打到终章，均获得 36/36 枚邮戳。通过严格类型检查和全部 42 项自动化测试。两个独立的 Orca Worker 交付了代码和测试。平台发布、手机真机验证和真实用户留存验证不在本次结论内。

**0.2.0 三端适配与本地候选 PASS（本地自动化与构建）；双端 IDE 编译、首关模拟器归港与两处缺陷修复复验 PASS（测试标识范围）。** 2026-12-24 在本工作树 `liuyiwuqing/tidepost-release` 补齐抖音/微信原生入口与工作室 QA/候选流程，62/62 自动化测试通过（含原生 VM/回归 20 项），`releases/v0.2.0` 为本地候选（修复前生成的不可变归档，摘要绑定校验仍通过）。随后抖音 4.5.7 / 微信 2.02.2612112 在独立副本完成编译与第 1 关 2 航次归港；原生海图绘制偏移/透明清屏与微信首次无档误提示已修复，补回归测试并重新构建、在双端 IDE 复测；正式 AppID、真机、上传与审核仍未执行，详见第八节。

## 一、游戏与交付

玩家驾驶邮船，滑行时沿途派信，遇礁石、海界或关闭的潮门才停下。每走一步，潮门开闭对调。送完信还要停在灯塔上。三章共 12 关，按航次评星，邮册只计各关最好成绩。首页、续局、选关、撤销、暂停、重来、失败补救、通关结算、静音和减弱动态已接通。

- 随附独立文件 `Tidepost-0.1.0.html`，39,442 字节。下载后在浏览器打开，点击「开始投递」。首次向右划，再向下划即可归港。鼠标、方向键及屏幕按钮等效。
- 本地工程在 `/Users/lywq/Personalspace/minigames/projects/game-001-tidepost`。离线文件在该目录的 `artifacts.local/`。源码由 Git 单独归档。离线副本、压缩包和 dist 不纳入 Git 历史。
- Node 22.22.0、pnpm 11.0.8。解压后进入项目目录，执行 `pnpm install --frozen-lockfile --ignore-scripts`、`pnpm typecheck`、`pnpm test`、`pnpm build`、`pnpm preview --port '4176' --strictPort`，本机访问 http://127.0.0.1:4176/ 。不提供公网地址。
- 单文件 SHA-256 为 `a3e211858110f06b1f7bbbf549112efad7cc83d44c875112a26a0bf5f398570e`。离线验收副本与交付件哈希相同。浏览器可能按文件路径区分存档，固定地址更适合长期续玩。

## 二、验收范围与证据

|状态|范围|结论|
|---|---|---|
|PASS · 完成且已验证|本地 Web 生产构建、离线文件、关卡与自动化|12 关可达，最短路线均可复现。成功、失败、重玩和恢复无已知阻断|
|PASS · 完成且已验证|浏览器触控仿真、桌面鼠标和键盘、五种视口|含横竖切换、输入阈值、多指取消、弹层焦点、失焦与降级|
|PASS · 完成且已验证|Orca 原生并行与集成|一个 Run，两个独立 Worker，两个初始 Dispatch 加四次定向跟进，两条业务分支已合入|
|PARTIAL · 已实现但未充分验证|声音、后台恢复、长期稳定性|已验静音、无音频降级、真实浏览器失焦、模拟隐藏、重复重开。未验扬声器听感、系统杀进程和长时间内存稳定性|
|PARTIAL · 待实证|难度与复玩价值|解法及计分成立。未进行目标用户访谈、独立可用性测试或留存分析|
|NOT STARTED · 未执行|抖音与微信各自的原生适配、IDE、真机、外部预览、生产发布|本版止于本机 Web。没有发布、购买素材或接入在线服务|
|BLOCKED · 无可核实数据|精确模型用量和费用|缺少逐次账单，不能确认金额。本地产品签收无未解阻塞|

## 三、设计和架构

立项前检查工作室历史与校准工程，未发现已确定的首款原创方向。按碎片时间轻度解谜玩家的需求选定原创题材。先用 Web 验证手势、关卡和短局复玩。固定小棋盘使用 TypeScript 7.0.2、Canvas 2D、DOM 与 Vite 8.4.3。规则仅处理值与确定性状态，独立检查不含 DOM。界面只负责输入、持久化、声音与渲染。存档键 tidepost.v1，按动作序列重放，保留连续通关记录和静音。无账户、支付、采集、远程字体、第三方美术素材或后台服务。图形采用本地原创 SVG 与 Canvas，音效由 Web Audio 合成。

立项与合同先于实现。决策、风险、路线及测试结论维护在仓库和 Orca 工作项，历史经现有 OpenViking 只读检索补充。每轮仅分发与该岗有关的场景、接口与写入范围。自动归档由既有钩子处理，未直接写记忆接口，未将历史召回当作当前代码验收。

## 四、原生组织与选模

Orca 1.4.310，本地 Run `run_41b453f9c296`，工作项 25。Codex 负责立项、架构、设计冻结、模型与并发选择、差异审核、工程配置、合并和签收。里程碑依次为 M0 环境 task_1cf460b55e14、M1 立项 task_4f4b3bd705f3、M2 契约 task_72e358aa3fc4、M3 基线 task_56b99f12aec5。两项 M4 同时依赖 M3。M5 task_947d4a92e995 等待两岗交付，再经两轮复验。M6 task_511863b972bb 依赖 M5，M7 task_b24e85b81fd9 依赖 M6。

通过 orca-autonomous-team 按岗位筛选执行工具和模型。实时目录共核对 51 个模型。前端优先评估 Trae，26 个候选中不可用 1、能力不符 17、访问不符 8。额外 Codex 进程没有足够费用依据。两个工作区分别核对可用性、实际编码与工具验证、访问与倍率，均选择 CodeBuddy 2.191.3 和 hy4flash-free。策略档 regular，终端回显 high。两岗用同一候选，独立会话并发上限为 2。没有启用自动付费回退。验证范围为同一工具下的双 Worker 协作，跨工具协同与多模型切换未实测。

**实际 Worker**

- TideCore　`term_866695ca-3c92-4a54-9949-c8cb1f41abeb`，分支 `tidepost/core`，工作树 `/Users/lywq/orca/workspaces/game-001-tidepost/tidepost-core`。
- TideWeb　`term_9b848dca-71ac-488c-b88d-8d0bea04be56`，分支 `tidepost/web`，工作树 `/Users/lywq/orca/workspaces/game-001-tidepost/tidepost-web`。

两名 Worker 已在原生系统完成交接。下表每行均为 CodeBuddy / hy4flash-free，后四项沿用原终端和前序 Dispatch。提交由 Codex 在审核相应差异后本地保存。测试列为主控复跑，均退出 0，不同轮次不相加。

|岗位|Task / Dispatch|基线 → 提交|交付与复跑|当轮结论|
|---|---|---|---|---|
|规则 M4A|task_40568339462a / ctx_aaac61b68e05|910e138 → 6eae64e|4 文件，21/21|失败局读档会清空成绩，退回|
|交互 M4B|task_70e5bcb79284 / ctx_2dc64235ddff|910e138 → 67e281b|6 文件，13/13|续局和横屏边界不合格，退回|
|规则 M5A|task_07108ce4affc / ctx_0ee224a47f04|6eae64e → f55b86e|原 4 文件，26/26|失败读档已修复，实图穿塔与停门用例不足|
|交互 M5B|task_20794bc3e553 / ctx_0820c1ce4e5d|67e281b → 8e10c24|除 input.ts 外 5 文件，14/14|续局修复，联调暴露 TS18047 和偏航提示错误|
|规则 M5C|task_66b46b361850 / ctx_042e9077f7b2|f55b86e → e2212da|levels.ts、routes.test.mjs，28/28|实图反例重放通过。9–11 关绕门留作观察|
|交互 M5D|task_d310f74263d7 / ctx_74b6a4929b4d|8e10c24 → 639fe59|index.html、main.ts、sea.ts、style.css，14/14|类型守卫、焦点、提示与布局通过。未验手机端|

**费用**　六次 Dispatch 及主控的输入、输出、缓存 Token 与实际金额均未知。已核实的执行模型目录倍率为 x0.00 credits，缺少结算数据。未把倍率当作零费用账单。实际人工介入包括新仓提交合并授权、两端目录信任与首条内部进度命令确认。终端就绪信号一度早于目录授权。后续应在派发前显示准确的工作树和终端，保留单次权限，不扩大到整个目录树或会话。

## 五、Git 集成与实际文件

新建独立仓库，无远端推送。设计 720943b，共同工程基线 910e138。两树起点一致，完整差异与暂存清单经审查，写集无交叉。合并前保留并校验完整 Git bundle。主线 d9e1753 依次非快进合并规则 d0f5111、Web b30ebe2，无冲突。首次主仓检查暴露父配置引发的 TS5112。仅在新仓引入显式项目配置隔离编译。最终程序提交 `69c3424ef4889bf063e6871df3212350391b0a06`。实测记录 04db8cf，后续仅交付文档。保留两个工作树和分支。

|归属|实际路径|
|---|---|
|规则岗|src/core.ts、src/levels.ts、tests/core.test.mjs、tests/routes.test.mjs|
|交互岗|index.html、src/main.ts、src/sea.ts、src/input.ts、src/style.css、tests/input.test.mjs|
|Codex 工程|.gitignore、package.json、pnpm-lock.yaml、tsconfig.json、tsconfig.core.json、src/README.md、tests/README.md|
|产品与架构|PROJECT-CHARTER.md、PRD.md、GAME-DESIGN.md、CONTEXT.md、TECHNICAL-ARCHITECTURE.md、UI-ART-GUIDELINES.md、ADR/0001-platform.md、ADR/0002-replay.md|
|交付与治理|AGENTS.md、ROADMAP.md、TASK-BOARD.md、RISK-REGISTER.md、ORCA-RUN.md、CHANGELOG.md、README.md、QA-PLAN.md、PROJECT-ACCEPTANCE-REPORT.md|
|实测证据|qa/ROUTE-VERIFICATION.md、qa/WEB-VALIDATION.md、qa/offline-home.png、qa/tide-voyage.png、qa/tide-landscape.png、qa/complete.png|

## 六、主控验证

- 在本机 macOS arm64 上，离线冻结安装、双配置严格类型、42/42 测试与生产构建全部退出 0。16 条规则、12 条海图、14 条输入。独立按层搜索核对 248 个状态的 992 个方向，另按航次核对 2,248 个方向。12 关最短解全部成立，终关 7 步，任一门永久关闭后均无法在 10 步内完成。
- Ego Lite / Chromium 实测首关成功、低分重玩、失败后刷新、保留静音和最好记录、撤销与重来、取消换关、投递多封、经过灯塔不误判、关闭潮门限制及最终邮册。坏档、存储被拒和无音频均可通首关。触摸仿真含阈值、斜划、多指、取消与越界。五视口从 320×568 至 1366×768，含 844×390 短横屏。
- 冷加载五次复测中位 248 ms、最大 271 ms。键盘输入至下一帧 p95 为 13.2 ms，滑行动画帧间隔 p95 为 18 ms。三项资源合计 gzip 13,465 字节。两轮各 30 次重开未发现重复触发，第二轮监听与节点计数稳定。上述数据仅代表本机浏览器。
- 复现记录见 [Web 实测](qa/WEB-VALIDATION.md)、[关卡验算，含剧透](qa/ROUTE-VERIFICATION.md) 与 [Orca 交接记录](ORCA-RUN.md)。截图见 [首页](qa/offline-home.png)、[航图](qa/tide-voyage.png)、[横屏](qa/tide-landscape.png)、[通关](qa/complete.png)。

## 七、遗留与下一版本

第 9 至 11 关可以绕门，第 10、11 关各有四步解。终关确实需要两类门，但中段难度可能回落。下一版优先观察玩家如何理解停港和换潮，再决定调图。先保护旧档重放，补充触控真机、后台切换、短屏可读性和性能证据。抖音原生先以首尾关验证适配成本，微信另行排期。内容扩展以新海图和最短航次挑战为主，不接入付费、账号或统计。具体顺序与退出条件见 [ROADMAP.md](ROADMAP.md)。

## 八、0.2.0 三端与工作室发布流水线（2026-12-24）

本轮由 MiniGame Studio Worker 在独立工作树 `liuyiwuqing/tidepost-release`（分支自 main `f11d967`）完成，不修改 `/Users/lywq/Personalspace/minigames` 根目录共享文件。目标是把已验收的 Web 玩法做成可复用三端样板：纯规则 `src/core.ts` / `src/levels.ts` / `src/input.ts` 零改动，新增平台中立运行时 `src/native-runtime.ts` 与独立入口 `native/douyin.game.ts`、`native/wechat.game.ts`，`src/sea.ts` 只增加结构化视口参数以复用同一原创 Canvas 绘制。存档键 `tidepost.v1` 与编解码契约不变。

开工前按 SOUL 要求复核官方最新文档（2026-12-24）：[抖音开发指南](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/dev-guide/bytedance-mini-game)与[微信入门](https://developers.weixin.qq.com/minigame/dev/guide/develop/start.html)、[代码包](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/code-package.html)确认三文件结构、纯 JS VM 无 DOM/BOM、上屏 Canvas、触控/生命周期/本地存储接口，以及抖音普通包 20MB（分包主包 4MB）、微信总 30M / 主包 4M 的预算；与 `studio-docs` 一致，无冲突。未大范围抄录文档。

|状态|范围|结论与证据|
|---|---|---|
|PASS · 完成且已验证|规则、类型与自动化测试|`pnpm typecheck` 三套严格配置退出 0；`pnpm test` 62/62 通过（原 42 项不变，新增 20 项无浏览器 VM/契约与缺陷回归测试）；双端在模拟宿主中按最短解复现 12 关 36/36 邮戳，并与 `core.ts` 逐字节核对存档|
|PASS · 完成且已验证|三端本地构建与预算|`pnpm build` / `build:web` 39,894 B（3 文件）；`build:douyin` 72,719 B（6 文件）；`build:wechat` 72,798 B（6 文件），均远低于 4MB 保守主包预算；产物无 `window`/`document`、无跨端标记、无远程 URL|
|PASS · 完成且已验证|工作室本地 QA 与候选|`pnpm qa` 7 条命令退出 0；`pnpm candidate` 生成 `releases/v0.2.0`；`pnpm select 0.2.0` 与 `pnpm status` 校验 `qaSha256` / `buildsSha256` / `manifestSha256` 一致；`releases/history.jsonl` 留痕|
|PASS · 测试标识范围已验证|双端 IDE 编译与模拟器首关|抖音 4.5.7 用测试 AppID `testAppId`、微信 2.02.2612112 用工作室唯一小游戏测试号副本，在独立可写副本完成真实编译与首关「向右→向下」2 航次 3 邮戳归港；控制台无 error/warn。测试标识仅写忽略副本，仓库模板仍无正式 AppID。详见 [IDE 实测](qa/IDE-VALIDATION.md)|
|PASS · 已修并验证（模拟器范围）|原生海图绘制与首次空存档提示|根因修复：`src/sea.ts` 支持视口偏移/底色并在渲染后恢复宿主变换，`src/native-runtime.ts` 传入 `(boardLeft, boardTop)` 与 `#227B91` 棋盘底色、清屏限制在棋盘视口并恢复宿主坐标系，`load()` 将缺键/空串按新玩家无档处理。VM 新增双端清屏/变换/标题/底色/居中与首次无档回归（20/20，总计 62/62）。双端 IDE 重新编译复测首关 PASS：标题保留、海图居中、无透明带；微信清空存储后首页无「存档损坏」且未误写默认档；截图与前后对比见 [IDE 实测](qa/IDE-VALIDATION.md)|
|PARTIAL · 已实现但未充分验证|原生交互、安全区、音频与真机画面表现|竖屏 390×844 与横屏 844×390 含安全区插值 VM 断言通过；IDE 模拟器画面对比 PASS；原生听感、真实系统手势边缘、长时运行与设备性能未验|
|PARTIAL · 工具适配|独立项目接入工作室脚本|工作室 `shared-tools/build/release.mjs` 硬编码 `shared-assets` 复制与固定 9 条 QA 命令，独立项目无法直接运行；本仓提供等价 `tools/qa.mjs` 与 `tools/release.mjs`，保持相同的 `output/qa.json`、`candidate.json`、`sizes.json`、`manifest.json` 与 `select/rollback/status/serve` 契约。待工作室根目录统一支持独立项目后再切回共享脚本|
|BLOCKED · 需 Owner 授权|正式 AppID、预览上传与主体合规|缺正式 AppID（微信 `appid: ""`，抖音未设 appid）与账号授权；未扫码、未预览、未上传。恢复条件：Owner 提供正式 AppID 并授权预览/上传与真机验证，另核主体、类目、备案/版号适用性与隐私配置|
|NOT STARTED · 未执行|双端 Android/iPhone 真机、外部预览、审核、灰度、正式发布与线上监控|本轮止于本地模拟宿主与本地候选，无远端推送、无公网部署|

原生端实现要点：触摸滑动复用 `MIN_DRAG_PX=18` 与 `AXIS_RATIO=1.2`，多指取消；画布按钮覆盖首页、邮册、四向、撤销、重来、暂停、静音、结算与换关确认；`onHide` 暂停并销毁音频，`onShow` 重绘但保持暂停直到点「继续」；`getStorageSync/setStorageSync` 坏档与写入拒绝降级；三枚原创 WAV 由 `tools/make-audio.mjs` 合成，音频能力缺失时静默降级；无外部网络与远程资源。原生海图在共享画布内按棋盘视口偏移渲染（底色 `#227B91`、渲染后恢复宿主变换）；首次无存档（含微信缺键空串）按新玩家处理，真实坏档与存储拒绝仍降级。详见 [原生 VM 证据](qa/NATIVE-VALIDATION.md)、[双端 IDE 实测](qa/IDE-VALIDATION.md)、[阶段台账](docs/stages.json) 与 [发布台账](docs/RELEASE.md)。

2026-12-24 双端 IDE 实测与修复复验补充：首次实测中抖音副本使用 `testAppId`、微信副本使用工作室小游戏测试号完成编译与首关；发现两处缺陷——`src/native-runtime.ts` 调用 `sea.render` 未平移到 `(boardLeft, boardTop)` 且 `clearRect` 以 dpr 清掉左上大片区域，导致标题被清、棋盘偏移与透明带（抖音白 / 微信黑）；微信首次无档时 `getStorageSync` 缺键返回空串被 `decode` 判坏档并误提示「存档损坏」。本轮已修复并在双端独立副本重新编译复测：两端清空存储后以点击开始 + 右滑 + 下滑完成首关，`tidepost.v1` 探针均从 `moves:[]` → `["right"]` → `best:[2,…] / active:null`，结算显示 2 航次 3 邮戳，标题完整、海图居中、棋盘深海蓝底、无透明带；微信首页 0/36 且无坏档提示（抖音同样无提示），应用 console error/exception 为 0（微信仅 1 条平台基础库 HarmonyOS 提示 warn）。根因、修复与前后对比见 [IDE 实测](qa/IDE-VALIDATION.md)。正式 AppID、真机、预览上传与审核仍为 BLOCKED/NOT STARTED。
