# 版本变更

## 0.2.0 · 2026-12-24 · 三端原生适配与工作室流水线

- 保持 `src/core.ts`、`src/levels.ts`、`src/input.ts` 与存档键 `tidepost.v1` 不变；`src/sea.ts` 增加结构化视口参数（含原生视口偏移/底色与宿主变换恢复，Web 端省略即保持原行为），原生端复用同一绘制。
- 新增平台中立的 `src/native-runtime.ts` 与独立入口 `native/douyin.game.ts`、`native/wechat.game.ts`：安全区画布按钮、触摸滑动、撤销/重来/暂停/邮册/结算、前后台生命周期、`get/setStorageSync`、原创合成音效能力降级、无外部网络。
- 新增 `pnpm build:web`、`pnpm build:douyin`、`pnpm build:wechat` 与三端自包含产物；Web 39,894 B、抖音 72,719 B、微信 72,798 B，均低于 4MB 主包预算。
- 新增 `tests/native.test.mjs` 20 项无浏览器 VM/契约与回归测试，总计 62/62 通过；双端均以最短解复现 12 关 36/36 邮戳并与纯规则存档逐字节一致。
- 新增 `studio.json`、`docs/stages.json`、`tools/qa.mjs`、`tools/release.mjs`，跑通 `pnpm qa`、`pnpm candidate`、`pnpm select 0.2.0`、`pnpm status`，生成 `releases/v0.2.0` 本地候选（未上传、未推送、未打标签）。
- 2026-12-24 双端 IDE 编译与首关模拟器归港已用测试标识实测 PASS（抖音 4.5.7 `testAppId`；微信 2.02.2612112 小游戏测试号副本）；修复原生海图绘制偏移/透明清屏（棋盘视口平移清屏与绘制、`#227B91` 底色、恢复宿主变换、外框后绘）与微信首次无存档误提示「存档损坏」（缺键/空串按新玩家无档处理，真实坏档与存储拒绝降级保留），新增清屏/变换/居中与首次无档 VM 回归测试（原生 20/20），重构建三端并在双端 IDE 重编译复测首关、更新截图；应用 console error/exception 为 0（微信仅 1 条平台基础库 HarmonyOS 提示 warn）。详见 [IDE 实测](qa/IDE-VALIDATION.md)。真机与平台上传仍未执行，等待 Owner 提供正式 AppID 与授权；详见 [0.2.0 验收报告](PROJECT-ACCEPTANCE-REPORT.md)。
- 2026-12-24 经 Owner 授权，源码推送至公开仓库 <https://github.com/liuyiwuqing/tidepost>，0.2.0 Web 构建部署到 GitHub Pages <https://liuyiwuqing.github.io/tidepost/>；ego-browser 实测首关 2 航次归港。平台上传与生产发布仍未执行。

## 0.1.0 · 2026-12-15 · 本地 Web MVP

- 确认《潮汐邮局》首版三章海图、航次换潮、最短解邮戳与本地恢复。
- 冻结共享规则和 Web 交互边界，建立独立项目及验收门槛。
- 交付首页、邮册、12 关、暂停、撤销、重来、成功和失败结算、静音及减弱动态。新增离线单文件交付件。
- 修正失败局重载丢成绩、切关误丢路线、首关偏航提示、横屏控件越界及结算焦点问题。补充真实穿塔和合拢潮门回归关卡。
- 代码版本 69c3424。42 项自动化、生产预览与离线版全关实玩通过。无远端部署或平台发布。
