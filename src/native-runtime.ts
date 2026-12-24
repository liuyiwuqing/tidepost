// 潮汐邮局 · 平台中立原生运行时
// 复用纯规则 core.ts、手势 input.ts 与海图绘制 sea.ts；不引用 DOM/BOM 或具体平台全局对象。

import { levels, start, move, undo, unlocked, record, encode, decode, stampsFor } from './core.ts'
import type { Dir, State, Save } from './core.ts'
import { directionFromDrag } from './input.ts'
import { createSea, type SeaCanvas, type SeaCtx } from './sea.ts'

const STORAGE_KEY = 'tidepost.v1'
const CHAPTERS = ['风帆湾', '浮灯港', '双汐群岛']
const PAPER = '#FFF6DF'
const INK = '#12384A'
const DEEP = '#227B91'
const RED = '#AF382B'
const YELLOW = '#FFD169'
const PANEL = '#D9F0EA'
const MUTED = '#B8C8C4'

export type RawCtx = {
  fillStyle: string | object
  strokeStyle: string | object
  lineWidth: number
  lineCap?: string
  font: string
  textAlign: string
  textBaseline: string
  clearRect: (x: number, y: number, w: number, h: number) => void
  fillRect: (x: number, y: number, w: number, h: number) => void
  strokeRect: (x: number, y: number, w: number, h: number) => void
  beginPath: () => void
  closePath: () => void
  moveTo: (x: number, y: number) => void
  lineTo: (x: number, y: number) => void
  quadraticCurveTo: (cpx: number, cpy: number, x: number, y: number) => void
  arc: (x: number, y: number, r: number, s: number, e: number) => void
  fill: () => void
  stroke: () => void
  save: () => void
  restore: () => void
  translate: (x: number, y: number) => void
  rotate?: (angle: number) => void
  scale?: (x: number, y: number) => void
  resetTransform?: () => void
  setTransform?: SeaCtx['setTransform']
  ellipse?: SeaCtx['ellipse']
  setLineDash?: (segments: number[]) => void
  fillText: (text: string, x: number, y: number, maxWidth?: number) => void
}

export type NativeCanvas = { width: number, height: number, getContext: (kind: '2d') => RawCtx | null }
export type NativeAudio = {
  src: string
  play: () => void
  stop: () => void
  destroy: () => void
  onError: (fn: () => void) => void
}
export type TouchLike = { x: number, y: number, identifier?: number }
export type TouchBatch<T> = { changedTouches?: readonly T[] } | undefined
export type SafeArea = { left: number, right: number, top: number, bottom: number }
export type HostInfo = {
  windowWidth: number
  windowHeight: number
  pixelRatio?: number
  safeArea?: SafeArea
}
export type NativeHost<T> = {
  createCanvas: () => NativeCanvas
  createInnerAudioContext?: () => NativeAudio
  onTouchStart: (fn: (e: TouchBatch<T>) => void) => void
  onTouchEnd: (fn: (e: TouchBatch<T>) => void) => void
  onTouchCancel?: (fn: (e: TouchBatch<T>) => void) => void
  onShow?: (fn: () => void) => void
  onHide?: (fn: () => void) => void
  onError?: (fn: (e: unknown) => void) => void
  getStorageSync: (key: string) => string | null | undefined
  setStorageSync: (key: string, value: string) => void
}

type Scene = 'home' | 'album' | 'game'
type Button = {
  id: string
  x: number
  y: number
  w: number
  h: number
  label: string
  tone: 'primary' | 'normal' | 'disabled'
}
type Layout = {
  w: number
  h: number
  dpr: number
  left: number
  right: number
  top: number
  bottom: number
  pad: number
  headH: number
  ctrlH: number
  hintH: number
  boardLeft: number
  boardRight: number
  boardTop: number
  boardBottom: number
  boardW: number
  boardH: number
  mid: number
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

// 补齐宿主可能缺失的 2D 能力，保证与 Web 共用同一份海图绘制。
function adaptContext(raw: RawCtx): SeaCtx {
  raw.lineCap = raw.lineCap ?? 'butt'
  raw.setLineDash = raw.setLineDash ?? (() => {})
  if (!raw.ellipse) {
    raw.ellipse = (x, y, rx, ry, rot, s, e) => {
      raw.save()
      raw.translate(x, y)
      if (raw.rotate && rot) raw.rotate(rot)
      if (raw.scale) raw.scale(1, ry / rx)
      raw.arc(0, 0, rx, s, e)
      raw.restore()
    }
  }
  if (!raw.setTransform) {
    let sx = 1
    let sy = 1
    let tx = 0
    let ty = 0
    const stack: [number, number, number, number][] = []
    const rawSave = raw.save
    const rawRestore = raw.restore
    raw.save = () => {
      stack.push([sx, sy, tx, ty])
      rawSave()
    }
    raw.restore = () => {
      rawRestore()
      const prev = stack.pop()
      if (prev) [sx, sy, tx, ty] = prev
    }
    raw.setTransform = (a, _b, _c, d, e, f) => {
      if (raw.resetTransform) {
        raw.resetTransform()
        raw.scale?.(a, d)
        raw.translate(e / a, f / d)
      } else if (raw.scale) {
        raw.translate((e - tx) / sx, (f - ty) / sy)
        raw.scale(a / sx, d / sy)
      }
      sx = a
      sy = d
      tx = e
      ty = f
    }
  }
  return raw as SeaCtx
}

function layoutOf(info: HostInfo): Layout {
  const w = info.windowWidth
  const h = info.windowHeight
  const dpr = Math.min(2, Math.max(1, info.pixelRatio || 1))
  const sa = info.safeArea
  const left = clamp(sa?.left ?? 0, 0, Math.max(0, w - 100))
  const right = clamp(sa?.right ?? w, left + 100, w)
  const top = clamp(sa?.top ?? 0, 0, Math.max(0, h - 100))
  const bottom = clamp(sa?.bottom ?? h, top + 100, h)
  const compact = bottom - top < 520
  const pad = compact ? 8 : 12
  const headH = compact ? 52 : 68
  const ctrlH = compact ? 84 : 96
  const hintH = 24
  const boardLeft = left + pad
  const boardRight = right - pad
  const boardTop = top + headH
  const boardBottom = Math.max(boardTop + 60, bottom - ctrlH - hintH)
  return {
    w, h, dpr, left, right, top, bottom, pad, headH, ctrlH, hintH,
    boardLeft, boardRight, boardTop, boardBottom,
    boardW: boardRight - boardLeft,
    boardH: boardBottom - boardTop,
    mid: (left + right) / 2,
  }
}

export function mount<T>(host: NativeHost<T>, info: HostInfo, point: (raw: T) => TouchLike): void {
  const canvas = host.createCanvas()
  const raw = canvas.getContext('2d')
  if (!raw) return
  const ctx = adaptContext(raw)
  const L = layoutOf(info)
  canvas.width = Math.round(L.w * L.dpr)
  canvas.height = Math.round(L.h * L.dpr)

  let save: Save = decode(null).save
  let storageDenied = false
  let state: State | null = null
  let scene: Scene = 'home'
  let paused = false
  let resultOpen = false
  let primaryAction: 'next' | 'album' | 'undo' = 'next'
  let hidden = false
  let warning = ''
  let confirmPending: (() => void) | null = null
  let buttons: Button[] = []
  let audio: NativeAudio | null = null
  let audioBroken = false
  let activeIds = new Set<number>()
  let anonymous = false
  let drag: { id: number | null, x: number, y: number } | null = null

  const seaCanvas: SeaCanvas = {
    width: 0,
    height: 0,
    clientWidth: L.boardW,
    clientHeight: L.boardH,
    getContext: () => ctx,
  }
  const sea = createSea(seaCanvas, {
    width: () => L.boardW,
    height: () => L.boardH,
    dpr: () => L.dpr,
    offsetX: () => L.boardLeft,
    offsetY: () => L.boardTop,
    background: () => DEEP,
    observeResize: false,
  })

  function persist(): void {
    if (storageDenied) return
    try {
      host.setStorageSync(STORAGE_KEY, encode(save))
    } catch {
      storageDenied = true
      warning = '本次进度仅在此局保留'
    }
  }

  function load(): void {
    try {
      // 首次无存档时微信返回空串、测试宿主可能返回 null/undefined，均按新玩家处理，不判坏档。
      const stored = host.getStorageSync(STORAGE_KEY)
      const decoded = decode(stored ? stored : null)
      save = decoded.save
      if (decoded.damaged) warning = '存档损坏，已恢复为初始进度'
    } catch {
      storageDenied = true
      warning = '存储不可用，仅本局保留'
    }
    if (warning === '存档损坏，已恢复为初始进度') persist()
  }

  function destroyAudio(): void {
    if (!audio) return
    try {
      audio.destroy()
    } catch {
      // 音频能力不可用时静默降级
    }
    audio = null
  }

  function ensureAudio(): void {
    if (audio || audioBroken || save.muted || !host.createInnerAudioContext) return
    try {
      const next = host.createInnerAudioContext()
      next.onError(() => { audioBroken = true })
      next.src = 'tone-delivery.wav'
      audio = next
    } catch {
      audioBroken = true
    }
  }

  function sound(kind: 'delivery' | 'whistle' | 'blocked'): void {
    if (save.muted || !audio || audioBroken) return
    try {
      audio.stop()
      audio.src = kind === 'delivery' ? 'tone-delivery.wav' : kind === 'whistle' ? 'tone-whistle.wav' : 'tone-blocked.wav'
      audio.play()
    } catch {
      audioBroken = true
    }
  }

  function isResumable(a: State | null): a is State {
    return a !== null && a.level <= unlocked(save) && (a.phase === 'playing' || a.phase === 'lost')
  }

  function routeAtRisk(): boolean {
    const routes: (State | null)[] = scene === 'game' ? [state, save.active] : [save.active]
    return routes.some((s) => s !== null && s.phase === 'playing' && s.moves.length > 0)
  }

  function canInput(): boolean {
    return scene === 'game' && !paused && !resultOpen && !confirmPending && !hidden &&
      state !== null && state.phase === 'playing'
  }

  function noticeText(): string {
    return warning || (storageDenied ? '本次进度仅在此局保留' : '')
  }

  function tideText(s: State): string {
    const rows = levels[s.level].rows
    const hasA = rows.some((r) => r.includes('A'))
    const hasB = rows.some((r) => r.includes('B'))
    if (!hasA && !hasB) return '本海图无潮门'
    return s.tide === 'high' ? '涨潮 · A 开放' : '退潮 · B 开放'
  }

  function hintText(): string {
    const s = state
    if (!s) return ''
    if (s.phase === 'won') return '完成归港，邮戳已加盖'
    if (s.phase === 'lost') return '航次已用尽，可撤销或重来'
    if (s.remaining.length === 0) return '信件已送完，停在灯塔完成归港'
    if (s.level === 0 && s.moves.length === 0) return '向右划，路过信封就能投递'
    if (levels[s.level].rows.some((r) => r.includes('A') || r.includes('B'))) {
      return s.tide === 'high' ? '当前涨门开放，退门关闭' : '当前退门开放，涨门关闭'
    }
    return '沿直线滑行，遇礁石或海界停下'
  }

  function row(ids: string[], labels: string[], y: number, h: number, primaryIndex = -1): Button[] {
    const gap = 6
    const bw = (L.right - L.left - L.pad * 2 - gap * (ids.length - 1)) / ids.length
    return ids.map((id, i) => ({
      id,
      x: L.left + L.pad + i * (bw + gap),
      y,
      w: bw,
      h,
      label: labels[i],
      tone: i === primaryIndex ? 'primary' : 'normal',
    }))
  }

  function buttonsFor(): Button[] {
    if (confirmPending) {
      const y = L.top + (L.bottom - L.top) * 0.58
      const bw = Math.min(180, (L.right - L.left - 48) / 2)
      return [
        { id: 'confirm:yes', x: L.mid - bw - 6, y, w: bw, h: 44, label: '确定', tone: 'primary' },
        { id: 'confirm:no', x: L.mid + 6, y, w: bw, h: 44, label: '取消', tone: 'normal' },
      ]
    }
    if (resultOpen) {
      const s = state
      const won = s?.phase === 'won'
      const last = s?.level === levels.length - 1
      const labels = won
        ? [last ? '回邮册' : '下一关', '重玩本关', '回邮册', '回首页']
        : ['撤销', '重来', '回邮册', '回首页']
      const ids = ['result:primary', 'result:secondary', 'album', 'home']
      const startY = L.top + (L.bottom - L.top) * 0.56
      const bh = 42
      return ids.map((id, i) => ({
        id,
        x: L.left + L.pad,
        y: startY + i * (bh + 8),
        w: L.right - L.left - L.pad * 2,
        h: bh,
        label: labels[i],
        tone: i === 0 ? ('primary' as const) : ('normal' as const),
      })).filter((b) => !(won && last && b.id === 'album'))
    }
    if (paused) {
      const startY = L.top + (L.bottom - L.top) * 0.46
      const bh = 44
      return [
        { id: 'resume', x: L.left + L.pad, y: startY, w: L.right - L.left - L.pad * 2, h: bh, label: '继续', tone: 'primary' },
        { id: 'mute', x: L.left + L.pad, y: startY + bh + 10, w: L.right - L.left - L.pad * 2, h: bh, label: save.muted ? '声音：关' : '声音：开', tone: 'normal' },
        { id: 'home', x: L.left + L.pad, y: startY + (bh + 10) * 2, w: L.right - L.left - L.pad * 2, h: bh, label: '回首页', tone: 'normal' },
      ]
    }
    if (scene === 'home') {
      const bw = Math.min(280, L.right - L.left - L.pad * 2)
      const bh = 48
      const startY = L.top + (L.bottom - L.top) * 0.46
      return [
        { id: 'start', x: L.mid - bw / 2, y: startY, w: bw, h: bh, label: isResumable(save.active) ? '继续投递' : '开始投递', tone: 'primary' },
        { id: 'album', x: L.mid - bw / 2, y: startY + bh + 12, w: bw, h: bh, label: '邮册', tone: 'normal' },
        { id: 'mute', x: L.mid - bw / 2, y: startY + (bh + 12) * 2, w: bw, h: bh, label: save.muted ? '声音：关' : '声音：开', tone: 'normal' },
      ]
    }
    if (scene === 'album') {
      const cols = L.right - L.left >= 420 ? 3 : 2
      const rowsCount = Math.ceil(levels.length / cols)
      const gap = 6
      const bw = (L.right - L.left - L.pad * 2 - gap * (cols - 1)) / cols
      const avail = L.bottom - L.top - 64
      const bh = Math.min(60, Math.floor((avail - gap * (rowsCount - 1)) / rowsCount))
      const startY = L.top + 42
      const maxIndex = unlocked(save)
      const out: Button[] = []
      for (let i = 0; i < levels.length; i += 1) {
        const open = i <= maxIndex
        const best = save.best[i] ?? 0
        const stamps = best > 0 ? '✦'.repeat(stampsFor(i, best)) : '·'
        out.push({
          id: `album:${i}`,
          x: L.left + L.pad + (i % cols) * (bw + gap),
          y: startY + Math.floor(i / cols) * (bh + gap),
          w: bw,
          h: bh,
          label: `第${i + 1}关 ${open ? stamps : '未解锁'}`,
          tone: open ? 'normal' : 'disabled',
        })
      }
      out.push({
        id: 'back', x: L.left + L.pad, y: L.bottom - 48,
        w: L.right - L.left - L.pad * 2, h: 38, label: '返回首页', tone: 'primary',
      })
      return out
    }
    const bh = L.ctrlH > 90 ? 36 : 34
    const row1Y = L.bottom - L.ctrlH
    const row2Y = row1Y + bh + 6
    const canUndo = state !== null && state.moves.length > 0 && state.phase !== 'won'
    const undoBtn = row(['undo', 'restart', 'pause', 'mute'], ['撤销', '重来', '暂停', save.muted ? '声音：关' : '声音：开'], row1Y, bh)
    if (!canUndo) undoBtn[0].tone = 'disabled'
    return [...undoBtn, ...row(['up', 'left', 'down', 'right'], ['↑', '←', '↓', '→'], row2Y, bh)]
  }

  function drawButton(b: Button): void {
    ctx.fillStyle = b.tone === 'primary' ? YELLOW : b.tone === 'disabled' ? MUTED : PANEL
    ctx.fillRect(b.x, b.y, b.w, b.h)
    ctx.strokeStyle = INK
    ctx.lineWidth = 1
    ctx.strokeRect(b.x, b.y, b.w, b.h)
    ctx.fillStyle = b.tone === 'primary' ? RED : INK
    ctx.font = `600 ${b.label.length > 8 ? 12 : 15}px system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2)
  }

  function draw(): void {
    if (hidden) return
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0)
    ctx.fillStyle = DEEP
    ctx.fillRect(0, 0, L.w, L.h)
    ctx.fillStyle = PAPER
    ctx.fillRect(L.left, L.top, L.right - L.left, L.bottom - L.top)

    buttons = buttonsFor()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = INK

    if (scene === 'home') {
      ctx.font = '700 26px system-ui, sans-serif'
      ctx.fillText('潮汐邮局', L.mid, L.top + L.headH)
      ctx.font = '14px system-ui, sans-serif'
      const count = save.best.reduce((sum, b, i) => sum + (b > 0 ? stampsFor(i, b) : 0), 0)
      ctx.fillText(`邮戳 ${count}/36 · 三章 12 关`, L.mid, L.top + L.headH + 30)
      if (noticeText()) ctx.fillText(noticeText(), L.mid, L.top + L.headH + 56)
      for (const b of buttons) drawButton(b)
      return
    }

    if (scene === 'album') {
      ctx.font = '700 20px system-ui, sans-serif'
      ctx.fillText('航海邮册', L.mid, L.top + 22)
      for (const b of buttons) drawButton(b)
      return
    }

    const s = state
    if (!s) return
    const level = levels[s.level]
    const total = level.rows.join('').split('M').length - 1
    ctx.font = '700 16px system-ui, sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(`第${s.level + 1}关 · ${CHAPTERS[Math.min(2, Math.floor(s.level / 4))]}`, L.left + L.pad, L.top + 18)
    ctx.font = '13px system-ui, sans-serif'
    ctx.fillText(`${level.name} · 已送 ${total - s.remaining.length}/${total} · 余 ${Math.max(0, level.limit - s.moves.length)} 航次 · ${tideText(s)}`, L.left + L.pad, L.top + 40)

    sea.render({
      rows: level.rows,
      boat: s.boat,
      boatFrom: s.boat,
      progress: 1,
      remaining: s.remaining,
      tide: s.tide,
      shake: false,
      reducedMotion: true,
    })

    // 海图只清屏并绘制自己的视口；恢复宿主坐标系后补画棋盘外框与其余界面。
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0)
    ctx.fillStyle = INK
    ctx.strokeStyle = 'rgba(18,56,74,0.5)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(L.boardLeft, L.boardTop, L.boardW, L.boardH)

    ctx.textAlign = 'center'
    ctx.fillStyle = INK
    ctx.font = '13px system-ui, sans-serif'
    ctx.fillText(noticeText() || hintText(), L.mid, L.bottom - L.ctrlH - L.hintH / 2)

    if (paused || resultOpen || confirmPending) {
      const result = state
      ctx.fillStyle = 'rgba(18,56,74,0.35)'
      ctx.fillRect(L.left, L.top, L.right - L.left, L.bottom - L.top)
      ctx.fillStyle = PAPER
      ctx.fillRect(L.left + L.pad, L.top + L.headH, L.right - L.left - L.pad * 2, L.bottom - L.top - L.headH * 2)
      ctx.fillStyle = INK
      ctx.font = '700 20px system-ui, sans-serif'
      if (confirmPending) {
        ctx.fillText('放弃当前路线？', L.mid, L.top + L.headH + 40)
      } else if (paused) {
        ctx.fillText('已暂停', L.mid, L.top + L.headH + 40)
      } else if (result) {
        const won = result.phase === 'won'
        const got = won ? stampsFor(result.level, result.moves.length) : 0
        const best = save.best[result.level] ?? 0
        const totalStamps = save.best.reduce((sum, b, i) => sum + (b > 0 ? stampsFor(i, b) : 0), 0)
        ctx.fillText(won ? (result.level === levels.length - 1 ? '航线全部完成' : '投递完成') : '本次未完成', L.mid, L.top + L.headH + 32)
        ctx.font = '13px system-ui, sans-serif'
        const detail = won
          ? `${'✦'.repeat(Math.max(1, got))} ${result.moves.length} 航次 · 最短 ${levels[result.level].par} · 累计 ${totalStamps}/36`
          : `${result.remaining.length > 0 ? `还有 ${result.remaining.length} 封信未送达` : '船未停在灯塔'} · 可撤销或重来`
        ctx.fillText(detail, L.mid, L.top + L.headH + 62)
        ctx.fillText(`历史最好 ${best || '—'} 航次`, L.mid, L.top + L.headH + 84)
      }
    }
    for (const b of buttons) drawButton(b)
  }

  function syncPrimaryAction(): void {
    if (!state) return
    primaryAction = state.phase === 'lost' ? 'undo' : state.level === levels.length - 1 ? 'album' : 'next'
  }

  function enterLevel(index: number, resume: State | null = null): void {
    if (resume) state = resume
    else {
      state = start(index)
      save = record(save, state)
      persist()
    }
    scene = 'game'
    paused = false
    resultOpen = false
    confirmPending = null
    warning = ''
    destroyAudio()
    audioBroken = false
    if (resume?.phase === 'lost') { resultOpen = true; syncPrimaryAction() }
    draw()
  }

  function applyMove(dir: Dir): void {
    if (!canInput() || !state) return
    ensureAudio()
    const before = state
    const after = move(before, dir)
    if (after === before) {
      warning = '此方向被阻挡，航次不变'
      sound('blocked')
      draw()
      return
    }
    const delivered = after.remaining.length < before.remaining.length
    save = record(save, after)
    persist()
    state = after
    warning = ''
    if (delivered) sound('delivery')
    if (after.phase === 'won') sound('whistle')
    if (after.phase === 'won' || after.phase === 'lost') { resultOpen = true; syncPrimaryAction() }
    draw()
  }

  function doUndo(): void {
    if (!state || state.moves.length === 0 || state.phase === 'won' || paused) return
    const next = undo(state)
    if (next === state) return
    state = next
    save = record(save, next)
    persist()
    resultOpen = false
    warning = ''
    draw()
  }

  function requestDiscard(fn: () => void): void {
    if (routeAtRisk()) {
      confirmPending = fn
      draw()
    } else fn()
  }

  function dispatch(id: string): void {
    ensureAudio()
    if (id === 'confirm:yes') {
      const fn = confirmPending
      confirmPending = null
      fn?.()
      return
    }
    if (id === 'confirm:no') {
      confirmPending = null
      draw()
      return
    }
    if (id === 'mute') {
      save = { ...save, muted: !save.muted }
      persist()
      if (save.muted) destroyAudio()
      draw()
      return
    }
    if (id === 'album') { scene = 'album'; draw(); return }
    if (id === 'back' || id === 'home') { scene = 'home'; paused = false; resultOpen = false; confirmPending = null; draw(); return }
    if (id === 'start') {
      const active = save.active
      enterLevel(isResumable(active) ? active.level : unlocked(save), isResumable(active) ? active : null)
      return
    }
    if (id === 'resume') { paused = false; draw(); return }
    if (id === 'pause') { paused = true; drag = null; draw(); return }
    if (id === 'undo') { doUndo(); return }
    if (id === 'restart' && state) { const target = state.level; requestDiscard(() => enterLevel(target)); return }
    if (id.startsWith('album:')) {
      const index = Number(id.slice(6))
      if (Number.isInteger(index) && index >= 0 && index < levels.length && index <= unlocked(save)) {
        requestDiscard(() => enterLevel(index))
      }
      return
    }
    if (id === 'result:primary') {
      if (primaryAction === 'undo') { doUndo(); return }
      if (primaryAction === 'album') { resultOpen = false; scene = 'album'; draw(); return }
      const next = state ? Math.min(state.level + 1, levels.length - 1) : 0
      enterLevel(next)
      return
    }
    if (id === 'result:secondary' && state) { const target = state.level; resultOpen = false; enterLevel(target); return }
    if (id === 'up' || id === 'down' || id === 'left' || id === 'right') applyMove(id)
  }

  function findButton(x: number, y: number): Button | undefined {
    return buttons.find((b) => b.tone !== 'disabled' && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)
  }

  function clearTouches(): void {
    activeIds.clear()
    anonymous = false
    drag = null
  }

  host.onTouchStart((event) => {
    const touches = event?.changedTouches
    if (hidden || !touches?.length) return
    for (const raw of touches) {
      const { x, y, identifier } = point(raw)
      if (!Number.isFinite(x + y)) continue
      const id = identifier ?? -1
      if (identifier === undefined) {
        if (anonymous) continue
        anonymous = true
      } else {
        if (activeIds.has(id)) continue
        activeIds.add(id)
      }
      if (activeIds.size > 1 || (anonymous && activeIds.size > 0)) {
        drag = null
        continue
      }
      const b = findButton(x, y)
      if (b) {
        dispatch(b.id)
        continue
      }
      if (canInput() && x >= L.boardLeft && x <= L.boardRight && y >= L.boardTop && y <= L.boardBottom) {
        drag = { id: identifier === undefined ? null : id, x, y }
      }
    }
  })

  host.onTouchEnd((event) => {
    const touches = event?.changedTouches
    if (!touches?.length) { clearTouches(); return }
    for (const raw of touches) {
      const { x, y, identifier } = point(raw)
      if (identifier === undefined) anonymous = false
      else activeIds.delete(identifier)
      if (drag && (drag.id === null ? identifier === undefined : drag.id === identifier)) {
        const dir = directionFromDrag({ x: drag.x, y: drag.y }, { x, y })
        drag = null
        if (dir) applyMove(dir)
      }
    }
  })

  host.onTouchCancel?.(() => clearTouches())
  host.onHide?.(() => { clearTouches(); hidden = true; destroyAudio(); if (scene === 'game' && !resultOpen) paused = true })
  host.onShow?.(() => { hidden = false; draw() })
  host.onError?.(() => { warning = '运行异常，请重启'; draw() })

  load()
  draw()
}
