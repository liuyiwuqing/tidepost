# 潮汐邮局 · Tidepost

[![CI](https://github.com/liuyiwuqing/tidepost/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/liuyiwuqing/tidepost/actions/workflows/ci.yml)

短局航海解谜。划一次，船滑到障碍前，沿路投递。潮门每个有效航次切换一次。送完所有信后停在灯塔，尝试以最短航次集齐 36 枚邮戳。

## 在线试玩

- GitHub Pages 公网地址：<https://liuyiwuqing.github.io/tidepost/>（公开仓库 <https://github.com/liuyiwuqing/tidepost>）。2026-12-24 由 0.2.0 已选候选 Web 构建经 QA 哈希校验后部署到 `gh-pages`；ego-browser 实测首页、开始投递、第 1 关向右→向下 2 航次归港并获 3 枚邮戳。
- 回滚/重发：在项目根执行 `node ../../shared-tools/build/deploy.mjs --repo liuyiwuqing/tidepost rollback --sha <gh-pages 已验提交>`；重新部署用 `node ../../shared-tools/build/deploy.mjs --repo liuyiwuqing/tidepost --version 0.2.0`。

## 三端与版本

- **0.1.0 本地 Web MVP**：[项目验收报告](PROJECT-ACCEPTANCE-REPORT.md)、[浏览器证据](qa/WEB-VALIDATION.md)、随附离线单文件 `Tidepost-0.1.0.html`。Web 行为与存档契约 `tidepost.v1` 保持不变。
- **0.2.0 三端与工作室流水线**：保留 `src/core.ts` / `src/levels.ts` 纯规则，新增共享原生运行时 `src/native-runtime.ts` 与抖音/微信独立入口，从同一份源码导出 `dist/web`、`dist/douyin`、`dist/wechat`。本地自动化 62/62（含原生 VM/回归 20 项）与三端构建 PASS；双端 IDE 编译与首关模拟器归港已用测试标识实测 PASS，原生海图绘制偏移/透明清屏与微信首次无档误提示已修复并复测（[IDE 证据](qa/IDE-VALIDATION.md)），正式 AppID、真机与上传仍待 Owner。

## 从源码运行

本地使用 Node 22.22.0、pnpm 11.0.8。固定 TypeScript 7.0.2、Vite 8.4.3、esbuild 0.28.2。安装不执行依赖脚本。

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm typecheck
pnpm test
pnpm build
pnpm preview --port '4176' --strictPort
```

在这台电脑访问 [本机预览](http://127.0.0.1:4176/)。首关先向右划过信封，再向下停在灯塔。鼠标、触摸、屏幕按钮和方向键均可操作，Esc 暂停或继续。

## 三端导出与本地候选

```sh
pnpm build:web       # dist/web，生成 output/web.json
pnpm build:douyin    # dist/douyin，纯 tt.* IIFE + 配置 + 3 枚原创合成 WAV
pnpm build:wechat    # dist/wechat，纯 wx.* IIFE + 配置 + 3 枚原创合成 WAV
pnpm test:native     # 无浏览器 VM 契约测试（已包含在 pnpm test 中）
pnpm qa              # 本地 7 条命令与三端清单、源码哈希核对
pnpm candidate       # 生成 releases/v0.2.0 本地候选（不上传、不推送、不打标签）
pnpm select 0.2.0    # 选择候选并写入 bindings 与历史
pnpm status          # 重新校验当前指针指向的归档
pnpm serve           # 仅本机提供候选 Web 目录
```

`dist/douyin` 与 `dist/wechat` 均为自包含目录，可直接导入对应开发者工具的**可写副本**：抖音 72,719 B、微信 72,798 B（各 6 文件，远低于 4MB 主包保守预算）；Web 39,894 B（3 文件）。两端 `project.config.json` 均未设置正式 AppID（微信 `appid: ""`），等待 Owner 提供正式 AppID；2026-12-24 已仅在忽略副本中写入 `testAppId` / 工作室小游戏测试号完成双端 IDE 编译与首关「向右→向下」归港；原生海图绘制偏移/透明清屏与微信首次无档误提示已修复，新增 VM 回归测试并在双端 IDE 重新编译、复测首关与更新截图（[IDE 实测](qa/IDE-VALIDATION.md)），未上传，正式 AppID 与真机仍待办。原生端无外部网络与远程资源，所有图形为原创 Canvas 矢量绘制，音效由 `tools/make-audio.mjs` 本地合成。

原生操作：触摸滑动或屏幕方向键移动，底部按钮提供撤销、重来、暂停、声音开关，弹层与邮册同样使用画布按钮；安全区通过 `safeArea` 适配；`onHide` 暂停并销毁音频，`onShow` 重绘但保持暂停直到点「继续」，不自动恢复操作。存档键仍为 `tidepost.v1`，使用 `getStorageSync` / `setStorageSync`；首次无存档（含微信缺键返回空串）按新玩家处理，不误报坏档，真实坏档与存储拒绝均降级不抛错。

## 维护

先读 [接口与存档契约 v1/v1.1](TECHNICAL-ARCHITECTURE.md)、[工作室阶段台账](docs/stages.json)、[发布台账](docs/RELEASE.md) 和 [工程约定](AGENTS.md)。`pnpm typecheck` 分别检查 Web、纯核心与无 DOM 原生三套严格配置。变更三端共享行为时同时跑 `pnpm qa` 与 `pnpm test:native`；详见 [0.2.0 验收报告](PROJECT-ACCEPTANCE-REPORT.md)、[原生 VM 证据](qa/NATIVE-VALIDATION.md)、[双端 IDE 实测](qa/IDE-VALIDATION.md)、[CI 验证记录](qa/CI-VALIDATION.md)、[路线图](ROADMAP.md)。

远端 CI（`.github/workflows/ci.yml`）在 push `main` 与 `pull_request` 上执行类型检查、三端构建、`pnpm test`、`pnpm test:native` 与 `pnpm qa`。
