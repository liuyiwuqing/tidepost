import test from 'node:test'
import assert from 'node:assert/strict'
import {
  directionFromDrag,
  directionFromKey,
  reducePointer,
  MIN_DRAG_PX,
  AXIS_RATIO,
} from '../src/input.ts'

const at = (x, y) => ({ x, y })
const drag = (x1, y1, x2, y2) => directionFromDrag(at(x1, y1), at(x2, y2))
const ptr = (phase, x, y, pointerId = 1, primary = true) => ({ phase, x, y, pointerId, primary })

test('点击：按下与释放同点不产生方向', () => {
  assert.equal(drag(100, 100, 100, 100), null)
  assert.equal(drag(100, 100, 100.5, 100.5), null)
})

test('阈值：小于 18px 不触发，达到 18px 触发', () => {
  assert.equal(drag(0, 0, MIN_DRAG_PX - 0.01, 0), null)
  assert.equal(drag(0, 0, -MIN_DRAG_PX + 0.01, 0), null)
  assert.equal(drag(0, 0, 0, MIN_DRAG_PX - 0.01), null)
  assert.equal(drag(0, 0, MIN_DRAG_PX, 0), 'right')
  assert.equal(drag(0, 0, -MIN_DRAG_PX, 0), 'left')
  assert.equal(drag(0, 0, 0, MIN_DRAG_PX), 'down')
  assert.equal(drag(0, 0, 0, -MIN_DRAG_PX), 'up')
})

test('四向：水平与垂直位移各归其位', () => {
  assert.equal(drag(50, 50, 120, 50), 'right')
  assert.equal(drag(50, 50, -20, 50), 'left')
  assert.equal(drag(50, 50, 50, 120), 'down')
  assert.equal(drag(50, 50, 50, -20), 'up')
})

test('斜滑：主轴达到次轴 1.2 倍才生效', () => {
  assert.equal(drag(0, 0, 40, 10), 'right')
  assert.equal(drag(0, 0, 10, 40), 'down')
  assert.equal(drag(0, 0, -40, -10), 'left')
  assert.equal(drag(0, 0, -10, -40), 'up')
  assert.equal(AXIS_RATIO, 1.2)
  assert.equal(drag(0, 0, 30, 26), null)
  assert.equal(drag(0, 0, 26, 30), null)
  assert.equal(drag(0, 0, 40, 40), null)
  assert.equal(drag(0, 0, 0, 0), null)
})

test('斜滑：未达位移阈值时即便满足比例也不触发', () => {
  assert.equal(drag(0, 0, 12, 4), null)
  assert.equal(drag(0, 0, 17, 0), null)
})

test('斜滑边界：18×15 正好达到 1.2 倍可通过，18×16 未达取消', () => {
  assert.equal(drag(0, 0, 18, 15), 'right')
  assert.equal(drag(0, 0, -18, 15), 'left')
  assert.equal(drag(0, 0, 18, -15), 'right')
  assert.equal(drag(0, 0, 15, 18), 'down')
  assert.equal(drag(0, 0, 18, 16), null)
  assert.equal(drag(0, 0, -18, 16), null)
  assert.equal(drag(0, 0, 16, 18), null)
})

test('方向键与 WASD 映射四向，未知键返回 null', () => {
  assert.equal(directionFromKey('ArrowRight'), 'right')
  assert.equal(directionFromKey('ArrowLeft'), 'left')
  assert.equal(directionFromKey('ArrowDown'), 'down')
  assert.equal(directionFromKey('ArrowUp'), 'up')
  assert.equal(directionFromKey('d'), 'right')
  assert.equal(directionFromKey('a'), 'left')
  assert.equal(directionFromKey('s'), 'down')
  assert.equal(directionFromKey('w'), 'up')
  assert.equal(directionFromKey('Enter'), null)
  assert.equal(directionFromKey('Escape'), null)
})

test('重复输入：按键 repeat 为真时忽略', () => {
  assert.equal(directionFromKey('ArrowRight', true), null)
  assert.equal(directionFromKey('ArrowUp', true), null)
  assert.equal(directionFromKey('ArrowRight', false), 'right')
})

test('指针按下与释放产生一个方向，并清空拖拽态', () => {
  const down = reducePointer(null, ptr('down', 10, 10))
  assert.equal(down.dir, null)
  assert.deepEqual(down.state, { pointerId: 1, start: at(10, 10) })
  const up = reducePointer(down.state, ptr('up', 60, 10))
  assert.equal(up.dir, 'right')
  assert.equal(up.state, null)
})

test('取消事件：pointercancel 清除拖拽且不产生方向', () => {
  const down = reducePointer(null, ptr('down', 10, 10))
  const cancel = reducePointer(down.state, ptr('cancel', 90, 10))
  assert.equal(cancel.dir, null)
  assert.equal(cancel.state, null)
  const after = reducePointer(cancel.state, ptr('up', 90, 10))
  assert.equal(after.dir, null)
})

test('多指：第二根手指按下时取消当前拖拽', () => {
  const down = reducePointer(null, ptr('down', 10, 10, 1))
  const second = reducePointer(down.state, ptr('down', 60, 10, 2))
  assert.equal(second.dir, null)
  assert.equal(second.state, null)
  const up = reducePointer(second.state, ptr('up', 90, 10, 1))
  assert.equal(up.dir, null)
})

test('非主指针被忽略，不进入拖拽态', () => {
  const down = reducePointer(null, ptr('down', 10, 10, 3, false))
  assert.equal(down.dir, null)
  assert.equal(down.state, null)
  const up = reducePointer(down.state, ptr('up', 90, 10, 3, false))
  assert.equal(up.dir, null)
})

test('重复输入：重复释放或错误指针释放不触发', () => {
  const down = reducePointer(null, ptr('down', 10, 10, 1))
  const wrong = reducePointer(down.state, ptr('up', 90, 10, 2))
  assert.equal(wrong.dir, null)
  assert.deepEqual(wrong.state, down.state)
  const up = reducePointer(wrong.state, ptr('up', 90, 10, 1))
  assert.equal(up.dir, 'right')
  const again = reducePointer(up.state, ptr('up', 90, 10, 1))
  assert.equal(again.dir, null)
  assert.equal(again.state, null)
})

test('指针路径覆盖点击、阈值与四向', () => {
  const cases = [
    [10, 10, 10, 10, null],
    [10, 10, 22, 10, null],
    [10, 10, 28, 10, 'right'],
    [10, 10, -8, 10, 'left'],
    [10, 10, 10, 28, 'down'],
    [10, 10, 10, -8, 'up'],
  ]
  for (const [x1, y1, x2, y2, expected] of cases) {
    const down = reducePointer(null, ptr('down', x1, y1))
    const up = reducePointer(down.state, ptr('up', x2, y2))
    assert.equal(up.dir, expected)
  }
})
