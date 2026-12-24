# 发布台账

|版本|状态|提交/标签|说明|
|---|---|---|---|
|0.1.0|本地 Web MVP 签收|`69c3424`，无远端|36/36 邮戳，42/42 测试，离线单文件；无平台发布|
|0.2.0|本地候选 + GitHub Pages 公网预览|`0691ec6`（源码 main）；`gh-pages` 部署提交 `3f77bd1`，无标签|`releases/v0.2.0` 含 Web/抖音/微信三端与本地 QA 报告；`pnpm select 0.2.0` 与 `pnpm status` 校验通过；Web 构建已部署 <https://liuyiwuqing.github.io/tidepost/> 并实测首关通关|

## 本地候选流程

在项目根执行 `pnpm qa && pnpm candidate && pnpm select 0.2.0 && pnpm status`。`pnpm serve` 仅在本机 127.0.0.1 提供候选 Web 目录；`pnpm rollback <已选旧版本>` 仅在存在历史选择时允许切换。`releases/history.jsonl` 记录每次 select/rollback 与摘要绑定。重复执行 `pnpm candidate` 对同一版本报 EEXIST，不会覆盖已验归档。

## 平台阶段

|阶段|Web|抖音|微信|
|---|---|---|---|
|本地测试与构建|PASS|PASS|PASS|
|IDE 编译|不适用|BLOCKED|BLOCKED|
|真机|PARTIAL（0.1.0 仿真）|BLOCKED|BLOCKED|
|预览与上传|PASS（GitHub Pages 公网预览，2026-12-24）|BLOCKED|BLOCKED|
|审核、灰度、正式版|NOT STARTED|NOT STARTED|NOT STARTED|

恢复条件：Owner 提供正式 AppID 与账号授权，导入产物可写副本完成 IDE 与真机验收，并核对主体、类目、备案/版号适用性、隐私与内容权利。源码 main 已推送到公开仓库 `liuyiwuqing/tidepost`；平台侧仍未上传、未发布，未创建版本标签。

## CI 自动化

2026-12-24 接入 GitHub Actions `.github/workflows/ci.yml`：`push` `main` 与 `pull_request` 触发，`ubuntu-latest`，Node 22.22.0 + pnpm 11.0.8，`contents: read`、15 分钟超时与 pnpm 缓存；执行 `pnpm install --frozen-lockfile --ignore-scripts`、`pnpm typecheck`、三端构建、`pnpm test`、`pnpm test:native`、`pnpm qa`。`tools/qa.mjs` 不依赖浏览器；`tests/native.test.mjs` 会比对 `dist/douyin` 与 `dist/wechat` 产物，因此洁净检出时 CI 先完成三端构建再跑 `pnpm test`。

首次真实运行：run [`51509378335`](https://github.com/liuyiwuqing/tidepost/actions/runs/51509378335)，提交 `dd8e35b`（`main`），job `verify` success（22 秒，全部步骤成功；58/58 与 16/16 通过，`Local QA PASS`）。CI 只复验本地自动化与三端构建，不代表 IDE/真机/上传解阻。详见 [CI 验证记录](../qa/CI-VALIDATION.md)。

## 工具差异

工作室共享 `release.mjs` 面向根目录 `projects/game-*` 布局，硬编码复制 `shared-assets` 与固定 9 条 QA 命令；独立项目由 `tools/qa.mjs` 与 `tools/release.mjs` 提供等价本地适配。详见 [原生 VM 证据](../qa/NATIVE-VALIDATION.md) 与 [验收报告](../PROJECT-ACCEPTANCE-REPORT.md) 第八节。
