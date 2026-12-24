// 仅绘制海图：不判断胜负、步数、潮门或存档，只把传入的数据画成原创矢量画面。
export type Tide = 'high' | 'low'

export type SeaModel = {
  rows: string[]
  boat: number
  boatFrom: number
  progress: number
  remaining: number[]
  tide: Tide
  shake: boolean
  reducedMotion: boolean
}

export type SeaController = {
  resize: () => void
  render: (model: SeaModel | null) => void
  destroy: () => void
}

// 最小 2D 上下文与画布契约：Web 的 HTMLCanvasElement 与原生小游戏画布均可满足。
export type SeaCtx = {
  fillStyle: string | object
  strokeStyle: string | object
  lineWidth: number
  lineCap: string
  font: string
  textAlign: string
  textBaseline: string
  setTransform: (a: number, b: number, c: number, d: number, e: number, f: number) => void
  clearRect: (x: number, y: number, w: number, h: number) => void
  fillRect: (x: number, y: number, w: number, h: number) => void
  strokeRect: (x: number, y: number, w: number, h: number) => void
  beginPath: () => void
  closePath: () => void
  moveTo: (x: number, y: number) => void
  lineTo: (x: number, y: number) => void
  quadraticCurveTo: (cpx: number, cpy: number, x: number, y: number) => void
  ellipse: (x: number, y: number, rx: number, ry: number, rot: number, start: number, end: number) => void
  arc: (x: number, y: number, r: number, start: number, end: number) => void
  fill: () => void
  stroke: () => void
  save: () => void
  restore: () => void
  translate: (x: number, y: number) => void
  setLineDash: (segments: number[]) => void
  fillText: (text: string, x: number, y: number, maxWidth?: number) => void
}

export type SeaCanvas = {
  width: number
  height: number
  clientWidth?: number
  clientHeight?: number
  getContext: (kind: '2d') => SeaCtx | null
}

// 原生端传入显式视口；Web 端省略时保持原有 clientWidth/devicePixelRatio 行为。
// offsetX/offsetY 指向共享画布中的目标区域（CSS 像素），background 为清屏后的不透明底色。
export type SeaViewport = {
  width: () => number
  height: () => number
  dpr: () => number
  offsetX?: () => number
  offsetY?: () => number
  background?: () => string
  observeResize?: boolean
}

type Box = { x: number, y: number, w: number, h: number, cell: number, cols: number, rows: number }

const PAPER = '#FFF6DF'
const INK = '#12384A'
const SHALLOW = '#83DCD0'
const DEEP = '#227B91'
const RED = '#AF382B'
const YELLOW = '#FFD169'
const FOAM = '#F4FFFB'

export function createSea(canvas: SeaCanvas, viewport?: SeaViewport): SeaController {
  const maybeCtx = canvas.getContext('2d')
  if (maybeCtx === null) {
    return { resize: () => {}, render: () => {}, destroy: () => {} }
  }
  const ctx = maybeCtx
  let observer: { observe: (target: unknown) => void, disconnect: () => void } | null = null
  let last: SeaModel | null = null
  let dpr = 1

  function metrics(model: SeaModel): Box {
    const cssW = viewport?.width() ?? canvas.clientWidth ?? 320
    const cssH = viewport?.height() ?? canvas.clientHeight ?? 320
    const cols = model.rows[0]?.length ?? 1
    const rows = model.rows.length
    const pad = Math.max(8, Math.min(cssW, cssH) * 0.06)
    const cell = Math.max(1, Math.min((cssW - pad * 2) / cols, (cssH - pad * 2) / rows))
    const w = cell * cols
    const h = cell * rows
    return { x: (cssW - w) / 2, y: (cssH - h) / 2, w, h, cell, cols, rows }
  }

  function center(box: Box, index: number): { x: number, y: number } {
    const col = index % box.cols
    const row = Math.floor(index / box.cols)
    return { x: box.x + (col + 0.5) * box.cell, y: box.y + (row + 0.5) * box.cell }
  }

  function resize(): void {
    dpr = Math.min(2, Math.max(1, viewport?.dpr() ?? 1))
    const cssW = viewport?.width() ?? canvas.clientWidth ?? 320
    const cssH = viewport?.height() ?? canvas.clientHeight ?? 320
    const w = Math.max(1, Math.round(cssW * dpr))
    const h = Math.max(1, Math.round(cssH * dpr))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    if (last) render(last)
  }

  function render(model: SeaModel | null): void {
    last = model
    const cssW = viewport?.width() ?? canvas.clientWidth ?? 320
    const cssH = viewport?.height() ?? canvas.clientHeight ?? 320
    const offsetX = viewport?.offsetX?.() ?? 0
    const offsetY = viewport?.offsetY?.() ?? 0
    // 保存宿主变换：原生端与界面共用一张画布，渲染后必须恢复到宿主坐标系。
    ctx.save()
    ctx.setTransform(dpr, 0, 0, dpr, offsetX * dpr, offsetY * dpr)
    ctx.clearRect(0, 0, cssW, cssH)
    const background = viewport?.background?.()
    if (background) {
      ctx.fillStyle = background
      ctx.fillRect(0, 0, cssW, cssH)
    }
    if (!model || model.rows.length === 0) {
      ctx.restore()
      return
    }

    const box = metrics(model)
    const s = box.cell
    drawPaper(box)
    drawWater(box)
    drawGrid(box)

    for (let i = 0; i < model.rows.length * box.cols; i += 1) {
      const ch = model.rows[Math.floor(i / box.cols)]?.[i % box.cols] ?? '.'
      const p = center(box, i)
      if (ch === '#') drawReef(p.x, p.y, s)
      else if (ch === 'H') drawLighthouse(p.x, p.y, s)
      else if (ch === 'S') drawDock(p.x, p.y, s)
      else if (ch === 'A' || ch === 'B') drawGate(p.x, p.y, s, ch, model.tide)
    }

    const sent = new Set<number>()
    for (let i = 0; i < model.rows.length * box.cols; i += 1) {
      const ch = model.rows[Math.floor(i / box.cols)]?.[i % box.cols] ?? '.'
      if (ch === 'M' && !model.remaining.includes(i)) sent.add(i)
    }
    for (const i of sent) {
      const p = center(box, i)
      drawStamp(p.x, p.y, s)
    }
    for (const i of model.remaining) {
      const ch = model.rows[Math.floor(i / box.cols)]?.[i % box.cols] ?? '.'
      if (ch === 'M') {
        const p = center(box, i)
        drawEnvelope(p.x, p.y, s)
      }
    }

    drawBoat(box, model)
    ctx.restore()
  }

  function drawPaper(box: Box): void {
    ctx.fillStyle = PAPER
    ctx.fillRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12)
    ctx.strokeStyle = 'rgba(18,56,74,0.5)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12)
  }

  // 淡色等距航图线绘制在水面之上，便于辨认格子与停船位置。
  function drawGrid(box: Box): void {
    ctx.strokeStyle = 'rgba(244,255,251,0.22)'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let c = 0; c <= box.cols; c += 1) {
      const x = box.x + c * box.cell
      ctx.moveTo(x, box.y)
      ctx.lineTo(x, box.y + box.h)
    }
    for (let r = 0; r <= box.rows; r += 1) {
      const y = box.y + r * box.cell
      ctx.moveTo(box.x, y)
      ctx.lineTo(box.x + box.w, y)
    }
    ctx.stroke()
  }

  function drawWater(box: Box): void {
    ctx.fillStyle = DEEP
    ctx.fillRect(box.x, box.y, box.w, box.h)

    // 浅滩层次：淡薄荷色带与斜向浅斑，均保持低对比以免盖住航图线。
    ctx.fillStyle = 'rgba(131,220,208,0.55)'
    ctx.fillRect(box.x, box.y, box.w, box.cell * 0.7)
    ctx.fillRect(box.x, box.y + box.h - box.cell * 0.7, box.w, box.cell * 0.7)
    ctx.fillStyle = 'rgba(131,220,208,0.12)'
    for (let r = 1; r < box.rows - 1; r += 2) {
      const y = box.y + r * box.cell
      ctx.beginPath()
      ctx.ellipse(box.x + box.w * 0.3, y, box.cell * 0.9, box.cell * 0.22, -0.3, 0, Math.PI * 2)
      ctx.ellipse(box.x + box.w * 0.78, y + box.cell * 0.4, box.cell * 0.7, box.cell * 0.18, 0.2, 0, Math.PI * 2)
      ctx.fill()
    }

    // 细波纹：短弧线分布在水面各处，避免与格线重合形成大块空白。
    ctx.strokeStyle = 'rgba(244,255,251,0.22)'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let r = 0; r < box.rows; r += 1) {
      for (let c = 0; c < box.cols; c += 1) {
        const cx = box.x + (c + 0.28) * box.cell
        const cy = box.y + (r + 0.42 + (c % 2) * 0.18) * box.cell
        const w = Math.min(box.cell * 0.32, 14)
        ctx.moveTo(cx, cy)
        ctx.quadraticCurveTo(cx + w / 2, cy - 2, cx + w, cy)
        ctx.moveTo(cx + w + 3, cy)
        ctx.quadraticCurveTo(cx + w + 3 + w / 2, cy - 2, cx + w * 2 + 3, cy)
      }
    }
    ctx.stroke()
  }

  function drawReef(x: number, y: number, s: number): void {
    ctx.fillStyle = 'rgba(18,56,74,0.22)'
    ctx.beginPath()
    ctx.ellipse(x + s * 0.06, y + s * 0.1, s * 0.36, s * 0.22, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#6F8B7A'
    ctx.beginPath()
    ctx.moveTo(x - s * 0.34, y + s * 0.18)
    ctx.lineTo(x - s * 0.16, y - s * 0.2)
    ctx.lineTo(x + s * 0.08, y + s * 0.02)
    ctx.lineTo(x + s * 0.3, y - s * 0.16)
    ctx.lineTo(x + s * 0.36, y + s * 0.2)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = FOAM
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x - s * 0.38, y + s * 0.24)
    ctx.quadraticCurveTo(x, y + s * 0.34, x + s * 0.4, y + s * 0.22)
    ctx.stroke()
  }

  function drawLighthouse(x: number, y: number, s: number): void {
    // 礁岛与投影
    ctx.fillStyle = 'rgba(18,56,74,0.25)'
    ctx.beginPath()
    ctx.ellipse(x, y + s * 0.27, s * 0.42, s * 0.1, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#6F8B7A'
    ctx.beginPath()
    ctx.moveTo(x - s * 0.4, y + s * 0.26)
    ctx.lineTo(x - s * 0.26, y + s * 0.12)
    ctx.lineTo(x + s * 0.22, y + s * 0.13)
    ctx.lineTo(x + s * 0.42, y + s * 0.26)
    ctx.closePath()
    ctx.fill()

    // 灯室光束
    ctx.fillStyle = 'rgba(255,209,105,0.18)'
    ctx.beginPath()
    ctx.moveTo(x, y - s * 0.2)
    ctx.lineTo(x + s * 0.72, y - s * 0.44)
    ctx.lineTo(x + s * 0.72, y + s * 0.04)
    ctx.closePath()
    ctx.fill()

    // 塔身与红白条纹
    ctx.fillStyle = PAPER
    ctx.beginPath()
    ctx.moveTo(x - s * 0.14, y + s * 0.22)
    ctx.lineTo(x - s * 0.09, y - s * 0.12)
    ctx.lineTo(x + s * 0.09, y - s * 0.12)
    ctx.lineTo(x + s * 0.14, y + s * 0.22)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = RED
    ctx.fillRect(x - s * 0.115, y - s * 0.02, s * 0.23, s * 0.07)
    ctx.fillRect(x - s * 0.1, y + s * 0.13, s * 0.2, s * 0.06)

    // 红顶灯室
    ctx.fillStyle = YELLOW
    ctx.beginPath()
    ctx.arc(x, y - s * 0.2, s * 0.1, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = RED
    ctx.beginPath()
    ctx.moveTo(x - s * 0.13, y - s * 0.19)
    ctx.lineTo(x, y - s * 0.34)
    ctx.lineTo(x + s * 0.13, y - s * 0.19)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }

  function drawDock(x: number, y: number, s: number): void {
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x - s * 0.28, y + s * 0.16)
    ctx.lineTo(x + s * 0.28, y + s * 0.16)
    ctx.moveTo(x - s * 0.2, y + s * 0.16)
    ctx.lineTo(x - s * 0.2, y - s * 0.1)
    ctx.moveTo(x + s * 0.2, y + s * 0.16)
    ctx.lineTo(x + s * 0.2, y - s * 0.1)
    ctx.stroke()
  }

  function drawGate(x: number, y: number, s: number, kind: 'A' | 'B', tide: Tide): void {
    const open = kind === 'A' ? tide === 'high' : tide === 'low'
    ctx.save()
    if (open) {
      ctx.strokeStyle = 'rgba(244,255,251,0.85)'
      ctx.lineWidth = 2
      ctx.setLineDash([4, 4])
      ctx.beginPath()
      ctx.moveTo(x - s * 0.32, y)
      ctx.lineTo(x + s * 0.32, y)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = kind === 'A' ? RED : DEEP
      ctx.beginPath()
      ctx.arc(x - s * 0.32, y, s * 0.07, 0, Math.PI * 2)
      ctx.arc(x + s * 0.32, y, s * 0.07, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.fillStyle = INK
      ctx.fillRect(x - s * 0.34, y - s * 0.09, s * 0.68, s * 0.18)
      ctx.strokeStyle = RED
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x - s * 0.16, y - s * 0.07)
      ctx.lineTo(x + s * 0.16, y + s * 0.07)
      ctx.moveTo(x + s * 0.16, y - s * 0.07)
      ctx.lineTo(x - s * 0.16, y + s * 0.07)
      ctx.stroke()
    }
    ctx.fillStyle = PAPER
    ctx.font = `600 ${Math.max(9, s * 0.26)}px system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(kind, x, y - s * 0.3)
    ctx.restore()
  }

  function drawEnvelope(x: number, y: number, s: number): void {
    ctx.fillStyle = PAPER
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.5
    ctx.fillRect(x - s * 0.22, y - s * 0.15, s * 0.44, s * 0.3)
    ctx.strokeRect(x - s * 0.22, y - s * 0.15, s * 0.44, s * 0.3)
    ctx.beginPath()
    ctx.moveTo(x - s * 0.22, y - s * 0.15)
    ctx.lineTo(x, y + s * 0.02)
    ctx.lineTo(x + s * 0.22, y - s * 0.15)
    ctx.stroke()
    ctx.fillStyle = RED
    ctx.fillRect(x - s * 0.05, y + s * 0.05, s * 0.1, s * 0.06)
    ctx.strokeStyle = 'rgba(244,255,251,0.9)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(x - s * 0.18, y - s * 0.1)
    ctx.lineTo(x - s * 0.08, y - s * 0.1)
    ctx.stroke()
  }

  function drawStamp(x: number, y: number, s: number): void {
    ctx.strokeStyle = RED
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(x, y, s * 0.19, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, s * 0.13, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = RED
    ctx.font = `700 ${Math.max(8, s * 0.2)}px system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('✓', x, y)
  }

  function drawBoat(box: Box, model: SeaModel): void {
    const a = center(box, model.boatFrom)
    const b = center(box, model.boat)
    const t = model.reducedMotion ? 1 : Math.min(1, Math.max(0, model.progress))
    const x = a.x + (b.x - a.x) * t
    const y = a.y + (b.y - a.y) * t
    const s = box.cell
    const shake = model.shake && !model.reducedMotion ? Math.sin(t * Math.PI * 6) * s * 0.08 : 0

    ctx.save()
    if (a.x !== b.x || a.y !== b.y) {
      ctx.strokeStyle = `rgba(244,255,251,${0.55 * (1 - t)})`
      ctx.lineWidth = Math.max(2, s * 0.12)
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(x, y)
      ctx.stroke()
    }
    ctx.translate(x + shake, y)

    ctx.fillStyle = 'rgba(18,56,74,0.28)'
    ctx.beginPath()
    ctx.ellipse(s * 0.04, s * 0.2, s * 0.34, s * 0.1, 0, 0, Math.PI * 2)
    ctx.fill()

    // 白色尾迹
    ctx.strokeStyle = 'rgba(244,255,251,0.85)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-s * 0.32, s * 0.12)
    ctx.quadraticCurveTo(-s * 0.5, s * 0.16, -s * 0.42, s * 0.22)
    ctx.moveTo(s * 0.3, s * 0.12)
    ctx.quadraticCurveTo(s * 0.42, s * 0.16, s * 0.34, s * 0.22)
    ctx.stroke()

    ctx.fillStyle = PAPER
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(-s * 0.32, s * 0.02)
    ctx.lineTo(s * 0.3, s * 0.02)
    ctx.lineTo(s * 0.18, s * 0.2)
    ctx.lineTo(-s * 0.2, s * 0.2)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // 甲板舷栏
    ctx.strokeStyle = INK
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(-s * 0.29, s * 0.09)
    ctx.lineTo(s * 0.27, s * 0.09)
    for (const px of [-s * 0.22, -s * 0.1, s * 0.02, s * 0.14, s * 0.24]) {
      ctx.moveTo(px, s * 0.09)
      ctx.lineTo(px, s * 0.16)
    }
    ctx.stroke()

    ctx.fillStyle = RED
    ctx.beginPath()
    ctx.moveTo(-s * 0.2, s * 0.02)
    ctx.lineTo(-s * 0.08, -s * 0.22)
    ctx.lineTo(s * 0.12, -s * 0.22)
    ctx.lineTo(s * 0.24, s * 0.02)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.5
    ctx.stroke()

    // 桅杆小旗
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(s * 0.02, -s * 0.22)
    ctx.lineTo(s * 0.02, -s * 0.38)
    ctx.stroke()
    ctx.fillStyle = RED
    ctx.beginPath()
    ctx.moveTo(s * 0.02, -s * 0.36)
    ctx.lineTo(s * 0.2, -s * 0.31)
    ctx.lineTo(s * 0.02, -s * 0.27)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = SHALLOW
    for (const px of [-s * 0.08, s * 0.05]) {
      ctx.beginPath()
      ctx.arc(px, -s * 0.06, s * 0.045, 0, Math.PI * 2)
      ctx.fill()
    }

    // 船身邮封
    ctx.fillStyle = PAPER
    ctx.fillRect(-s * 0.07, s * 0.11, s * 0.14, s * 0.07)
    ctx.strokeStyle = INK
    ctx.lineWidth = 0.8
    ctx.strokeRect(-s * 0.07, s * 0.11, s * 0.14, s * 0.07)
    ctx.beginPath()
    ctx.moveTo(-s * 0.07, s * 0.11)
    ctx.lineTo(0, s * 0.16)
    ctx.lineTo(s * 0.07, s * 0.11)
    ctx.stroke()
    ctx.restore()
  }

  function destroy(): void {
    if (observer) observer.disconnect()
    observer = null
    last = null
  }

  type ResizeObserverCtor = new (cb: () => void) => { observe: (target: unknown) => void, disconnect: () => void }
  const observerCtor = (globalThis as { ResizeObserver?: ResizeObserverCtor }).ResizeObserver
  if (viewport?.observeResize !== false && observerCtor) {
    observer = new observerCtor(() => resize())
    observer.observe(canvas)
  }
  resize()

  return { resize, render, destroy }
}
