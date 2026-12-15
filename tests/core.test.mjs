import test from 'node:test'
import assert from 'node:assert/strict'
import { levels, start, move, undo, unlocked, record, encode, decode, stampsFor } from '../src/core.ts'

test('start：出生点、剩余浮标、涨潮、空航次、进行中', () => {
  const s = start(0)
  assert.equal(s.level, 0)
  assert.equal(s.boat, 0)
  assert.deepEqual(s.remaining, [2])
  assert.equal(s.tide, 'high')
  assert.deepEqual(s.moves, [])
  assert.equal(s.phase, 'playing')
  assert.equal(s.stamps, 0)
  assert.throws(() => start(-1), RangeError)
  assert.throws(() => start(levels.length), RangeError)
  assert.throws(() => start(1.5), RangeError)
})

test('首关：向右送浮标归右上角，再向下归港，3 枚', () => {
  const s = start(0)
  const r = move(s, 'right')
  assert.equal(r.boat, 4)
  assert.deepEqual(r.remaining, [])
  assert.equal(r.tide, 'low')
  assert.deepEqual(r.moves, ['right'])
  assert.equal(r.phase, 'playing')
  const w = move(r, 'down')
  assert.equal(w.boat, 24)
  assert.equal(w.phase, 'won')
  assert.deepEqual(w.moves, ['right', 'down'])
  assert.equal(w.stamps, 3)
  assert.equal(move(w, 'left'), w, '胜局冻结')
})

test('无位移与非法方向：返回原对象，不消耗航次', () => {
  const s = start(0)
  assert.equal(move(s, 'left'), s)
  assert.equal(move(s, 'up'), s)
  assert.equal(move(s, 'sideways'), s)
})

test('末步优先：第 5 关右左下右右上下真实末步获胜，同前缀末步向左失败', () => {
  let s = start(4)
  for (const d of ['right', 'left', 'down', 'right', 'right', 'up', 'down']) s = move(s, d)
  assert.equal(s.phase, 'won', '真实末步获胜，不靠合成局面')
  assert.equal(s.moves.length, 7)
  assert.equal(s.stamps, 1)

  let t = start(4)
  for (const d of ['right', 'left', 'down', 'right', 'right', 'up', 'left']) t = move(t, d)
  assert.equal(t.phase, 'lost', '同前缀末步向左失败')
  assert.equal(t.moves.length, 7)
  assert.equal(move(t, 'down'), t, '终局冻结')
})

test('右左右下：4 步过关得 1 枚（超 par 大于 1 步）', () => {
  let s = start(0)
  for (const d of ['right', 'left', 'right', 'down']) s = move(s, d)
  assert.equal(s.phase, 'won')
  assert.equal(s.stamps, 1)
})

test('涨门：涨潮可穿、退潮关闭；穿门后投递并归港', () => {
  let s = start(4)
  assert.equal(s.tide, 'high')
  s = move(s, 'down') // (0,0)->(2,0)，脚下 bumper
  assert.equal(s.boat, 10)
  assert.equal(s.tide, 'low')
  s = move(s, 'right') // 退潮 A 关闭，停在 (2,1)
  assert.equal(s.boat, 11)
  assert.equal(s.tide, 'high')
  s = move(s, 'right') // 涨潮穿 A、投递 M(2,3)
  assert.equal(s.boat, 14)
  assert.deepEqual(s.remaining, [])
  assert.equal(s.tide, 'low')
  s = move(s, 'down') // 归港
  assert.equal(s.boat, 24)
  assert.equal(s.phase, 'won')
  assert.equal(s.stamps, 3)
})

test('退门：退潮可穿并投递；涨潮从右侧被挡回', () => {
  let s = start(5)
  s = move(s, 'down') // ->(2,0)，退潮
  assert.equal(s.tide, 'low')
  s = move(s, 'right') // 退潮穿 B，投递 M(2,3)
  assert.equal(s.boat, 14)
  assert.deepEqual(s.remaining, [])
  assert.equal(s.tide, 'high')
  const back = move(s, 'left') // 涨潮 B 关闭，停在 (2,3)
  assert.equal(back.boat, 13)
})

test('undo：初始与胜局返回原对象；其余移除末步并重放', () => {
  const s0 = start(0)
  assert.equal(undo(s0), s0)
  const s1 = move(s0, 'right')
  assert.deepEqual(undo(s1), s0)
  const won = move(s1, 'down')
  assert.equal(undo(won), won)

  const s2 = move(move(s0, 'right'), 'left')
  assert.deepEqual(s2.boat, 0)
  assert.deepEqual(s2.moves, ['right', 'left'])
  assert.deepEqual(undo(s2), s1)

  let lost = s0
  for (const d of ['right', 'left', 'right', 'left', 'right']) lost = move(lost, d)
  assert.equal(lost.phase, 'lost')
  const back = undo(lost)
  assert.equal(back.phase, 'playing')
  assert.deepEqual(back.moves, ['right', 'left', 'right', 'left'])
  assert.equal(back.boat, 0)
})

test('stampsFor：0 步 0，par 3，par+1 2，其余 1；非法关抛错', () => {
  assert.equal(stampsFor(0, 0), 0)
  assert.equal(stampsFor(0, 1), 1)
  assert.equal(stampsFor(0, 2), 3)
  assert.equal(stampsFor(0, 3), 2)
  assert.equal(stampsFor(0, 4), 1)
  assert.throws(() => stampsFor(-1, 2), RangeError)
  assert.throws(() => stampsFor(99, 2), RangeError)
})

test('unlocked：连续通关的最大可玩下标', () => {
  const save = { v: 1, best: levels.map(() => 0), active: null, muted: false }
  assert.equal(unlocked(save), 0)
  save.best[0] = 2
  assert.equal(unlocked(save), 1)
  save.best[1] = 3
  assert.equal(unlocked(save), 2)
  for (let i = 0; i < levels.length; i++) save.best[i] = levels[i].par
  assert.equal(unlocked(save), levels.length - 1)
})

test('record：进行中/负局存续局，胜局更新最优并清空续局，null 清续局', () => {
  const save = { v: 1, best: levels.map(() => 0), active: null, muted: true }
  const playing = move(start(0), 'right')
  const r1 = record(save, playing)
  assert.deepEqual(r1.active, playing)
  assert.equal(r1.best[0], 0)
  assert.equal(r1.muted, true)

  let win = start(0)
  win = move(win, 'right')
  win = move(win, 'down')
  const r2 = record(save, win)
  assert.equal(r2.best[0], 2)
  assert.equal(r2.active, null)

  let slow = start(0)
  for (const d of ['right', 'left', 'right', 'down']) slow = move(slow, d)
  const r3 = record(r2, slow)
  assert.equal(r3.best[0], 2, '保留历史最优')

  const r4 = record(r3, null)
  assert.equal(r4.active, null)
  assert.equal(r4.best[0], 2)
  assert.equal(r4.muted, true)
})

test('record：锁定关原样返回', () => {
  const save = { v: 1, best: levels.map(() => 0), active: null, muted: false }
  const lockedState = start(5)
  assert.equal(record(save, lockedState), save)
})

test('encode/decode：正常档往返一致，active 仅存 level 与 moves', () => {
  const save = { v: 1, best: [2, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], active: null, muted: true }
  save.active = move(start(0), 'right')
  const raw = encode(save)
  const parsed = JSON.parse(raw)
  assert.deepEqual(Object.keys(parsed.active).sort(), ['level', 'moves'])
  const out = decode(raw)
  assert.equal(out.damaged, false)
  assert.deepEqual(out.save, save)
})

test('decode：末步恰为 lost 的合法续局完整恢复（成绩、设置、历史、撤销）', () => {
  const base = { v: 1, best: levels.map(() => 0), active: null, muted: false }
  let win = start(0)
  win = move(move(win, 'right'), 'down') // 首关右下胜
  let save = { ...record(base, win), muted: true } // best=2, muted=true
  assert.equal(save.best[0], 2)

  let lost = start(0)
  for (const d of ['right', 'left', 'right', 'left', 'right']) lost = move(lost, d) // 重玩负局
  assert.equal(lost.phase, 'lost', '末步恰为 lost')
  save = record(save, lost)

  const out = decode(encode(save))
  assert.equal(out.damaged, false, '不得误判坏档')
  assert.deepEqual(out.save, save, '全状态无损恢复')
  assert.equal(out.save.best[0], 2, '成绩保留')
  assert.equal(out.save.muted, true, '设置保留')
  assert.deepEqual(out.save.active.moves, ['right', 'left', 'right', 'left', 'right'], '历史保留')
  assert.equal(out.save.active.phase, 'lost')
  const back = undo(out.save.active)
  assert.equal(back.phase, 'playing', '撤销可用')
  assert.deepEqual(back.moves, ['right', 'left', 'right', 'left'])
})

test('decode(null)：默认无损档', () => {
  const out = decode(null)
  assert.equal(out.damaged, false)
  assert.deepEqual(out.save.best, levels.map(() => 0))
  assert.equal(out.save.active, null)
  assert.equal(out.save.muted, false)
})

test('decode 坏档：全部返回默认且 damaged=true，不抛出', () => {
  const bad = [
    '{',
    '[]',
    '5',
    'null',
    '{"v":2,"best":[],"muted":false,"active":null}',
    '{"v":1,"best":[],"muted":false,"active":null}',
    '{"v":1,"best":[2.5,0,0,0,0,0,0,0,0,0,0,0],"muted":false,"active":null}',
    '{"v":1,"best":[0,3,0,0,0,0,0,0,0,0,0,0],"muted":false,"active":null}',
    '{"v":1,"best":[0,0,0,0,0,0,0,0,0,0,0,99],"muted":false,"active":null}',
    '{"v":1,"best":[1,0,0,0,0,0,0,0,0,0,0,0],"muted":false,"active":null}',
    '{"v":1,"best":[2,0,0,0,0,0,0,0,0,0,0,0],"muted":"no","active":null}',
    '{"v":1,"best":[0,0,0,0,0,0,0,0,0,0,0,0],"muted":false,"active":{"level":5,"moves":[]}}',
    '{"v":1,"best":[0,0,0,0,0,0,0,0,0,0,0,0],"muted":false,"active":{"level":0,"moves":["nope"]}}',
    '{"v":1,"best":[0,0,0,0,0,0,0,0,0,0,0,0],"muted":false,"active":{"level":0,"moves":["right","down","left"]}}',
    '{"v":1,"best":[0,0,0,0,0,0,0,0,0,0,0,0],"muted":false,"active":{"level":0,"moves":["right","down"]}}',
    '{"v":1,"best":[0,0,0,0,0,0,0,0,0,0,0,0],"muted":false,"active":{"level":0,"moves":["right","left","right","left","right","left"]}}',
    '{"v":1,"best":[0,0,0,0,0,0,0,0,0,0,0,0],"muted":false,"active":{"level":0,"moves":["left"]}}',
    '{"v":1,"best":[0,0,0,0,0,0,0,0,0,0,0,0],"muted":false,"active":{}}',
  ]
  for (const raw of bad) {
    let out
    assert.doesNotThrow(() => { out = decode(raw) }, raw)
    assert.equal(out.damaged, true, raw)
    assert.deepEqual(out.save.best, levels.map(() => 0), raw)
    assert.equal(out.save.active, null, raw)
  }
})
