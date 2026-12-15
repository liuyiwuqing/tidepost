// 潮汐邮局 · 纯函数规则核心
// 不读取时钟、随机数、文件、DOM 或平台对象；所有数组与记录按不可变值处理。

import { levels } from './levels.ts'

export type Dir = 'up' | 'right' | 'down' | 'left'
export type Level = { name: string, rows: string[], par: number, limit: number }
export type State = {
  level: number,
  boat: number,
  remaining: number[],
  tide: 'high' | 'low',
  moves: Dir[],
  phase: 'playing' | 'won' | 'lost',
  stamps: number,
}
export type Save = { v: 1, best: number[], active: State | null, muted: boolean }

export { levels }

const DIRS: readonly Dir[] = ['up', 'right', 'down', 'left']
const VEC: Record<Dir, readonly [number, number]> = {
  up: [-1, 0],
  right: [0, 1],
  down: [1, 0],
  left: [0, -1],
}

function levelAt(level: number): Level {
  if (!Number.isInteger(level) || level < 0 || level >= levels.length) {
    throw new RangeError('invalid level')
  }
  return levels[level]
}

function colsOf(level: Level): number {
  return level.rows[0].length
}

function flatOf(level: Level): string {
  return level.rows.join('')
}

function charAt(level: Level, index: number): string {
  return flatOf(level)[index]
}

// 滑行终点：沿 d 直到下一格越界、为礁或为当前关闭的潮门。
// 脚下格的门是否关闭不影响离开，只检查“下一格”。
function slideTo(level: Level, from: number, d: Dir, tide: 'high' | 'low'): number {
  const cols = colsOf(level)
  const rowsCount = level.rows.length
  const [dr, dc] = VEC[d]
  let r = Math.floor(from / cols)
  let c = from % cols
  let cur = from
  for (;;) {
    const nr = r + dr
    const nc = c + dc
    if (nr < 0 || nr >= rowsCount || nc < 0 || nc >= cols) break
    const ch = level.rows[nr][nc]
    if (ch === '#') break
    if (ch === 'A' && tide !== 'high') break
    if (ch === 'B' && tide !== 'low') break
    r = nr
    c = nc
    cur = nr * cols + nc
  }
  return cur
}

// 从 from 滑到 to 经过的全部格号（含首尾），用于投递沿途浮标。
function pathBetween(level: Level, from: number, to: number, d: Dir): number[] {
  const cols = colsOf(level)
  const [dr, dc] = VEC[d]
  const out: number[] = []
  let r = Math.floor(from / cols)
  let c = from % cols
  for (;;) {
    out.push(r * cols + c)
    if (r * cols + c === to) break
    r += dr
    c += dc
  }
  return out
}

function hasLegalMove(level: Level, boat: number, tide: 'high' | 'low'): boolean {
  for (const d of DIRS) {
    if (slideTo(level, boat, d, tide) !== boat) return true
  }
  return false
}

function unlockedFrom(best: readonly number[]): number {
  let u = 0
  while (u < levels.length - 1 && best[u] > 0) u++
  return u
}

function defaultSave(): Save {
  return { v: 1, best: levels.map(() => 0), active: null, muted: false }
}

export function stampsFor(level: number, moves: number): number {
  const l = levelAt(level)
  if (!Number.isInteger(moves) || moves <= 0) return 0
  if (moves === l.par) return 3
  if (moves === l.par + 1) return 2
  return 1
}

export function start(level: number): State {
  const l = levelAt(level)
  const flat = flatOf(l)
  const boat = flat.indexOf('S')
  const remaining: number[] = []
  for (let i = 0; i < flat.length; i++) {
    if (flat[i] === 'M') remaining.push(i)
  }
  return { level, boat, remaining, tide: 'high', moves: [], phase: 'playing', stamps: 0 }
}

export function move(s: State, d: Dir): State {
  if (s.phase !== 'playing') return s
  if (!DIRS.includes(d)) return s
  const level = levelAt(s.level)
  const target = slideTo(level, s.boat, d, s.tide)
  if (target === s.boat) return s

  const delivered = new Set(pathBetween(level, s.boat, target, d))
  const remaining = s.remaining.filter((i) => !delivered.has(i))
  const moves = [...s.moves, d]
  const tide: 'high' | 'low' = s.tide === 'high' ? 'low' : 'high'

  // 先判胜（末步优先），再判航次耗尽，最后判无合法移动。
  if (remaining.length === 0 && charAt(level, target) === 'H') {
    return { ...s, boat: target, remaining, tide, moves, phase: 'won', stamps: stampsFor(s.level, moves.length) }
  }
  if (moves.length >= level.limit || !hasLegalMove(level, target, tide)) {
    return { ...s, boat: target, remaining, tide, moves, phase: 'lost', stamps: 0 }
  }
  return { ...s, boat: target, remaining, tide, moves, phase: 'playing', stamps: 0 }
}

export function undo(s: State): State {
  if (s.phase === 'won' || s.moves.length === 0) return s
  let cur = start(s.level)
  for (let i = 0; i < s.moves.length - 1; i++) {
    cur = move(cur, s.moves[i])
  }
  return cur
}

export function unlocked(save: Save): number {
  return unlockedFrom(save.best)
}

export function record(save: Save, s: State | null): Save {
  if (s === null) return { ...save, active: null }
  if (s.level > unlocked(save)) return save
  if (s.phase === 'won') {
    const best = save.best.slice()
    const prev = best[s.level]
    if (prev === 0 || s.moves.length < prev) best[s.level] = s.moves.length
    return { ...save, best, active: null }
  }
  return { ...save, active: s }
}

export function encode(save: Save): string {
  const active = save.active === null
    ? null
    : { level: save.active.level, moves: save.active.moves }
  return JSON.stringify({ v: 1, best: save.best, muted: save.muted, active })
}

export function decode(raw: string | null): { save: Save, damaged: boolean } {
  const def = defaultSave()
  if (raw === null) return { save: def, damaged: false }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { save: def, damaged: true }
    }
    const obj = parsed as Record<string, unknown>
    if (obj.v !== 1) return { save: def, damaged: true }

    if (!Array.isArray(obj.best) || obj.best.length !== levels.length) {
      return { save: def, damaged: true }
    }
    const best: number[] = []
    for (let i = 0; i < levels.length; i++) {
      const b: unknown = obj.best[i]
      if (typeof b !== 'number' || !Number.isInteger(b) || b < 0 || b > levels[i].limit) {
        return { save: def, damaged: true }
      }
      if (b > 0 && b < levels[i].par) return { save: def, damaged: true }
      best.push(b)
    }
    let seenZero = false
    for (const b of best) {
      if (b === 0) seenZero = true
      else if (seenZero) return { save: def, damaged: true }
    }

    if (typeof obj.muted !== 'boolean') return { save: def, damaged: true }

    if (!('active' in obj)) return { save: def, damaged: true }
    let active: State | null = null
    if (obj.active !== null) {
      const aRaw: unknown = obj.active
      if (typeof aRaw !== 'object' || aRaw === null || Array.isArray(aRaw)) {
        return { save: def, damaged: true }
      }
      const a = aRaw as Record<string, unknown>
      if (typeof a.level !== 'number' || !Number.isInteger(a.level) || a.level < 0 || a.level >= levels.length) {
        return { save: def, damaged: true }
      }
      if (a.level > unlockedFrom(best)) return { save: def, damaged: true }
      if (!Array.isArray(a.moves)) return { save: def, damaged: true }
      if (a.moves.length > levels[a.level].limit) return { save: def, damaged: true }

      let cur = start(a.level)
      for (const dRaw of a.moves) {
        if (typeof dRaw !== 'string' || !DIRS.includes(dRaw as Dir)) return { save: def, damaged: true }
        if (cur.phase !== 'playing') return { save: def, damaged: true }
        const next = move(cur, dRaw as Dir)
        if (next === cur) return { save: def, damaged: true }
        cur = next
      }
      // 末步恰为 lost 是合法续局（可撤销），只有 won 不可作为续局。
      if (cur.phase === 'won') return { save: def, damaged: true }
      active = cur
    }

    return { save: { v: 1, best, active, muted: obj.muted }, damaged: false }
  } catch {
    return { save: def, damaged: true }
  }
}
