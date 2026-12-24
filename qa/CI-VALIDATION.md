# CI 验证记录

2026-12-24 · 仓库 `liuyiwuqing/tidepost` · 远端 GitHub Actions 实跑 + 本地洁净克隆复跑。

## 工作流

- 文件：`.github/workflows/ci.yml`（`name: CI`）
- 触发：`push` 到 `main`、`pull_request`
- 运行器：`ubuntu-latest`；权限 `contents: read`；超时 15 分钟；按 ref 并发取消旧运行；`actions/setup-node@v4` 启用 pnpm 缓存
- 工具链：Node 22.22.0、pnpm 11.0.8；安装命令 `pnpm install --frozen-lockfile --ignore-scripts`
- 步骤：`pnpm typecheck` → `pnpm build:web` → `pnpm build:douyin` → `pnpm build:wechat` → `pnpm test` → `pnpm test:native` → `pnpm qa`
- 顺序说明：`tools/qa.mjs` 只运行 Node/构建命令并核对清单，不依赖浏览器；但 `tests/native.test.mjs` 首条用例会核对 `dist/douyin` 与 `dist/wechat` 产物与源码编译逐字节一致，洁净检出时需先完成三端构建再跑 `pnpm test`，未改测试或构建逻辑。

## 远端实跑

|项目|结果|
|---|---|
|运行链接|<https://github.com/liuyiwuqing/tidepost/actions/runs/51509378335>|
|提交|`dd8e35b`（`ci: 接入 GitHub Actions 类型检查、测试、三端构建与 QA`，`main`）|
|事件/分支|`push` / `main`|
|总耗时|29 秒（04:28:51Z–04:29:20Z）|
|Job `verify`|success，22 秒（04:28:57Z–04:29:19Z）|

`verify` 全部步骤 success，关键输出：

- `Install dependencies`：`Done in 714ms using pnpm v11.0.8`
- `Typecheck`：三套严格配置通过
- `Build Web` / `Build Douyin` / `Build WeChat`：`web 39736 bytes 3 files`、`douyin 71402 bytes 6 files`、`wechat 71481 bytes 6 files`
- `Unit tests`：`# tests 58`、`# pass 58`
- `Native VM tests`：`# tests 16`、`# pass 16`
- `Local QA`：`Local QA PASS（本地自动化与构建；IDE/真机/发布未验）`

注：runner 对 `actions/checkout@v4`、`actions/setup-node@v4`、`pnpm/action-setup@v4` 给出 Node.js 20 弃用警告并强制以 Node 24 运行，均为 success，不影响结果；后续可择机升级 action 主版本。

## 本地洁净克隆复跑

在临时克隆（基线 `689b8c0` + 本工作流，Node v22.22.0 / pnpm 11.0.8）删除 `node_modules`、`dist`、`output` 后按 CI 顺序复跑：

|命令|退出码|关键输出|
|---|---|---|
|`pnpm install --frozen-lockfile --ignore-scripts`|0|`Done using pnpm v11.0.8`|
|`pnpm typecheck`|0|三套 strict 通过|
|`pnpm build:web`|0|`web 39736 bytes 3 files`|
|`pnpm build:douyin`|0|`douyin 71402 bytes 6 files`|
|`pnpm build:wechat`|0|`wechat 71481 bytes 6 files`|
|`pnpm test`|0|58/58|
|`pnpm test:native`|0|16/16|
|`pnpm qa`|0|`Local QA PASS`|

未先构建时，洁净克隆直接执行 `pnpm test` 会因缺少 `dist/douyin/game.js` 与 `dist/wechat/game.js` 出现 2 项失败；CI 已按上述顺序规避。

## 未验范围

- `pull_request` 触发尚未实测，本次仅验证 `main` push。
- CI 仅覆盖本地自动化与三端构建；真机、上传/审核等平台阻塞不变；IDE 编译与模拟器首关已另行实测，见 [IDE 实测](IDE-VALIDATION.md)。

## IDE 证据提交 CI 复验

2026-12-24 推送双端 IDE 实测证据与文档（`6ec8042`，`docs: 记录双端 IDE 编译与首关模拟器实测`）后再次触发 `main` CI：

|项目|结果|
|---|---|
|运行链接|<https://github.com/liuyiwuqing/tidepost/actions/runs/51512137444>|
|提交|`6ec8042`（`main`）|
|事件/分支|`push` / `main`|
|Job `verify`|success，23 秒（04:48:31Z–04:48:54Z）|

全部步骤 success：`Install dependencies`、`Typecheck`、`Build Web`、`Build Douyin`、`Build WeChat`、`Unit tests`（58/58）、`Native VM tests`（16/16）、`Local QA`（`Local QA PASS`）。新增 `qa/IDE-VALIDATION.md` 与 `qa/ide-*.png|jpg` 未改 `tools/qa.mjs` / `tools/release.mjs` 校验规则，CI 仅覆盖本地自动化与三端构建；IDE 实测见 [IDE 实测](IDE-VALIDATION.md)。


## 缺陷修复提交 CI 复验

2026-12-24 推送修复提交 `fe33e17`（`fix: 修复原生海图绘制偏移与微信首次无档误提示`）后再次触发 `main` CI：

|项目|结果|
|---|---|
|运行链接|<https://github.com/liuyiwuqing/tidepost/actions/runs/51514446267>|
|提交|`fe33e17`（`main`）|
|事件/分支|`push` / `main`|
|Job `verify`|success，22 秒（05:04:39Z–05:05:01Z）|

全部步骤 success：`Install dependencies`、`Typecheck`、`Build Web`（`web 39894 bytes 3 files`）、`Build Douyin`（`douyin 72719 bytes 6 files`）、`Build WeChat`（`wechat 72798 bytes 6 files`）、`Unit tests`（62/62）、`Native VM tests`（20/20）、`Local QA`（`Local QA PASS`）。本次新增 4 项 VM 回归测试与双端 IDE 复测证据，见 [IDE 实测](IDE-VALIDATION.md)；CI 仅覆盖本地自动化与三端构建，正式 AppID、真机、上传与审核仍待 Owner。
