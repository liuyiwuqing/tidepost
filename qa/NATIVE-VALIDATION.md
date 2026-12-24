# 0.2.0 原生 VM 与本地构建证据

2026-12-24 · 工作树 `liuyiwuqing/tidepost-release` · 模拟宿主，非 IDE/真机。

## 官方资料复核

同日查阅抖音[开发指南](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/dev-guide/bytedance-mini-game)、微信[入门](https://developers.weixin.qq.com/minigame/dev/guide/develop/start.html)与[代码包](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/code-package.html)：三文件入口、纯 JS VM 无 DOM/BOM、Canvas 2D 与触控/生命周期/本地存储接口、抖音普通包 20MB（分包主包 4MB）、微信总 30M / 主包 4M。与 `studio-docs` 一致，未发现口径冲突；未操作平台后台、未登录账号。

## 命令与退出码

|命令|退出码|关键输出|
|---|---|---|
|`pnpm typecheck`|0|`tsconfig.json`、`tsconfig.core.json`、`tsconfig.native.json` 三套 strict 全过|
|`pnpm test`|0|58/58（原有 42 + 原生 16）|
|`pnpm test:native`|0|16/16（双端各 8 项）|
|`pnpm build`|0|`web 39736 bytes 3 files`|
|`pnpm build:web`|0|同上，写 `output/web.json`|
|`pnpm build:douyin`|0|`douyin 71402 bytes 6 files`|
|`pnpm build:wechat`|0|`wechat 71481 bytes 6 files`|
|`pnpm qa`|0|`Local QA PASS（本地自动化与构建；IDE/真机/发布未验）`|
|`pnpm candidate`|0|`verified local candidate`，写 `releases/v0.2.0`|
|`pnpm select 0.2.0`|0|指针与 `releases/history.jsonl` 一致|
|`pnpm status`|0|输出 `version: "0.2.0"` 与 `qaPath` / `qaSha256` / `buildsSha256` / `manifestSha256` 绑定，与 `pnpm select 0.2.0` 一致|

## 产物清单

|端|文件|字节|边界|
|---|---|---|---|
|Web|`index.html` + 2 assets|39,736|相对路径 `./assets/...`，可经 HTTP 预览|
|抖音|`game.js`、`game.json`、`project.config.json`、3 WAV|71,402|仅 `tt.*`，无 `wx`/`window`/`document`/远程 URL，无 appid 字段|
|微信|同上|71,481|仅 `wx.*`，`compileType: "game"`、`appid: ""`，待 Owner 提供正式 AppID 或测试号|

## 模拟宿主覆盖

`tests/native.test.mjs` 使用 esbuild 在内存编译两份入口，并断言与 `dist/<target>/game.js` 逐字节一致；在 `node:vm` 中注入最小 `tt` / `wx` 宿主（Canvas 2D 记录、触摸事件、存储 Map、音频上下文、安全区尺寸），不依赖浏览器。

- 绘制：首页、海图、HUD、按钮、结算与暂停覆盖；`ellipse`/`setLineDash`/`setTransform` 兼容补齐；竖屏 390×844（top 47 / bottom 34 刘海）与横屏 844×390（left 47 / right 20 / top 8 / bottom 21）安全区边界断言。
- 输入：屏幕四向按钮、滑动 ≥18px 生效、短划/斜划取消、多指取消、按钮命中、暂停/确认弹层阻断棋盘输入。
- 流程：首关三邮戳、方向键等效、撤销、重来确认（取消/确定）、暂停/继续、静音、邮册、首页、失败后撤销补救。
- 存档：有效档续玩、坏档恢复并重写默认档、`setStorageSync` 拒绝后仍可本局游玩、`getStorageSync` 拒绝降级。
- 生命周期与音频：`onHide` 暂停并销毁音频且拒绝输入、`onShow` 重绘并保持暂停、无音频上下文/音频错误静默降级、无 2D 上下文安全退出、`onError` 提示。
- 规则一致：双端按 BFS 最短解逐关通关 12 关，累计 36/36 邮戳，每步与 `core.ts` 的 `encode(record(...))` 逐字节一致。

## 分层状态

|端|本地测试|本地构建|IDE 编译|真机|上传/发布|
|---|---|---|---|---|---|
|Web|PASS（0.1.0 浏览器实玩 + 0.2.0 回归）|PASS|不适用|PARTIAL（0.1.0 仿真，0.2.0 未重测真机）|NOT STARTED|
|抖音|PASS（模拟宿主 8/8）|PASS|PASS（测试 AppID `testAppId`；首关模拟器归港；[IDE 实测](IDE-VALIDATION.md)）|BLOCKED|BLOCKED|
|微信|PASS（模拟宿主 8/8）|PASS|PASS（小游戏测试号副本；首关模拟器归港；[IDE 实测](IDE-VALIDATION.md)）|BLOCKED|BLOCKED|

2026-12-24 更新：双端已在独立可写副本完成 IDE 编译、首关「向右→向下」归港与控制台无 error/warn 验证，同时发现原生海图绘制偏移/透明清屏画面缺陷与微信首次无档误提示，详见 [IDE 实测](IDE-VALIDATION.md)。模拟宿主结果不得外推为真机；IDE 结果仅限测试标识与模拟器范围。

BLOCKED 恢复条件：Owner 提供正式 AppID 与账号授权，完成预览/上传，再分别做 Android 与 iPhone 真机；复核主体、类目、备案/版号适用性与隐私配置。原生画面缺陷应先修复并在 IDE 回归。

## 工作室工具 gap

`studio-docs/RELEASE-DEPLOYMENT.md` 中的 `node shared-tools/build/release.mjs` 适用于根目录 `projects/game-*` 布局：会复制 `shared-assets/v1.json` 与三张固定素材，并强校验固定 9 条含 `pnpm lint`、`pnpm format`、`pnpm browser` 的 QA 命令。独立项目既无 `shared-assets` 也未引入 Biome/Playwright，因此本仓提供 `tools/qa.mjs` 与 `tools/release.mjs` 做最小适配，保持报告字段、候选目录、绑定摘要与 `select/rollback/status/serve` 语义一致；该适配为本地实现，不代表共享脚本已修改。