# Tidepost · 接口冻结 v1

## 边界

TypeScript 严格模式，Vite 构建 Web，Node 原生测试。公共规则只读输入并返回新值，不读取时钟、随机数、文件、DOM 或平台对象。Web 使用语义 HTML 操作区与 Canvas 2D 海图，声音通过本机合成。场景不实现判胜、步数、潮门或存档校验。分支集成前若需改签名，先向 Codex 提出。公共类型均具名导出。源码相对导入带 .ts 扩展名，只用可擦除 TS 语法。

## 规则端 src/core.ts

以下为边界声明，具体实现归规则岗。所有数组和记录按不可变值处理。数组下标即关卡编号，从 0 起；展示时加 1。位置为从 0 起的行优先格号。rows 各行由 . 水、# 礁、S 出生、M 浮标、H 灯塔、A 涨门、B 退门组成。remaining 是尚未送达的格号。

```ts
export type Dir = 'up' | 'right' | 'down' | 'left'
export type Level = { name: string, rows: string[], par: number, limit: number }
export type State = {
  level: number, boat: number, remaining: number[], tide: 'high' | 'low',
  moves: Dir[], phase: 'playing' | 'won' | 'lost', stamps: number
}
export type Save = { v: 1, best: number[], active: State | null, muted: boolean }
export const levels: Level[]
export function start(level: number): State
export function move(s: State, d: Dir): State
export function undo(s: State): State
export function unlocked(save: Save): number
export function record(save: Save, s: State | null): Save
export function encode(save: Save): string
export function decode(raw: string | null): { save: Save, damaged: boolean }
```

- levels 长度 12，可拆至 src/levels.ts 再由 core 导出。非法关卡抛 RangeError。move 阻挡、非法方向或终局时返回原对象。undo 初始或胜局返回原对象，其他移除末步并重放。stamps 是本局已得数，仅 won 非零。
- best 长度 12，每项 0 表未过，否则为史上最少航次。unlocked 返回可玩最大下标（0 到 11）。record 只接收解锁关的局面，锁定关原样返回。只在胜利更新最优，胜利时 active 置空；负局和进行中保存局面。传 null 清除续局，保留成绩与声音。UI 持有胜利展示局面。邮册显示最佳航次和邮戳时使用核心额外导出函数 **stampsFor(level: number, moves: number): number**，0 步返回 0。
- 存储键 tidepost.v1。encode 序列化 v、best、muted、active，active 仅存 level 和 moves。decode(null) 返回默认无损档，全部 0、无局、静音关闭。坏 JSON、未知版本或结构错误返回默认档且 damaged 为真。校验 best 长度、整数、连续通关、上下限，续局不得锁关、超限、含无效步、胜局或终局后续步。拒绝异常时不能抛出。存储内容不可信，绝不作为 HTML 注入。存储拒绝由 Web 兜底。

## Web 端 index.html、src/main.ts、src/sea.ts、src/style.css

main 唯一引用 core，管理首页、邮册、游戏、暂停、结算及声音。sea 仅画图，可 import type，参数由 Web 岗定义。规则返回位移后立即 record 并尝试保存，表现层只插值旧船位到新船位。动画中拒绝重复输入，失焦取消指针、结束动画并暂停。音频仅在首次主动操作后初始化。静音使用不可变更新 Save 的 muted，再 encode。进入新关、重来、撤销、换关和声音变化即时持久化。监听器只绑定一次，离开场景停止绘制，后台停音。

## 并行契约测试与集成

规则岗独占 tests/core.test.mjs、tests/routes.test.mjs，使用 node --experimental-strip-types --test。交互岗独占 tests/input.test.mjs 与 src/input.ts，抽取可独立验证的手势识别，不复制规则或创建伪核心。两端先跑各自测试。集成后统一检查类型、冷启动、主流程、存档、反复重玩与生产资源。任何改变契约的修复两端一起回归。

## 平台资料

已查阅 [Vite 指南](https://vite.dev/guide/)、[Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events)、[Web 本地存储](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) 与 [抖音小游戏开发指南](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/dev-guide/bytedance-mini-game)。原生端需另建画布、输入、生命周期、存储和音频适配；Web 结果不外推。

## 0.2.0 原生边界（v1 契约不变）

2026-12-24 复核官方最新文档：抖音[开发指南](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/dev-guide/bytedance-mini-game)确认 `game.js`/`game.json`/`project.config.json` 三文件、纯 JS VM 无 DOM/BOM、首个 `tt.createCanvas` 上屏、`tt.onTouch*`、`tt.get/setStorageSync`、普通包 20MB / 分包主包 4MB；微信[入门](https://developers.weixin.qq.com/minigame/dev/guide/develop/start.html)与[代码包](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/code-package.html)确认 `wx.createCanvas`、触控事件、总 30M / 主包 4M、无 AppID 可用测试号体验但不能上传。与 `studio-docs` 记录一致，无冲突。

- **共享层**：`src/core.ts`、`src/levels.ts`、`src/input.ts` 零改动；`src/sea.ts` 仅将画布与视口类型放宽为结构化的 `SeaCanvas` / `SeaViewport`，Web 端省略 viewport 时行为与 0.1.0 一致，原生端传入显式 `width/height/dpr` 且关闭 `ResizeObserver`。
- **原生运行时 `src/native-runtime.ts`**：平台中立，绝不出现 `window`/`document`/`tt`/`wx` 标识符。`mount<T>(host, info, point)` 接收宿主接口与触摸坐标映射；`adaptContext` 补齐宿主可能缺失的 `ellipse`、`setLineDash`、`setTransform`，保证三端复用同一海图绘制。事件驱动重绘，无持续帧循环。
- **平台入口**：`native/douyin.game.ts` 仅引用全局 `tt` 并映射 `screenX/screenY`；`native/wechat.game.ts` 仅引用全局 `wx` 并映射 `clientX/clientY`。`tools/build-native.mjs` 以 esbuild 输出 `platform: neutral, format: iife, target: es2018` 单文件，并校验产物不含跨端与 DOM/BOM 标记或远程 URL。
- **原生交互与存档**：手势阈值沿用 `MIN_DRAG_PX=18`、`AXIS_RATIO=1.2`，多指取消；画布按钮覆盖首页/邮册/方向/撤销/重来/暂停/结算/确认，命中区按 `safeArea` 布局。存档沿用 `tidepost.v1` 与 `decode/encode`，坏档恢复、写入拒绝均静默降级；`onHide` 暂停并销毁音频，`onShow` 重绘但不自动恢复操作。音频优先 `createInnerAudioContext` 播放 `native-assets/*.wav`，缺失或失败静默降级。
- **构建与候选**：`vite.config.mjs` 与 `tools/build-web.mjs` 将 Web 输出至 `dist/web` 并写 `output/web.json`；`tools/qa.mjs` 与 `tools/release.mjs` 沿用工作室报告与候选绑定结构，但命令清单按独立项目实际能力裁剪且不复制 studio `shared-assets`。`node shared-tools/build/release.mjs` 在独立项目上会因缺少 `shared-assets` 和固定 9 条命令而失败，故本仓提供等价本地适配并在报告中登记该 gap。
