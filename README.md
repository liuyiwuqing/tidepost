# 潮汐邮局 · Tidepost

短局航海解谜。划一次，船滑到障碍前，沿路投递。潮门每个有效航次切换一次。送完所有信后停在灯塔，尝试以最短航次集齐 36 枚邮戳。

## 本机工程

本地使用 Node 22.22.0、pnpm 11.0.8。首次运行 pnpm install --frozen-lockfile --ignore-scripts，缓存齐全时加 --offline。固定 TypeScript 7.0.2 和 Vite 8.4.3。安装不执行依赖脚本。

## 合入规则与交互后

- pnpm dev 启动开发服务，按终端的本机地址访问。
- pnpm test 运行规则、海图解法与输入测试。pnpm typecheck 做严格类型检查。
- pnpm build 生成 dist，pnpm preview 启动本机生产预览。请使用同一地址和端口验证续局，不要直接打开磁盘 HTML。
- 鼠标或手指在海图上划动，也可使用方向键和屏幕按钮。Esc 暂停或继续。
- 起始基线只提供工具链和产品设计。以 TASK-BOARD.md 和后续验收报告为准，禁止将工具自检算作游戏通过。
