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

type Box = { x: number, y: number, w: number, h: number, cell: number, cols: number, rows: number }

const PAPER = '#FFF6DF'
const INK = '#12384A'
const SHALLOW = '#83DCD0'
const DEEP = '#227B91'
const RED = '#AF382B'
const YELLOW = '#FFD169'
const FOAM = '#F4FFFB'

export function createSea(canvas: HTMLCanvasElement): SeaController {
  const maybeCtx = canvas.getContext('2d')
  if (maybeCtx === null) {
    return { resize: () => {}, render: () => {}, destroy: () => {} }
  }
  const ctx = maybeCtx
  let observer: ResizeObserver | null = null
  let last: SeaModel | null = null
  let dpr = 1

  function metrics(model: SeaModel): Box {
    const cssW = canvas.clientWidth || 320
    const cssH = canvas.clientHeight || 320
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
    if (!ctx) return
    dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1))
    const cssW = canvas.clientWidth || 320
    const cssH = canvas.clientHeight || 320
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
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight)
    if (!model || model.rows.length === 0) return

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
    ctx.fillStyle = 'rgba(131,220,208,0.55)'
    ctx.fillRect(box.x, box.y, box.w, box.cell * 0.7)
    ctx.fillRect(box.x, box.y + box.h - box.cell * 0.7, box.w, box.cell * 0.7)
    ctx.strokeStyle = 'rgba(244,255,251,0.25)'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let r = 1; r < box.rows; r += 1) {
      const y = box.y + r * box.cell
      for (let x = box.x + 6; x < box.x + box.w - 6; x += 18) {
        ctx.moveTo(x, y)
        ctx.lineTo(x + 8, y)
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
    ctx.fillStyle = 'rgba(18,56,74,0.25)'
    ctx.fillRect(x - s * 0.3, y + s * 0.22, s * 0.6, s * 0.08)
    ctx.fillStyle = PAPER
    ctx.beginPath()
    ctx.moveTo(x - s * 0.14, y + s * 0.26)
    ctx.lineTo(x - s * 0.09, y - s * 0.12)
    ctx.lineTo(x + s * 0.09, y - s * 0.12)
    ctx.lineTo(x + s * 0.14, y + s * 0.26)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = RED
    ctx.fillRect(x - s * 0.115, y - s * 0.02, s * 0.23, s * 0.07)
    ctx.fillRect(x - s * 0.1, y + s * 0.13, s * 0.2, s * 0.06)
    ctx.fillStyle = YELLOW
    ctx.beginPath()
    ctx.arc(x, y - s * 0.18, s * 0.11, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1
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

    ctx.fillStyle = RED
    ctx.beginPath()
    ctx.moveTo(-s * 0.2, s * 0.02)
    ctx.lineTo(-s * 0.08, -s * 0.22)
    ctx.lineTo(s * 0.12, -s * 0.22)
    ctx.lineTo(s * 0.24, s * 0.02)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.stroke()

    ctx.fillStyle = SHALLOW
    for (const px of [-s * 0.08, s * 0.05]) {
      ctx.beginPath()
      ctx.arc(px, -s * 0.06, s * 0.045, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = YELLOW
    ctx.fillRect(-s * 0.04, s * 0.08, s * 0.1, s * 0.07)
    ctx.strokeStyle = FOAM
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-s * 0.38, s * 0.16)
    ctx.quadraticCurveTo(-s * 0.5, s * 0.2, -s * 0.42, s * 0.26)
    ctx.moveTo(s * 0.3, s * 0.16)
    ctx.quadraticCurveTo(s * 0.42, s * 0.2, s * 0.34, s * 0.26)
    ctx.stroke()
    ctx.restore()
  }

  function destroy(): void {
    if (observer) observer.disconnect()
    observer = null
    last = null
  }

  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => resize())
    observer.observe(canvas)
  }
  resize()

  return { resize, render, destroy }
}
