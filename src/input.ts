// 可独立验证的手势识别：纯内存逻辑，不读取 DOM、时钟或规则模块。
// 契约见 TECHNICAL-ARCHITECTURE.md，方向语义与 src/core.ts 的 Dir 一致但不导入它。

export type Dir = 'up' | 'right' | 'down' | 'left'
export type Point = { x: number, y: number }

export type PointerPhase = 'down' | 'move' | 'up' | 'cancel'
export type PointerSample = {
  phase: PointerPhase
  pointerId: number
  x: number
  y: number
  primary: boolean
}

export type DragState = { pointerId: number, start: Point } | null
export type PointerResult = { state: DragState, dir: Dir | null }

// 主轴至少 18 CSS px，且至少为次轴的 1.2 倍，否则视为点击或斜滑取消。
export const MIN_DRAG_PX = 18
export const AXIS_RATIO = 1.2

export function directionFromDrag(start: Point, end: Point): Dir | null {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const ax = Math.abs(dx)
  const ay = Math.abs(dy)
  const major = Math.max(ax, ay)
  const minor = Math.min(ax, ay)

  if (major < MIN_DRAG_PX) return null
  if (major < minor * AXIS_RATIO) return null

  if (ax > ay) return dx > 0 ? 'right' : 'left'
  if (ay > ax) return dy > 0 ? 'down' : 'up'
  return null
}

export function directionFromKey(key: string, repeat = false): Dir | null {
  if (repeat) return null
  switch (key) {
    case 'ArrowRight': case 'd': case 'D': return 'right'
    case 'ArrowLeft': case 'a': case 'A': return 'left'
    case 'ArrowDown': case 's': case 'S': return 'down'
    case 'ArrowUp': case 'w': case 'W': return 'up'
    default: return null
  }
}

// 单一指针拖拽的状态归约。move 不改变起点；多指与取消都会丢弃手势。
export function reducePointer(state: DragState, input: PointerSample): PointerResult {
  const idle: PointerResult = { state, dir: null }

  switch (input.phase) {
    case 'down': {
      // 已有手势时又来一根手指：判为多指并取消。
      if (state !== null) return { state: null, dir: null }
      if (!input.primary) return idle
      return { state: { pointerId: input.pointerId, start: at(input.x, input.y) }, dir: null }
    }
    case 'up': {
      if (state === null || state.pointerId !== input.pointerId) return idle
      const dir = directionFromDrag(state.start, at(input.x, input.y))
      return { state: null, dir }
    }
    case 'cancel': {
      if (state === null || state.pointerId !== input.pointerId) return idle
      return { state: null, dir: null }
    }
    case 'move':
      return idle
  }
}

function at(x: number, y: number): Point {
  return { x, y }
}
