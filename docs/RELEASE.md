# 发布台账

|版本|状态|提交/标签|说明|
|---|---|---|---|
|0.1.0|本地 Web MVP 签收|`69c3424`，无远端|36/36 邮戳，42/42 测试，离线单文件；无平台发布|
|0.2.0|本地候选 + GitHub Pages 公网预览 + 双端 IDE 测试标识实测（缺陷已修复复测）|`0691ec6`（源码 main，后续 `fe33e17` 为缺陷修复提交）；`gh-pages` 部署提交 `3f77bd1`，无标签|`releases/v0.2.0` 含 Web/抖音/微信三端与本地 QA 报告（修复前生成的不可变归档，摘要绑定校验仍通过）；`pnpm select 0.2.0` 与 `pnpm status` 校验通过；Web 构建已部署 <https://liuyiwuqing.github.io/tidepost/> 并实测首关通关；双端 IDE 以测试标识实测编译与首关归港，海图偏移/透明清屏与微信首次无档误提示已修复复测（见 [IDE 实测](../qa/IDE-VALIDATION.md)）|

## 本地候选流程

在项目根执行 `pnpm qa && pnpm candidate && pnpm select 0.2.0 && pnpm status`。`pnpm serve` 仅在本机 127.0.0.1 提供候选 Web 目录；`pnpm rollback <已选旧版本>` 仅在存在历史选择时允许切换。`releases/history.jsonl` 记录每次 select/rollback 与摘要绑定。重复执行 `pnpm candidate` 对同一版本报 EEXIST，不会覆盖已验归档。

## 平台阶段

|阶段|Web|抖音|微信|
|---|---|---|---|
|本地测试与构建|PASS|PASS|PASS|
|IDE 编译|不适用|PASS（测试 AppID `testAppId`；首关模拟器归港；两处缺陷已修复复测）|PASS（小游戏测试号副本；首关模拟器归港；两处缺陷已修复复测）|
|真机|PARTIAL（0.1.0 仿真）|BLOCKED|BLOCKED|
|预览与上传|PASS（GitHub Pages 公网预览，2026-12-24）|BLOCKED|BLOCKED|
|审核、灰度、正式版|NOT STARTED|NOT STARTED|NOT STARTED|

IDE 实测与缺陷修复（2026-12-24）：抖音开发者工具 4.5.7 与微信开发者工具 2.02.2612112 均在独立可写副本中完成编译，真实点击开始后双端均用右滑 + 下滑完成第 1 关「向右→向下」2 航次归港并获 3 枚邮戳；抖音控制台 0 error/warn/exception，微信应用 error/exception 为 0（仅 1 条平台基础库 HarmonyOS 提示 warn）。测试 AppID 仅写入忽略副本，仓库模板未写正式 AppID。前次发现的两处缺陷已修复并回归：原生海图绘制按 `(boardLeft, boardTop)` 平移清屏与绘制、填充 `#227B91` 棋盘底色并恢复宿主变换，标题完整、海图居中无透明带；首次无存档（含微信缺键空串）按新玩家处理，不再误报「存档损坏」，真实坏档与存储拒绝降级保留。新增 4 项 VM 回归测试（原生 20/20、总计 62/62），三端重构建（Web 39,894 B / 抖音 72,719 B / 微信 72,798 B），双端独立副本重新编译复测首关并更新截图。完整命令、退出码、探针、修复前后对比与截图见 [IDE 实测](../qa/IDE-VALIDATION.md)。

恢复条件：Owner 提供正式 AppID 与账号授权，完成真机、预览与上传验收，并核对主体、类目、备案/版号适用性、隐私与内容权利。源码 main 已推送到公开仓库 `liuyiwuqing/tidepost`；平台侧仍未上传、未发布，未创建版本标签。

## CI 自动化

2026-12-24 接入 GitHub Actions `.github/workflows/ci.yml`：`push` `main` 与 `pull_request` 触发，`ubuntu-latest`，Node 22.22.0 + pnpm 11.0.8，`contents: read`、15 分钟超时与 pnpm 缓存；执行 `pnpm install --frozen-lockfile --ignore-scripts`、`pnpm typecheck`、三端构建、`pnpm test`、`pnpm test:native`、`pnpm qa`。`tools/qa.mjs` 不依赖浏览器；`tests/native.test.mjs` 会比对 `dist/douyin` 与 `dist/wechat` 产物，因此洁净检出时 CI 先完成三端构建再跑 `pnpm test`。

首次真实运行：run [`51509378335`](https://github.com/liuyiwuqing/tidepost/actions/runs/51509378335)，提交 `dd8e35b`（`main`），job `verify` success（22 秒，全部步骤成功；58/58 与 16/16 通过，`Local QA PASS`）。CI 只复验本地自动化与三端构建，不代表真机/上传/审核解阻；IDE 编译与模拟器实测另见 [IDE 实测](../qa/IDE-VALIDATION.md)。详见 [CI 验证记录](../qa/CI-VALIDATION.md)。

缺陷修复提交复验（2026-12-24）：推送 `fe33e17` 后 run [`51514446267`](https://github.com/liuyiwuqing/tidepost/actions/runs/51514446267) job `verify` success（22 秒）：三端构建（Web 39,894 B / 抖音 72,719 B / 微信 72,798 B）、`pnpm test` 62/62、`pnpm test:native` 20/20、`pnpm qa`（`Local QA PASS`）全部通过。CI 只复验本地自动化与三端构建，不代表真机/上传/审核解阻；IDE 复测见 [IDE 实测](../qa/IDE-VALIDATION.md)。

## 工具差异

工作室共享 `release.mjs` 面向根目录 `projects/game-*` 布局，硬编码复制 `shared-assets` 与固定 9 条 QA 命令；独立项目由 `tools/qa.mjs` 与 `tools/release.mjs` 提供等价本地适配。详见 [原生 VM 证据](../qa/NATIVE-VALIDATION.md) 与 [验收报告](../PROJECT-ACCEPTANCE-REPORT.md) 第八节。
