# 0.2.0 双端 IDE 编译与模拟器实测

2026-12-24 · 工作树 `liuyiwuqing/tidepost-ide`（基线 `6ce25e1`）· 本机 macOS arm64。
两端均在独立可写副本中导入、编译与交互，真实完成第 1 关「向右 → 向下」归港；测试标识边界与仍待 Owner 处理的事项见文末。

## 产物与独立副本

基线复跑（Node 22.22.0、pnpm 11.0.8、TypeScript 7.0.2、esbuild 0.28.2）：

|命令|退出码|关键输出|
|---|---|---|
|`pnpm install --frozen-lockfile --ignore-scripts --offline`|0|`Already up to date`|
|`pnpm typecheck`|0|三套 strict 配置通过|
|`pnpm test`（构建前首次）|1|56/58；`dist/douyin|wechat/game.js` 尚不存在（洁净检出已知行为，见 `qa/CI-VALIDATION.md`）|
|`pnpm build:douyin`|0|`douyin 71402 bytes 6 files`|
|`pnpm build:wechat`|0|`wechat 71481 bytes 6 files`|
|`pnpm build:web`|0|`web 39736 bytes 3 files`|
|`pnpm test`（构建后复跑）|0|58/58|
|`pnpm qa`|0|`Local QA PASS（本地自动化与构建；IDE/真机/发布未验）`|
|`pnpm status`|0|`releases/v0.2.0` 绑定摘要不变|

- 抖音副本：`output/ide/douyin-0.2.0`（gitignore），由 `dist/douyin` 完整复制；仅副本 `project.config.json` 增加 `"appid": "testAppId"`，不在仓库模板中写正式 AppID。
- 微信副本：`output/ide/wechat-0.2.0`（gitignore），由 `dist/wechat` 完整复制；仅副本 `project.config.json` 写入工作室既有测试号副本记录的小游戏测试号 AppID（实际值留在本地忽略副本，不写入仓库模板；`native/wechat/project.config.json` 仍为 `appid: ""`）。IDE 回写只发生在副本（补充编译设置并生成 `project.private.config.json`）。
- 副本 `game.js` 与 `dist` 逐字节一致：抖音 SHA-256 `c7f6e4a93cb858ecb6fdea94fb5549d203470b4983d6bacb72cad48cdff09a64`；微信 `9bcb806d72d78e900c33c1c40468de4e3b537be8d9c3ddbe64190945e01b3636`。仓库 `dist/` 与 `native/` 未被 IDE 写回。
- 新增 `qa/ide-*.png|jpg` 只进入当前 `pnpm qa` 报告截图清单；未改 `tools/qa.mjs`、`tools/release.mjs` 或 `releases/v0.2.0` 归档，`pnpm status` 校验语义不变。

## 抖音开发者工具 4.5.7 · PASS（测试 AppID + 首关模拟器范围）

环境：`douyinide` skill 0.0.1；`check-ide-status` 退出 0（`ideOnline: true`、`loginExpired: false`）；`get-user-appids` 返回空，故用官方示例的测试 AppID 写法 `testAppId`。
窗口：项目 `output/ide/douyin-0.2.0`（绝对路径），类型 `microgame`，窗口 ID `3`，`workbench-lite`。
模拟器：`iPhone 15 Pro` / iOS 15 / `platform: devtools`，窗口 `393×852`，`safeArea` 上 59、下 818，`SDKVersion 4.33.0`，`pixelRatio 3`。

|步骤|命令|退出码|结果与探针|
|---|---|---|---|
|开窗|`douyinide -c codebuddy open-project-window --path "$PWD/output/ide/douyin-0.2.0" --type microgame`|0|`{"ok":true}`；`get-project-windows-info` 返回窗口 3|
|编译|`douyinide -c codebuddy simulator-compile --window-id 3`|0|`{"ok":true}`，无编译错误|
|首页截图|`douyinide -c codebuddy miniapp-image-screenshot --window-id 3 --file-name ...`|0|`786×1704`，`layoutViewport 393×852`，`screenshotScale 2`；[首页](ide-douyin-home.png)|
|原生日志|`douyinide -c codebuddy miniapp-get-console-messages --window-id 3`|0|3 条：info `[TMG] use engine: helium`；verbose 两条 non-passive `touchstart`/`touchmove` 提示；0 error/warn/exception|
|开始投递|`douyinide -c codebuddy miniapp-tap --window-id 3 --x 196 --y 432`|0|按钮中心 CSS (196,432)（首页截图 `(393,864)` ÷ 2）；`miniapp-execute-js` 读取 `tt.getStorageSync('tidepost.v1')` 为 `active:{"level":0,"moves":[]}`|
|向右投递|`douyinide -c codebuddy miniapp-swipe --window-id 3 --start-x 120 --start-y 280 --end-x 300 --end-y 280`|0|2 点轨迹；探针变为 `active:{"level":0,"moves":["right"]}`；[游戏内](ide-douyin-play.png)|
|完成归港|`douyinide -c codebuddy miniapp-tap --window-id 3 --x 243 --y 781`|0|点击屏幕 `↓` 按钮（CSS 中心约 (243,781)，对应截图 `(486,1562)`）；探针 `best:[2,0,…]`、`active:null`；[通关](ide-douyin-win.png) 显示「投递完成 ✦✦✦ 2 航次 · 最短 2 · 累计 3/36」|

观察：第一次 `miniapp-swipe` 右滑正常投递并清空提示；随后向下滑 `(200,200)→(200,420)` 退出码 0，但探针仍为 `moves:["right"]` 且截图逐字节相同，改用屏幕 `↓` 按钮完成归港。是否为 CLI/模拟器竖向轨迹差异未定位，不影响首关完成结论。

## 微信开发者工具 2.02.2612112 · PASS（小游戏测试号副本 + 首关模拟器范围）

环境：`wechatide` skill 0.4.2（`versionRelation: equal`，`loginExpired: false`）；`-c codebuddy` 会话已授权。
窗口：项目 `output/ide/wechat-0.2.0`，`project_import` 退出 0（`alreadyImported: false`），`open_project_window` 退出 0（`winId: "s0"`），`simulator_refresh` 退出 0。
模拟器：`iPhone 12/13 (Pro)` / `platform: devtools`，窗口 `390×844`，`safeArea` 上 47、下 810，`SDKVersion 3.18.3`，`pixelRatio 3`。截图经工具优化为 `360×778` JPEG（quality 75）。

|步骤|命令|退出码|结果与探针|
|---|---|---|---|
|导入/开窗/刷新|`wechatide -c codebuddy project_import/open_project_window/simulator_refresh --project "$P"`|0|成功，窗口 `s0`；刷新触发编译，运行由截图、触控与探针证明|
|首页截图|`wechatide -c codebuddy simulator_screenshot --project "$P" --path ... --quality 75`|0|`360×778`；[首页](ide-wechat-home.jpg)|
|原生日志|`wechatide -c codebuddy get_simulator_console --project "$P" --command "grep -n ."`|0|仅 `[info] Wechat Lib:3.18.3, 2026.12.23 17:30:42` 与 `[Driver.game]` 调试回显；`grep -iE 'error|warn|exception'` 返回空字符串，无错误/告警|
|开始投递|`wechatide -c codebuddy automation_game_action --project "$P" --action tap --coordinate-space image --image-width 360 --image-height 778 --x 180 --y 395 --wait 0.4`|0|工具换算并记录 `Driver.game.tap {"x":195,"y":429}`；`automation_evaluate` 读 `wx.getStorageSync('tidepost.v1')` 为 `active:{"level":0,"moves":[]}`|
|向右投递|`wechatide -c codebuddy automation_game_action --project "$P" --action swipe --coordinate-space image --image-width 360 --image-height 778 --start-x 110 --start-y 180 --end-x 290 --end-y 180 --duration 200 --wait 0.2`|0|驱动日志 `swipe {"startX":119,"startY":195,"endX":314,"endY":195}`；探针变为 `moves:["right"]`；[游戏内](ide-wechat-play.jpg)|
|向下归港|`wechatide -c codebuddy automation_game_action --project "$P" --action swipe --coordinate-space image --image-width 360 --image-height 778 --start-x 180 --start-y 180 --end-x 180 --end-y 360 --duration 200 --wait 0.2`|0|驱动日志 `swipe {"startX":195,"startY":195,"endX":195,"endY":391}`；探针 `best:[2,0,…]`、`active:null`；[通关](ide-wechat-win.jpg) 显示「投递完成 ✦✦✦ 2 航次 · 最短 2 · 累计 3/36」|

首次打开微信模拟器（无存档键）时首页显示「存档损坏，已恢复为初始进度」，随后自动写入默认档并正常投递/通关；`getStorageSync` 缺键返回空串被当成坏档，属首次提示文案缺陷，不影响本局流程。

## 实测发现（未改玩法/渲染源码，留待后续修复）

1. **原生海图绘制偏移与透明清屏（双端共有，影响画面）**：进入关卡后，顶部标题/副标题被清掉，海图在画布左上偏移，原棋盘区域留下大块透明区（抖音模拟器显示白色，微信模拟器显示黑色）；底部提示与操作按钮、结算弹层位置正常。实证见 [抖音游戏内](ide-douyin-play.png)、[抖音通关](ide-douyin-win.png)、[微信游戏内](ide-wechat-play.jpg)、[微信通关](ide-wechat-win.jpg)。
   源码定位：`src/native-runtime.ts` 的 `draw()` 先整屏绘制标题并在 `(L.boardLeft, L.boardTop)` 画棋盘外框，随后直接 `sea.render(...)`；`sea` 视口宽高为 `L.boardW × L.boardH`、`dpr = L.dpr`，`sea.render` 在 `0,0` 处以 dpr 变换执行 `clearRect(0,0,boardW,boardH)` 并在 0 基准的局部视口内居中绘制，没有平移到 `(L.boardLeft, L.boardTop)`。因此 `clearRect` 以设备像素清掉左上 `2*boardW × 2*boardH`（393×852 下约 `738×1142`）区域，海图也缺少棋盘偏移。VM 测试只记录调用序列，未覆盖实际合成像素，故未拦截；本次按任务范围只验证、未改渲染逻辑。
2. **微信首次无档提示**：缺键空串触发「存档损坏」提示并重写默认档；后续存档读写与通关正常。
3. **抖音第二次竖向滑动未触发位移**：右滑成功后再执行 `miniapp-swipe` 向下，命令退出 0 但状态与截图未变；改用屏幕 `↓` 按钮完成。微信同序列双向滑动均成功。

## 分层状态与未覆盖项

|项|抖音|微信|
|---|---|---|
|IDE 编译与模拟器运行|PASS（测试 AppID `testAppId`）|PASS（小游戏测试号副本）|
|模拟器首关「向右 → 向下」归港|PASS（点击开始 + 右滑 + 点击 ↓ 按钮；2 航次 3 邮戳）|PASS（点击开始 + 右滑 + 下滑；2 航次 3 邮戳）|
|控制台 error/warn|0|0|
|原生画面呈现|PARTIAL（海图偏移/透明清屏缺陷）|PARTIAL（同左，另有首次坏档提示）|
|真机 Android/iPhone、正式 AppID、预览/上传、审核|BLOCKED / NOT STARTED|BLOCKED / NOT STARTED|

未覆盖：正式 AppID 导入与主体/类目核对、扫码预览、上传提审与发布、Android/iPhone 真机、音频真实解码与听感、前后台切换/恢复真机行为、第 2–12 关与邮册/暂停/静音/重来等全量交互、横竖屏切换、低版本 IDE 与基础库兼容。恢复条件：Owner 提供正式抖音 AppID（及微信正式账号如需替换测试号）并授权账号操作后，再执行预览/上传与真机验收；原生绘制偏移与微信首次坏档提示需另开修复任务回归。

## 提交与远端 CI

- 证据提交 `6ec8042`（`docs: 记录双端 IDE 编译与首关模拟器实测`）已推送到 `origin main`。
- 远端 GitHub Actions run [`51512137444`](https://github.com/liuyiwuqing/tidepost/actions/runs/51512137444) job `verify` success（23 秒）：安装、类型检查、三端构建、58/58 单测、16/16 原生 VM、`Local QA PASS` 全部通过。
