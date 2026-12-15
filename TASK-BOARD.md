# 研发任务板

Orca Run `run_41b453f9c296` · 工作项 25 · 2026-12-15。主控 Codex。此表记录基线时点，实时进度由工作项及原生任务记录补充。

|工作|前置|负责人和状态|证据|
|---|---|---|---|
|M0 task_1cf460b55e14|无|Codex PASS|原目录为 folder，新仓已注册，历史校准工程独立|
|M1 task_4f4b3bd705f3|M0|Codex PASS|PROJECT-CHARTER、CONTEXT|
|M2 task_72e358aa3fc4|M1|Codex PASS|提交 720943b，产品、海图、交互和契约评审|
|M3 task_56b99f12aec5|M2|Codex 工具自检 PASS|pnpm 11.0.8 固定版本，离线冻结安装、Vite 8.4.3、TS 7.0.2 通过，Node 仅启动，0 项产品测试|
|M4 航海规则和关卡|M3|规则岗初稿已交，待修复|ctx_aaac61b68e05，6eae64e，21/21，失败局存档和海图质量未通过|
|M4 航图与交互|M3|交互岗初稿已交，待修复|ctx_2dc64235ddff，67e281b，13/13，续局保护、首屏、横屏与引导未通过|
|M5 审查与联调|两项 M4|Codex 进行中|首轮审查与复现见 ORCA-RUN.md。修复复验前不合并，统一构建与实玩待执行|
|M6 与 M7|M5|Codex 未开始|签收报告与下一版本路线|

完成后记录每个 Worker 的 ID、Dispatch、实际模型、工作树、基线、修改文件、测试与局限。不能用工作树已创建代替 Worker 已执行。
