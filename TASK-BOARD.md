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
