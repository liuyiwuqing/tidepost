# 潮汐邮局 · Tidepost

短局航海解谜。划一次，船滑到障碍前，沿路投递。潮门每个有效航次切换一次。送完所有信后停在灯塔，尝试以最短航次集齐 36 枚邮戳。

## 直接玩 0.1.0

打开随交付提供的 `Tidepost-0.1.0.html`，点击「开始投递」。工作站上的副本位于 `artifacts.local/`，与源码包分开提供。首关先向右划过信封，再向下停在灯塔。鼠标、触摸、屏幕按钮和方向键均可操作，Esc 暂停或继续。

每次有效移动后换潮。涨潮能进 A，退潮能进 B。撞到礁石、岸边或关闭的门不会扣航次。遇到死路可撤销或重来。失败后也能撤回最后一步。按最短航次通关得三枚邮戳，多一次得两枚，其余过关得一枚。邮册只计每关最好成绩。

进度保存在本机当前浏览器。单文件移动、换浏览器、改变网址或端口后可能看不到原进度。需要稳定续玩时使用固定端口的本机预览。若出现「本次进度仅在此页保留」，请留在当前页面继续游玩。

## 从源码运行

本地使用 Node 22.22.0、pnpm 11.0.8。首次运行 pnpm install --frozen-lockfile --ignore-scripts，缓存齐全时加 --offline。固定 TypeScript 7.0.2 和 Vite 8.4.3。安装不执行依赖脚本。

在解压后的项目根目录按顺序执行以下命令。

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm typecheck
pnpm test
pnpm build
pnpm preview --port '4176' --strictPort
```

在这台电脑访问 [本机预览](http://127.0.0.1:4176/)。若已有预览运行，可直接访问。Ctrl+C 停止本次服务。开发热更新用 `pnpm dev`。构建目录的 `dist/index.html` 依赖同一站点的 assets，须通过 HTTP 预览。单文件交付件已内联两份资源，可以直接打开。

## 维护

先读 [接口与存档契约](TECHNICAL-ARCHITECTURE.md) 和 [工程约定](AGENTS.md)。`pnpm typecheck` 分别检查应用和无浏览器依赖的核心。`pnpm test` 覆盖关卡、规则、存档和输入。增加海图要复核最短航程、可达性、存档兼容与选关。详见 [验收](PROJECT-ACCEPTANCE-REPORT.md)、[浏览器证据](qa/WEB-VALIDATION.md)、[路线图](ROADMAP.md)。
