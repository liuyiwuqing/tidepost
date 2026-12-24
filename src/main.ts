import { levels, start, move, undo, unlocked, record, encode, decode, stampsFor } from './core.ts'
import type { Dir, State, Save } from './core.ts'
import {
  directionFromKey,
  reducePointer,
  type DragState,
} from './input.ts'
import { createSea, type SeaController } from './sea.ts'

const STORAGE_KEY = 'tidepost.v1'
const ANIM_MS = 220
const CHAPTERS = ['风帆湾', '浮灯港', '双汐群岛']

type Scene = 'home' | 'album' | 'game'

function byId<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id)
  if (!node) throw new Error(`missing element: ${id}`)
  return node as T
}

const liveEl = byId('live')
const homeEl = byId<HTMLElement>('scene-home')
const albumEl = byId<HTMLElement>('scene-album')
const gameEl = byId<HTMLElement>('scene-game')
const restoreNote = byId<HTMLElement>('restore-note')
const btnStart = byId<HTMLButtonElement>('btn-start')
const btnAlbum = byId<HTMLButtonElement>('btn-album')
const btnSound = byId<HTMLButtonElement>('btn-sound')
const btnAlbumBack = byId<HTMLButtonElement>('btn-album-back')
const albumPages = byId<HTMLElement>('album-pages')
const btnPause = byId<HTMLButtonElement>('btn-pause')
const levelName = byId<HTMLElement>('level-name')
const deliveredCount = byId<HTMLElement>('delivered-count')
const movesLeft = byId<HTMLElement>('moves-left')
const canvas = byId<HTMLCanvasElement>('sea-canvas')
const tideInfo = byId<HTMLElement>('tide-info')
const hintEl = byId<HTMLElement>('hint')
const btnUndo = byId<HTMLButtonElement>('btn-undo')
const btnRestart = byId<HTMLButtonElement>('btn-restart')
const pauseOverlay = byId<HTMLElement>('overlay-pause')
const resultOverlay = byId<HTMLElement>('overlay-result')
const btnResume = byId<HTMLButtonElement>('btn-resume')
const btnMute = byId<HTMLButtonElement>('btn-mute')
const btnHome = byId<HTMLButtonElement>('btn-home')
const resultStamp = byId<HTMLElement>('result-stamp')
const resultTitle = byId<HTMLElement>('result-title')
const resultDetail = byId<HTMLElement>('result-detail')
const btnResultPrimary = byId<HTMLButtonElement>('btn-result-primary')
const btnResultSecondary = byId<HTMLButtonElement>('btn-result-secondary')
const btnResultAlbum = byId<HTMLButtonElement>('btn-result-album')

let save: Save = decode(null).save
let damaged = false
let storageDenied = false
let state: State | null = null
let scene: Scene = 'home'
let paused = false
let resultOpen = false
let resultPrimaryAction: 'next' | 'album' | 'undo' = 'next'
let drag: DragState = null
let hintOverride: string | null = null
let shakeStart = 0
let focusReturn: HTMLElement | null = null
let audio: AudioContext | null = null
let loopRaf = 0
let anim = { active: false, from: 0, to: 0, start: 0, duration: ANIM_MS }

const sea: SeaController = createSea(canvas, {
  width: () => canvas.clientWidth || 320,
  height: () => canvas.clientHeight || 320,
  dpr: () => Math.min(2, Math.max(1, window.devicePixelRatio || 1)),
})

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function announce(text: string): void {
  liveEl.textContent = text
}

function isResumable(active: State | null): active is State {
  return active !== null && active.level <= unlocked(save) &&
    (active.phase === 'playing' || active.phase === 'lost')
}

function routeAtRisk(): boolean {
  const routes: (State | null)[] = scene === 'game' ? [state, save.active] : [save.active]
  return routes.some((s) => s !== null && s.phase === 'playing' && s.moves.length > 0)
}

function confirmDiscard(): boolean {
  return !routeAtRisk() || window.confirm('换关或重来会放弃当前路线，确定继续？')
}

function restoreFocus(): void {
  const target = focusReturn
  focusReturn = null
  if (target && !target.hidden && target.offsetParent !== null) {
    target.focus()
    if (document.activeElement === target) return
  }
  const fallback = [btnStart, btnAlbum, btnPause, btnAlbumBack].find((b) => !b.hidden && b.offsetParent !== null)
  fallback?.focus()
}

function resumeAudio(): void {
  if (save.muted || !audio) return
  if (audio.state === 'suspended') void audio.resume().catch(() => {})
}

function loadSave(): void {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const decoded = decode(raw)
    save = decoded.save
    damaged = decoded.damaged
  } catch {
    save = decode(null).save
    damaged = false
    storageDenied = true
  }
  if (damaged && !storageDenied) persist()
}

function persist(): void {
  if (storageDenied) return
  try {
    window.localStorage.setItem(STORAGE_KEY, encode(save))
  } catch {
    storageDenied = true
    syncHome()
    announce('本次进度仅在此页保留')
  }
}

function ensureAudio(): void {
  if (audio || save.muted) return
  try {
    audio = new window.AudioContext()
    void audio.resume().catch(() => {})
  } catch {
    audio = null
  }
}

function tone(freq: number, duration: number, type: OscillatorType, gain: number, delay: number): void {
  if (!audio || save.muted || audio.state !== 'running') return
  const t0 = audio.currentTime + delay
  const osc = audio.createOscillator()
  const amp = audio.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  amp.gain.setValueAtTime(0.0001, t0)
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.02)
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)
  osc.connect(amp)
  amp.connect(audio.destination)
  osc.start(t0)
  osc.stop(t0 + duration + 0.02)
}

function playDelivery(): void {
  tone(659, 0.12, 'sine', 0.05, 0)
  tone(880, 0.18, 'sine', 0.045, 0.1)
}

function playWhistle(): void {
  tone(330, 0.3, 'triangle', 0.05, 0)
  tone(392, 0.3, 'triangle', 0.04, 0.12)
}

function playBlocked(): void {
  tone(180, 0.1, 'triangle', 0.025, 0)
}

function canInput(): boolean {
  return scene === 'game' && !paused && !resultOpen && state !== null && state.phase === 'playing' && !anim.active
}

function renderSea(): void {
  if (scene !== 'game' || !state) return
  const now = performance.now()
  const shaking = shakeStart > 0 && now - shakeStart < ANIM_MS
  const progress = shaking
    ? (now - shakeStart) / ANIM_MS
    : anim.active ? (now - anim.start) / anim.duration : 1
  sea.render({
    rows: levels[state.level].rows,
    boat: state.boat,
    boatFrom: anim.active ? anim.from : state.boat,
    progress,
    remaining: state.remaining,
    tide: state.tide,
    shake: shaking,
    reducedMotion: reducedMotion(),
  })
}

function drawLoop(): void {
  if (loopRaf) return
  const tick = (): void => {
    const now = performance.now()
    const shaking = shakeStart > 0 && now - shakeStart < ANIM_MS
    if (anim.active && now - anim.start >= anim.duration) {
      anim.active = false
      if (state?.phase === 'won') playWhistle()
      afterMove()
    }
    renderSea()
    if (anim.active || shaking) loopRaf = requestAnimationFrame(tick)
    else loopRaf = 0
  }
  loopRaf = requestAnimationFrame(tick)
}

function stopDrawing(): void {
  if (loopRaf) cancelAnimationFrame(loopRaf)
  loopRaf = 0
  anim.active = false
  shakeStart = 0
}

function finishAnimation(): void {
  if (!anim.active) return
  anim.active = false
  if (loopRaf) cancelAnimationFrame(loopRaf)
  loopRaf = 0
  afterMove()
  renderSea()
}

function showScene(next: Scene): void {
  scene = next
  homeEl.hidden = next !== 'home'
  albumEl.hidden = next !== 'album'
  gameEl.hidden = next !== 'game'
  if (next !== 'game') stopDrawing()
  if (next === 'album') renderAlbum()
  if (next === 'home') syncHome()
}

function syncHome(): void {
  btnStart.textContent = isResumable(save.active) ? '继续投递' : '开始投递'
  if (damaged) {
    restoreNote.hidden = false
    restoreNote.textContent = '存档损坏，已恢复为初始进度。'
  } else if (storageDenied) {
    restoreNote.hidden = false
    restoreNote.textContent = '本次进度仅在此页保留'
  } else {
    restoreNote.hidden = true
  }
}

function syncSoundButtons(): void {
  const on = !save.muted
  btnSound.textContent = `声音：${on ? '开' : '关'}`
  btnSound.setAttribute('aria-pressed', String(on))
  btnMute.textContent = `静音：${on ? '关' : '开'}`
  btnMute.setAttribute('aria-pressed', String(!on))
}

function tideText(s: State): string {
  const rows = levels[s.level].rows
  const hasA = rows.some((r) => r.includes('A'))
  const hasB = rows.some((r) => r.includes('B'))
  if (!hasA && !hasB) return '本海图无潮门'
  return s.tide === 'high'
    ? '涨潮 · 涨门 A 开放，下次退门 B'
    : '退潮 · 退门 B 开放，下次涨门 A'
}

function computeHint(s: State | null): string {
  if (!s) return ''
  if (s.phase === 'won') return '完成归港，邮戳已加盖'
  if (s.phase === 'lost') return '航次已用尽，可撤销或重来'
  if (s.remaining.length === 0) {
    if (s.level === 0 && s.boat === levels[0].rows[0].length - 1) {
      return '向下划，停在灯塔完成归港'
    }
    return '信件已送完，停在灯塔完成归港'
  }
  if (s.level === 0 && s.moves.length === 0) return '向右划，路过信封就能投递'
  if (levels[s.level].rows.some((r) => r.includes('A') || r.includes('B'))) {
    return s.tide === 'high' ? '当前涨门开放，退门关闭' : '当前退门开放，涨门关闭'
  }
  return '沿直线滑行，遇礁石或海界停下'
}

function updateHint(): void {
  hintEl.textContent = hintOverride ?? computeHint(state)
}

function updateHUD(): void {
  const s = state
  if (!s) return
  const level = levels[s.level]
  const total = level.rows.join('').split('M').length - 1
  levelName.textContent = `第${s.level + 1}关 · ${CHAPTERS[Math.min(2, Math.floor(s.level / 4))]}`
  deliveredCount.textContent = `${total - s.remaining.length}/${total}`
  movesLeft.textContent = String(Math.max(0, level.limit - s.moves.length))
  tideInfo.textContent = tideText(s)
  btnUndo.disabled = s.moves.length === 0 || s.phase === 'won'
  updateHint()
}

function pathCells(levelIndex: number, from: number, to: number): number[] {
  const rows = levels[levelIndex].rows
  const cols = rows[0].length
  const c0 = from % cols
  const r0 = Math.floor(from / cols)
  const c1 = to % cols
  const r1 = Math.floor(to / cols)
  const out: number[] = []
  if (r0 === r1) {
    const step = c1 > c0 ? 1 : -1
    for (let c = c0 + step; c !== c1 + step; c += step) out.push(r0 * cols + c)
  } else if (c0 === c1) {
    const step = r1 > r0 ? 1 : -1
    for (let r = r0 + step; r !== r1 + step; r += step) out.push(r * cols + c0)
  }
  return out
}

function enterLevel(index: number, resume: State | null = null): void {
  stopDrawing()
  drag = null
  hintOverride = null
  if (resume) {
    state = resume
  } else {
    state = start(index)
    save = record(save, state)
    persist()
  }
  paused = false
  resultOpen = false
  pauseOverlay.hidden = true
  resultOverlay.hidden = true
  gameEl.inert = false
  anim = { active: false, from: state.boat, to: state.boat, start: 0, duration: ANIM_MS }
  showScene('game')
  updateHUD()
  renderSea()
  if (resume?.phase === 'lost') openResult()
}

function applyMove(dir: Dir): void {
  if (!canInput() || !state) return
  hintOverride = null
  const before = state
  const after = move(before, dir)
  if (after === before) {
    hintOverride = '方向被挡住：礁石、海界或关闭的潮门，航次不变'
    hintEl.textContent = hintOverride
    if (!reducedMotion()) shakeStart = performance.now()
    drawLoop()
    playBlocked()
    announce('此方向被阻挡，未消耗航次')
    return
  }

  const delivered = after.remaining.length < before.remaining.length
  save = record(save, after)
  persist()
  state = after

  const path = pathCells(before.level, before.boat, after.boat)
  const cols = levels[before.level].rows[0].length
  const lighthouseOnPath = path.find((i) => i !== before.boat && levels[before.level].rows[Math.floor(i / cols)]?.[i % cols] === 'H')
  if (lighthouseOnPath !== undefined && lighthouseOnPath !== after.boat) {
    hintOverride = '经过灯塔不算靠岸，必须停在上面'
  }

  if (reducedMotion()) {
    anim.active = false
    updateHUD()
    renderSea()
    if (delivered) playDelivery()
    if (after.phase === 'won') playWhistle()
    afterMove()
  } else {
    anim = { active: true, from: before.boat, to: after.boat, start: performance.now(), duration: ANIM_MS }
    if (delivered) playDelivery()
    drawLoop()
    updateHUD()
    renderSea()
  }
}

function afterMove(): void {
  const s = state
  if (!s) return
  updateHUD()
  if (s.phase === 'won' || s.phase === 'lost') openResult()
}

function openResult(): void {
  const s = state
  if (!s || resultOpen) return
  resultOpen = true
  const won = s.phase === 'won'
  const level = levels[s.level]
  const last = s.level === levels.length - 1
  const got = won ? stampsFor(s.level, s.moves.length) : 0
  const best = save.best[s.level] ?? 0

  btnResultPrimary.disabled = false
  resultStamp.textContent = won ? '✦'.repeat(Math.max(1, got)) : '✕'
  resultTitle.textContent = won ? (last ? '航线全部完成' : '投递完成') : '本次未完成'
  if (won && last) {
    const total = save.best.reduce((sum, b, i) => sum + (b > 0 ? stampsFor(i, b) : 0), 0)
    resultDetail.textContent = `本关 ${s.moves.length} 航次 · 最短 ${level.par} · 获得 ${got} 枚\n历史最好 ${best || '—'} 航次 · 累计 ${total}/36 枚邮戳`
    resultPrimaryAction = 'album'
    btnResultPrimary.textContent = '回邮册'
  } else if (won) {
    resultDetail.textContent = `本关 ${s.moves.length} 航次 · 最短 ${level.par} · 获得 ${got} 枚\n历史最好 ${best || '—'} 航次`
    resultPrimaryAction = 'next'
    btnResultPrimary.textContent = '下一关'
  } else {
    resultDetail.textContent = (s.remaining.length > 0
      ? `还有 ${s.remaining.length} 封信未送达，航次已用尽。`
      : '信件已送完，但船没有停在灯塔。') + '\n可撤销一步或重来本关。'
    resultPrimaryAction = 'undo'
    btnResultPrimary.textContent = '撤销'
    btnResultPrimary.disabled = s.moves.length === 0
  }
  btnResultSecondary.textContent = won ? '重玩本关' : '重来'
  btnResultAlbum.hidden = resultPrimaryAction === 'album'

  focusReturn = document.activeElement as HTMLElement
  resultOverlay.hidden = false
  gameEl.inert = true
  btnResultPrimary.focus()
  announce(won ? '投递完成' : '本次未完成')
}

function closeResult(): void {
  resultOpen = false
  resultOverlay.hidden = true
  gameEl.inert = false
  restoreFocus()
}

function setPaused(value: boolean, message?: string): void {
  if (scene !== 'game' || resultOpen) return
  if (value) {
    drag = null
    finishAnimation()
    if (resultOpen) return
  }
  paused = value
  pauseOverlay.hidden = !value
  gameEl.inert = value
  if (value) {
    focusReturn = document.activeElement as HTMLElement
    btnResume.focus()
    announce(message ?? '已暂停')
  } else {
    restoreFocus()
    announce('已继续')
  }
}

function doUndo(): void {
  if (anim.active || !state || state.moves.length === 0 || state.phase === 'won') return
  const next = undo(state)
  if (next === state) return
  state = next
  save = record(save, next)
  persist()
  hintOverride = null
  updateHUD()
  renderSea()
  announce('已撤销上一步')
}

function restartLevel(): void {
  if (anim.active || !state) return
  if (!confirmDiscard()) return
  enterLevel(state.level)
}

function chooseLevel(index: number): void {
  if (!confirmDiscard()) return
  ensureAudio()
  enterLevel(index)
}

function goHome(): void {
  if (resultOpen) closeResult()
  paused = false
  pauseOverlay.hidden = true
  gameEl.inert = false
  focusReturn = null
  showScene('home')
  btnStart.focus()
}

function renderAlbum(): void {
  const max = unlocked(save)
  albumPages.replaceChildren()
  for (let chapterIndex = 0; chapterIndex < CHAPTERS.length; chapterIndex += 1) {
    const ch = { name: CHAPTERS[chapterIndex], from: chapterIndex * 4 }
    const section = document.createElement('section')
    section.className = 'chapter'
    const heading = document.createElement('h2')
    heading.textContent = ch.name
    section.append(heading)
    const grid = document.createElement('div')
    grid.className = 'tickets'
    for (let i = ch.from; i < ch.from + 4; i += 1) {
      const open = i <= max
      const ticket = document.createElement(open ? 'button' : 'div')
      ticket.className = open ? 'ticket' : 'ticket locked'
      if (open) ticket.setAttribute('type', 'button')

      const top = document.createElement('div')
      top.className = 'ticket-top'
      const num = document.createElement('span')
      num.className = 'ticket-num'
      num.textContent = `第 ${i + 1} 关`
      const stampCount = document.createElement('span')
      stampCount.className = 'ticket-stamps'
      const best = save.best[i] ?? 0
      stampCount.textContent = best > 0 ? '✦'.repeat(stampsFor(i, best)) : '·'
      top.append(num, stampCount)

      const meta = document.createElement('div')
      meta.className = 'ticket-meta'
      meta.textContent = open
        ? (best > 0 ? `最好 ${best} 航次 · 点击重玩` : `最短 ${levels[i].par} · 点击出航`)
        : '通关前一关解锁'

      ticket.append(top, meta)
      if (open) ticket.addEventListener('click', () => chooseLevel(i))
      grid.append(ticket)
    }
    section.append(grid)
    albumPages.append(section)
  }
}

function trapFocus(event: KeyboardEvent, container: HTMLElement): void {
  if (event.key !== 'Tab') return
  const items = Array.from(container.querySelectorAll<HTMLElement>('button:not([disabled])'))
    .filter((b) => !b.hidden && b.offsetParent !== null)
  if (items.length === 0) return
  const first = items[0]
  const last = items[items.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

function pointerPoint(event: PointerEvent): { x: number, y: number } {
  const rect = canvas.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

function bindListeners(): void {
  btnStart.addEventListener('click', () => {
    ensureAudio()
    const active = save.active
    if (isResumable(active)) enterLevel(active.level, active)
    else enterLevel(unlocked(save))
  })

  btnAlbum.addEventListener('click', () => { ensureAudio(); showScene('album') })
  btnAlbumBack.addEventListener('click', () => showScene('home'))

  btnSound.addEventListener('click', () => {
    save = { ...save, muted: !save.muted }
    persist()
    syncSoundButtons()
    if (save.muted) { if (audio) void audio.suspend() } else { ensureAudio(); resumeAudio() }
    announce(save.muted ? '已静音' : '已开启声音')
  })

  btnMute.addEventListener('click', () => {
    save = { ...save, muted: !save.muted }
    persist()
    syncSoundButtons()
    if (save.muted) { if (audio) void audio.suspend() } else { ensureAudio(); resumeAudio() }
    announce(save.muted ? '已静音' : '已开启声音')
  })

  btnPause.addEventListener('click', () => setPaused(true))
  btnResume.addEventListener('click', () => setPaused(false))
  btnHome.addEventListener('click', goHome)
  btnUndo.addEventListener('click', () => { ensureAudio(); doUndo() })
  btnRestart.addEventListener('click', () => { ensureAudio(); restartLevel() })

  for (const button of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-dir]'))) {
    button.addEventListener('click', () => {
      ensureAudio()
      const d = button.dataset.dir
      if (d === 'up' || d === 'down' || d === 'left' || d === 'right') applyMove(d)
    })
  }

  btnResultPrimary.addEventListener('click', () => {
    if (resultPrimaryAction === 'undo') { closeResult(); doUndo(); return }
    if (resultPrimaryAction === 'album') { closeResult(); showScene('album'); return }
    closeResult()
    if (state) enterLevel(Math.min(state.level + 1, levels.length - 1))
  })
  btnResultSecondary.addEventListener('click', () => { closeResult(); restartLevel() })
  btnResultAlbum.addEventListener('click', () => { closeResult(); showScene('album') })

  canvas.addEventListener('pointerdown', (event) => {
    if (!canInput()) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const p = pointerPoint(event)
    const result = reducePointer(drag, {
      phase: 'down', pointerId: event.pointerId, x: p.x, y: p.y, primary: event.isPrimary,
    })
    drag = result.state
    if (drag) canvas.setPointerCapture(event.pointerId)
    event.preventDefault()
  })

  canvas.addEventListener('pointermove', (event) => {
    if (!canInput() || drag === null) return
    const p = pointerPoint(event)
    drag = reducePointer(drag, {
      phase: 'move', pointerId: event.pointerId, x: p.x, y: p.y, primary: event.isPrimary,
    }).state
  })

  canvas.addEventListener('pointerup', (event) => {
    if (drag === null) return
    const p = pointerPoint(event)
    const result = reducePointer(drag, {
      phase: 'up', pointerId: event.pointerId, x: p.x, y: p.y, primary: event.isPrimary,
    })
    drag = null
    event.preventDefault()
    if (result.dir) { ensureAudio(); applyMove(result.dir) }
  })

  canvas.addEventListener('pointercancel', (event) => {
    const p = pointerPoint(event)
    drag = reducePointer(drag, {
      phase: 'cancel', pointerId: event.pointerId, x: p.x, y: p.y, primary: event.isPrimary,
    }).state
  })

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (event.repeat || resultOpen) return
      if (scene === 'game') { setPaused(!paused); event.preventDefault() }
      return
    }
    if (resultOpen) { trapFocus(event, resultOverlay); return }
    if (paused) { trapFocus(event, pauseOverlay); return }
    if (!canInput() || event.altKey || event.ctrlKey || event.metaKey) return
    const dir = directionFromKey(event.key, event.repeat)
    if (dir) {
      ensureAudio()
      applyMove(dir)
      event.preventDefault()
    }
  })

  const suspendForBackground = (message: string): void => {
    drag = null
    if (paused) { if (audio) void audio.suspend(); return }
    finishAnimation()
    if (scene === 'game' && !resultOpen) setPaused(true, message)
    if (audio) void audio.suspend()
  }

  window.addEventListener('blur', () => suspendForBackground('失焦已暂停'))
  window.addEventListener('focus', () => resumeAudio())
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspendForBackground('切到后台已暂停')
    else resumeAudio()
  })
}

loadSave()
syncSoundButtons()
bindListeners()
showScene('home')
