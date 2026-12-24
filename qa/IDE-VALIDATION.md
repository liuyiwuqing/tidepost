# 0.2.0 双端 IDE 编译、模拟器实测与缺陷修复复验

2026-12-24 · 工作树 `liuyiwuqing/tidepost-ide`（基线 `94fef76`）· 本机 macOS arm64。
两端均在独立可写副本中导入、编译与交互，真实完成第 1 关「向右 → 向下」归港；本轮修复前次实测发现的原生海图绘制偏移/透明清屏与微信首次无档误提示两处缺陷，并重新构建、复测与补回归测试。测试标识边界与仍待 Owner 处理的事项见文末。

## 缺陷修复与回归

### 1. 原生海图绘制偏移与透明清屏（双端共有）

- **根因**：`src/native-runtime.ts` 的 `draw()` 在同一张画布上以 `dpr` 变换绘制标题与界面，随后直接 `sea.render(...)`；`sea` 的视口为 `L.boardW × L.boardH`、`dpr = L.dpr`，但 `render` 用 `setTransform(dpr,0,0,dpr,0,0)` 把变换重置到画布原点，再执行 `clearRect(0,0,boardW,boardH)`。于是清屏以设备像素擦掉左上 `boardW*dpr × boardH*dpr` 区域（390×844 下约 `732×1150`），覆盖了棋盘上方的标题/副标题；海图按 0 基准局部坐标绘制而缺少 `(boardLeft, boardTop)` 平移，落在左上角；清屏后视口内没有不透明底色，空余区域透出模拟器背景（抖音白、微信黑）。棋盘外框也在 `sea.render` 之前绘制，内半边被清屏擦除。
- **修复**：
  - `src/sea.ts`：`SeaViewport` 增加可选 `offsetX` / `offsetY`、`background`；`render` 把变换设为 `(dpr, 0, 0, dpr, offsetX*dpr, offsetY*dpr)`，仅清屏自身视口；传入 `background` 时在清屏后填充视口底色；整个渲染用 `save` / `restore` 隔离，不泄漏宿主坐标系与样式。Web 端省略这些可选参数，仍为原点清屏、无底色填充，画面与行为不变。
  - `src/native-runtime.ts`：原生海图视口传入 `offsetX: boardLeft`、`offsetY: boardTop` 与 `background: DEEP`（与 Web `.sea-wrap` 深海蓝一致）；`sea.render` 后恢复宿主 `dpr` 变换并补画棋盘外框；`adaptContext` 的 `setTransform` 兼容实现补齐平移与 `save` / `restore` 栈。
- **回归测试**：`tests/native.test.mjs` 新增双端各 1 项「海图清屏与变换落在棋盘内，标题保留且海图居中」，覆盖竖屏 390×844 与横屏 844×390，断言清屏矩阵/dpr/区域仅覆盖棋盘视口、清屏不覆盖标题设备坐标、海图图纸居中、棋盘视口有 `#227B91` 不透明底色、提示文字位于棋盘下方且宿主变换已恢复。旧源码复跑该 4 个新增用例全部失败，修复后通过。
- **修复前后对比**：

  |端|修复前（`6ec8042`）|修复后（本次）|
  |---|---|---|
  |抖音|[旧游戏内](https://github.com/liuyiwuqing/tidepost/blob/6ec8042/qa/ide-douyin-play.png)、[旧通关](https://github.com/liuyiwuqing/tidepost/blob/6ec8042/qa/ide-douyin-win.png)：标题被清、海图左上偏移、白色透明带|[游戏内](ide-douyin-play.png)、[通关](ide-douyin-win.png)：标题完整、海图居中、棋盘为深海蓝底、外框完整|
  |微信|[旧游戏内](https://github.com/liuyiwuqing/tidepost/blob/6ec8042/qa/ide-wechat-play.jpg)、[旧通关](https://github.com/liuyiwuqing/tidepost/blob/6ec8042/qa/ide-wechat-win.jpg)：同左，透明带呈黑色|[游戏内](ide-wechat-play.jpg)、[通关](ide-wechat-win.jpg)：同左，无黑带|

### 2. 微信首次无存档误提示「存档损坏」

- **根因**：`src/native-runtime.ts` 的 `load()` 直接把 `host.getStorageSync('tidepost.v1')` 交给 `decode`。微信首次无键时返回空串 `''`（实测抖音 `removeStorageSync` 后 `getStorageSync` 亦返回空串），`decode('')` 的 `JSON.parse` 抛错被判为真实坏档，首页显示「存档损坏，已恢复为初始进度」并重写默认档。
- **修复**：`NativeHost.getStorageSync` 返回类型放宽为 `string | null | undefined`；`load()` 将空值（`''`/`null`/`undefined`）统一按 `decode(null)` 的新玩家无档处理，不提示坏档、不写回；非空坏串仍由 `decode` 返回 `damaged=true` 并恢复/重写默认档，`getStorageSync`/`setStorageSync` 抛错仍维持既有降级提示。存档键与 `tidepost.v1` 编解码契约不变。
- **回归测试**：双端各新增 1 项「首次无存档或空串不提示坏档，真实坏档仍恢复」，覆盖缺键、空串、真实坏档三类，旧源码复跑失败，修复后通过。
- **模拟器复验**：微信副本用 `automation_evaluate` 执行 `wx.removeStorageSync('tidepost.v1')` 后确认 `getStorageSync('tidepost.v1') === ''` 且 `keys: []`，再 `simulator_refresh`；探针仍为空串（未误写默认档），[首页](ide-wechat-home.jpg)显示「邮戳 0/36 · 三章 12 关」且无任何「存档损坏」文案。抖音清空后重开窗口同样无坏档提示，[首页](ide-douyin-home.png)为全新进度。

## 产物与独立副本

复跑环境：Node 22.22.0、pnpm 11.0.8、TypeScript 7.0.2、esbuild 0.28.2。

|命令|退出码|关键输出|
|---|---|---|
|`pnpm typecheck`|0|三套 strict 配置通过|
|`pnpm build:web`|0|`web 39894 bytes 3 files`|
|`pnpm build:douyin`|0|`douyin 72719 bytes 6 files`|
|`pnpm build:wechat`|0|`wechat 72798 bytes 6 files`|
|`pnpm test`（构建后）|0|`62/62`（原 42 + 原生 20）|
|`pnpm test:native`|0|`20/20`（双端各 10 项）|
|`pnpm qa`|0|`Local QA PASS（本地自动化与构建；IDE/真机/发布未验）`|
|`pnpm status`|0|`releases/v0.2.0` 归档绑定校验不变（归档为修复前生成的不可变本地候选）|

- 抖音副本：`output/ide/douyin-0.2.0`（gitignore），复制 `dist/douyin`；副本 `project.config.json` 仅保留验证用 `"appid": "testAppId"`，仓库模板未写正式 AppID。
- 微信副本：`output/ide/wechat-0.2.0`（gitignore），复制 `dist/wechat`；副本 `project.config.json` 写入工作室既有小游戏测试号副本记录（实际值留在本地忽略副本，不写入仓库模板；`native/wechat/project.config.json` 仍为 `appid: ""`）。IDE 回写只发生在副本。
- 副本 `game.js` 与 `dist` 逐字节一致：抖音 SHA-256 `d68ffbe066ede2f3332a8186ed1766a300200087e9f18c5e4c3d6a9a29af8641`；微信 `f136172d3cb67eeaa760115195be345a82e1a28dffff36d7c91c15397fe1de91`。仓库 `dist/` 与 `native/` 未被 IDE 写回。
- `qa/ide-*.png|jpg` 已更新为修复后画面并进入 `pnpm qa` 报告截图清单；未改 `tools/qa.mjs`、`tools/release.mjs` 或 `releases/v0.2.0` 归档，`pnpm status` 校验语义不变。

## 抖音开发者工具 4.5.7 · PASS（测试 AppID + 首关模拟器范围）

环境：`douyinide` skill 0.0.1；`check-ide-status` 退出 0（`ideOnline: true`、`loginExpired: false`）；账号 `get-user-appids` 返回空，故用官方示例的测试 AppID 写法 `testAppId`。
窗口：项目 `output/ide/douyin-0.2.0`（绝对路径），类型 `microgame`；为加载新包清空存储后关闭旧窗口 3 并重开为窗口 ID `4`，`workbench-lite`。
模拟器：`iPhone 15 Pro` / iOS 15 / `platform: devtools`，窗口 `393×852`，`safeArea` 上 59、下 818，`SDKVersion 4.33.0`，`pixelRatio 3`。

|步骤|命令|退出码|结果与探针|
|---|---|---|---|
|清空存档|`miniapp-execute-js --window-id 3 --js "tt.removeStorageSync('tidepost.v1')"`|0|`getStorageSync` 返回 `""`（`typeof string`）；重开窗口后仍为空|
|重开/编译|`close-project-window` → `open-project-window --path "$PWD/output/ide/douyin-0.2.0" --type microgame`；`simulator-compile --window-id 4`|0|`{"ok":true}`，新窗口 4，无编译错误|
|首页截图|`miniapp-image-screenshot --window-id 4 --file-name ...`|0|`786×1704`，`layoutViewport 393×852`，`screenshotScale 2`；[首页](ide-douyin-home.png)无坏档提示|
|开始投递|`miniapp-tap --window-id 4 --x 196 --y 432`|0|按钮中心 CSS (196,432)；探针 `best:[0,…]`、`active:{"level":0,"moves":[]}`|
|向右投递|`miniapp-swipe --window-id 4 --start-x 120 --start-y 280 --end-x 300 --end-y 280`|0|2 点轨迹；探针变为 `active:{"level":0,"moves":["right"]}`；[游戏内](ide-douyin-play.png)标题完整、海图居中|
|向下归港|`miniapp-swipe --window-id 4 --start-x 196 --start-y 320 --end-x 196 --end-y 480`|0|2 点竖向轨迹生效；探针 `best:[2,0,…]`、`active:null`；[通关](ide-douyin-win.png)显示「投递完成 ✦✦✦ 2 航次 · 最短 2 · 累计 3/36」|
|原生日志|`miniapp-get-console-messages --window-id 4`|0|3 条：1 info `[TMG] use engine: helium`，2 verbose non-passive `touchstart`/`touchmove`；0 error/warn/exception|

说明：上次用 `(200,200)→(200,420)` 竖向滑动未触发位移；本次改用 `(196,320)→(196,480)` 后 2 点竖向轨迹成功归港，无需改用按钮。

## 微信开发者工具 2.02.2612112 · PASS（小游戏测试号副本 + 首关模拟器范围）

环境：`wechatide` skill 0.4.2（`loginExpired: false`）；`-c codebuddy` 会话已授权。`project_list` 显示副本已导入，`compileType: "game"`。
窗口：项目 `output/ide/wechat-0.2.0`，`open_project_window` 返回 `winId: "s0"`，`simulator_refresh` 退出 0 触发编译与重载。
模拟器：`iPhone 12/13 (Pro)` / `platform: devtools`，窗口 `390×844`，`safeArea` 上 47、下 810，`SDKVersion 3.18.3`，`pixelRatio 3`。截图经工具优化为 `360×778` JPEG（quality 75）。

|步骤|命令|退出码|结果与探针|
|---|---|---|---|
|清空存储/刷新|`automation_evaluate` 执行 `wx.removeStorageSync('tidepost.v1')`；`simulator_refresh --project "$P"`|0|删除后及刷新后均 `raw: ""`、`keys: []`（未误写默认档）|
|首页截图|`simulator_screenshot --project "$P" --path ... --quality 75`|0|`360×778`；[首页](ide-wechat-home.jpg)显示「邮戳 0/36 · 三章 12 关」，无「存档损坏」提示|
|开始投递|`automation_game_action --project "$P" --action tap --coordinate-space image --image-width 360 --image-height 778 --x 180 --y 383 --wait 0.5`|0|驱动日志 `Driver.game.tap {"x":195,"y":415}`；探针 `active:{"level":0,"moves":[]}`|
|向右投递|`automation_game_action ... --action swipe --start-x 110 --start-y 330 --end-x 280 --end-y 330 --duration 200 --wait 0.3`|0|驱动日志 `swipe {"startX":119,"startY":358,"endX":303,"endY":358}`；探针 `moves:["right"]`；[游戏内](ide-wechat-play.jpg)标题完整、海图居中、无黑带|
|向下归港|`automation_game_action ... --action swipe --start-x 180 --start-y 300 --end-x 180 --end-y 460 --duration 200 --wait 0.5`|0|驱动日志 `swipe {"startX":195,"startY":325,"endX":195,"endY":499}`；探针 `best:[2,0,…]`、`active:null`；[通关](ide-wechat-win.jpg)显示「投递完成 ✦✦✦ 2 航次 · 最短 2 · 累计 3/36」|
|原生日志|`get_simulator_console --project "$P" --command "grep -n ."`|0|1 info `Wechat Lib:3.18.3`、1 条平台框架 `[warn]`（基础库 3.7.0 起支持 HarmonyOS 的官方提示，非应用告警）、若干 `Driver.game` 调试回显；应用 `error`/`exception` 为 0|

## 实测结论与分层状态

|项|抖音|微信|
|---|---|---|
|IDE 编译与模拟器运行|PASS（测试 AppID `testAppId`）|PASS（小游戏测试号副本）|
|模拟器首关「向右 → 向下」归港|PASS（点击开始 + 右滑 + 下滑；2 航次 3 邮戳）|PASS（点击开始 + 右滑 + 下滑；2 航次 3 邮戳）|
|原生画面呈现|PASS（标题、棋盘底色、海图居中与外框正常；模拟器范围）|PASS（同左；模拟器范围）|
|首次无存档提示|PASS（全新进度无坏档提示；清空后重开）|PASS（空串无「存档损坏」；未误写默认档）|
|应用 error / exception|0|0（仅 1 条平台基础库 HarmonyOS 提示 warn）|
|真机 Android/iPhone、正式 AppID、预览/上传、审核|BLOCKED / NOT STARTED|BLOCKED / NOT STARTED|

未覆盖：正式 AppID 导入与主体/类目核对、扫码预览、上传提审与发布、Android/iPhone 真机、音频真实解码与听感、前后台切换/恢复真机行为、第 2–12 关与邮册/暂停/静音/重来等全量交互、横竖屏切换、低版本 IDE 与基础库兼容。恢复条件：Owner 提供正式抖音 AppID（及微信正式账号如需替换测试号）并授权账号操作后，再执行预览/上传与真机验收。

## 提交与远端 CI

- 前序证据提交 `6ec8042`（`docs: 记录双端 IDE 编译与首关模拟器实测`）与 `94fef76`（`docs: 补充 IDE 证据提交的 CI 复验记录`）已推送到 `origin main`。
- 本次修复提交 `fe33e17`（`fix: 修复原生海图绘制偏移与微信首次无档误提示`）已推送到 `origin main`（`94fef76..fe33e17`）。
- 远端 GitHub Actions run [`51514446267`](https://github.com/liuyiwuqing/tidepost/actions/runs/51514446267) job `verify` success（22 秒）：`Typecheck`、`Build Web`（`web 39894 bytes 3 files`）、`Build Douyin`（`douyin 72719 bytes 6 files`）、`Build WeChat`（`wechat 72798 bytes 6 files`）、`Unit tests` 62/62、`Native VM tests` 20/20、`Local QA`（`Local QA PASS`）全部通过。
