# 潮汐邮局 · 工程约定

本地独立项目，Codex 为唯一负责人。遵守全局约束和收到的 Orca 任务。只读任务明确只读，开发任务仅限简报写集，不查看其他会话或访问旧项目，不递归调度。发现冲突停下向主控报告。

先读简报点名的规范与 TECHNICAL-ARCHITECTURE.md。规则和 Web 共享同一份导出契约。严格 TypeScript，不用 any 或绕过诊断，不引入未经复核的依赖。先为公开行为写测试并保留失败反馈，再实现和回归。不得从视觉层导入业务到核心。只使用原创或附完整许可证的本地素材。

规则岗限定 src/core.ts、src/levels.ts、tests/core.test.mjs、tests/routes.test.mjs。交互岗限定 index.html、src/main.ts、src/sea.ts、src/input.ts、src/style.css、tests/input.test.mjs。测试使用 Node 内置断言并保留 .ts 导入后缀。配套工程、契约、依赖锁、决策记录、合并与验收归主控管理。禁止跨树修改、提交、删除、重置、推送和发布。经用户授权的新仓本地提交与合并由主控统一处理。

回报包含 Worker、Task、Dispatch、实际模型、路径、基线、写集、命令与退出码、失败与未验范围。可靠用量缺失写未知。原生 worker_done 仅说明交接完成，不能代替主控验收。
