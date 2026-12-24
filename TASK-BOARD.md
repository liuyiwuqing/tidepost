# 研发任务板

Orca Run `run_41b453f9c296` · 工作项 25 · 2026-12-15。主控 Codex。分派、返工链与原始审查结论见 [研发记录](ORCA-RUN.md)。

|工作|前置|负责人和状态|证据|
|---|---|---|---|
|M0 task_1cf460b55e14|无|Codex PASS|原目录为 folder，新仓已注册，历史校准工程独立|
|M1 task_4f4b3bd705f3|M0|Codex PASS|PROJECT-CHARTER、CONTEXT|
|M2 task_72e358aa3fc4|M1|Codex PASS|提交 720943b，产品、海图、交互和契约评审|
|M3 task_56b99f12aec5|M2|Codex 工具自检 PASS|pnpm 11.0.8 固定版本，离线冻结安装、Vite 8.4.3、TS 7.0.2 通过，Node 仅启动，0 项产品测试|
|M4 航海规则和关卡|M3|交付 PASS|ctx_aaac61b68e05，6eae64e，21/21。存档修复 f55b86e 后 26/26|
|M4 航图与交互|M3|交付 PASS|ctx_2dc64235ddff，67e281b，13/13。续局与横屏修复 8e10c24 后 14/14|
|M5A → M5C|M4A 及分轮审查|规则岗 PASS|f55b86e → e2212da，28/28，已用实图验证 R06 和 R07|
|M5B → M5D|M4B 及分轮审查|交互岗 PASS|8e10c24 → 639fe59，14/14，类型与首关偏航提示修复|
|M5 task_947d4a92e995|两项 M4 和联调修复|Codex PASS|合并 d0f5111、b30ebe2，69c3424 双类型、42/42、生产构建与两种入口 36/36|
|M6 task_511863b972bb|M5|Codex PASS|本机 Web 0.1.0、独立 HTML、README、PROJECT-ACCEPTANCE-REPORT、证据 04db8cf|
|M7 task_b24e85b81fd9|M6 签收 b98a36e|Codex 规划 PASS|[0.2.0 路线](ROADMAP.md) 记录难度、旧档、真机与抖音验证顺序，未启动下版开发|

M4 的首次交付仅代表可审查。两次交接后均由主控发现问题并退回原岗，最终以 M5 集成和浏览器验证为准。

## 0.2.0 · 三端与工作室流水线（2026-12-24）

工作树 `liuyiwuqing/tidepost-release`（分支自 main `f11d967`），Worker `task_91bd194e1d3d` / `ctx_bde79322f761`。

|工作|状态|证据|
|---|---|---|
|官方平台文档复核（2026-12-24）|PASS|抖音开发指南与微信入门/代码包与 `studio-docs` 一致，见 [TECHNICAL-ARCHITECTURE.md](TECHNICAL-ARCHITECTURE.md)|
|共享渲染视口与原生运行时|PASS|`src/sea.ts` 最小扩展、`src/native-runtime.ts`，Web 行为与 `tidepost.v1` 不变|
|抖音/微信独立入口与构建|PASS|`native/*`、`tools/build-native.mjs`；72,719 B / 72,798 B，各 6 文件|
|原生 VM 契约与三端规则一致|PASS|`tests/native.test.mjs` 20 项；`pnpm test` 62/62，双端 12 关 36/36 与清屏/变换/首次无档回归|
|工作室 QA 与本地候选|PASS（本地）|`pnpm qa` 7/7、`pnpm candidate`、`pnpm select 0.2.0`、`pnpm status`；工具 gap 已登记|
|双端 IDE、真机、上传与合规|IDE 测试标识实测 PASS；真机/上传/合规 BLOCKED / NOT STARTED|双端 IDE 编译与首关模拟器归港已实测，海图偏移/透明清屏与微信首次无档提示已修复并复测（[IDE 证据](qa/IDE-VALIDATION.md)）；正式 AppID、真机、上传仍缺 Owner 授权，见 [验收报告](PROJECT-ACCEPTANCE-REPORT.md) 第八节|
