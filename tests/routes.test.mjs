import test from 'node:test'
import assert from 'node:assert/strict'
import { levels, start, move, stampsFor } from '../src/core.ts'

// 独立 BFS 求解器：只用于测试，不进入运行时依赖；忽略 limit 以取真实最短航次。
const DIRS = ['up', 'right', 'down', 'left']
const VEC = { up: [-1, 0], right: [0, 1], down: [1, 0], left: [0, -1] }

function slideTo(level, from, d, tide) {
  const cols = level.rows[0].length
  const rows = level.rows.length
  const [dr, dc] = VEC[d]
  let r = Math.floor(from / cols)
  let c = from % cols
  let cur = from
  for (;;) {
    const nr = r + dr
    const nc = c + dc
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) break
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

function pathBetween(level, from, to, d) {
  const cols = level.rows[0].length
  const [dr, dc] = VEC[d]
  const out = []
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

function rawStart(level) {
  const flat = level.rows.join('')
  const remaining = new Set()
  for (let i = 0; i < flat.length; i++) if (flat[i] === 'M') remaining.add(i)
  return { boat: flat.indexOf('S'), remaining, tide: 'high' }
}

function isWin(level, boat, remaining) {
  return remaining.size === 0 && level.rows.join('')[boat] === 'H'
}

function key(boat, remaining, tide) {
  return boat + '|' + [...remaining].sort((a, b) => a - b).join(',') + '|' + tide
}

function bfs(level) {
  const init = rawStart(level)
  if (isWin(level, init.boat, init.remaining)) return { par: 0, path: [] }
  const seen = new Set([key(init.boat, init.remaining, init.tide)])
  const queue = [{ boat: init.boat, remaining: init.remaining, tide: init.tide, path: [] }]
  let head = 0
  while (head < queue.length) {
    const cur = queue[head++]
    for (const d of DIRS) {
      const target = slideTo(level, cur.boat, d, cur.tide)
      if (target === cur.boat) continue
      const cells = pathBetween(level, cur.boat, target, d)
      const remaining = new Set(cur.remaining)
      for (const i of cells) remaining.delete(i)
      const tide = cur.tide === 'high' ? 'low' : 'high'
      const path = [...cur.path, d]
      if (isWin(level, target, remaining)) return { par: path.length, path }
      const k = key(target, remaining, tide)
      if (seen.has(k)) continue
      seen.add(k)
      queue.push({ boat: target, remaining, tide, path })
    }
  }
  return null
}

test('12 张海图结构合法且互不相同', () => {
  assert.equal(levels.length, 12)
  const maps = new Set()
  for (const lv of levels) {
    const w = lv.rows[0].length
    assert.ok(w >= 5 && w <= 7)
    assert.ok(lv.rows.length >= 5 && lv.rows.length <= 7)
    for (const row of lv.rows) {
      assert.equal(row.length, w)
      for (const ch of row) assert.ok('.#SMHAB'.includes(ch), '非法字符 ' + ch)
    }
    const flat = lv.rows.join('')
    assert.equal([...flat].filter((c) => c === 'S').length, 1, '单船')
    assert.equal([...flat].filter((c) => c === 'H').length, 1, '单港')
    const mCount = [...flat].filter((c) => c === 'M').length
    assert.ok(mCount >= 1 && mCount <= 4, '浮标 1..4')
    assert.equal(maps.has(flat), false, '海图重复')
    maps.add(flat)
  }
})

test('12 关最优解：BFS par 与声明一致，重放可胜且得 3 枚', () => {
  for (let i = 0; i < levels.length; i++) {
    const lv = levels[i]
    const sol = bfs(lv)
    assert.ok(sol, '第 ' + i + ' 关无解')
    assert.equal(sol.par, lv.par, '第 ' + i + ' 关 par 不符，BFS=' + sol.par + ' 声明=' + lv.par)
    assert.equal(lv.limit, lv.par + 3, '第 ' + i + ' 关 limit 不符')
    let s = start(i)
    for (const d of sol.path) s = move(s, d)
    assert.equal(s.phase, 'won', '第 ' + i + ' 关重放未胜')
    assert.equal(s.moves.length, sol.par)
    assert.equal(s.stamps, 3)
  }
})

function gateCells(level) {
  const out = []
  level.rows.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === 'A' || ch === 'B') out.push([r, c])
  }))
  return out
}

function disableGate(level, r, c) {
  const rows = level.rows.slice()
  rows[r] = rows[r].slice(0, c) + '#' + rows[r].slice(c + 1)
  return { ...level, rows }
}

test('反事实禁门：第 5/6/12 关的门为必经', () => {
  for (const i of [4, 5, 11]) {
    const lv = levels[i]
    const gates = gateCells(lv)
    assert.ok(gates.length > 0, '第 ' + i + ' 关应有门')
    for (const [r, c] of gates) {
      const altered = disableGate(lv, r, c)
      const sol = bfs(altered)
      assert.ok(sol === null || sol.par > lv.limit, '第 ' + i + ' 关门(' + r + ',' + c + ')并非必经')
    }
  }
})

test('第 6 关最短解在退潮穿过退门 B', () => {
  const lv = levels[5]
  const sol = bfs(lv)
  assert.ok(sol)
  const flat = lv.rows.join('')
  let passed = false
  let s = rawStart(lv)
  for (const d of sol.path) {
    const target = slideTo(lv, s.boat, d, s.tide)
    if (target !== s.boat) {
      const cells = pathBetween(lv, s.boat, target, d)
      if (s.tide === 'low' && cells.some((i) => flat[i] === 'B')) passed = true
      const remaining = new Set(s.remaining)
      for (const i of cells) remaining.delete(i)
      s = { boat: target, remaining, tide: s.tide === 'high' ? 'low' : 'high' }
    }
  }
  assert.equal(passed, true)
})

test('终关：含两类门、par>=7、两类门均在最短解上', () => {
  const lv = levels[11]
  const flat = lv.rows.join('')
  assert.ok(flat.includes('A') && flat.includes('B'))
  assert.ok(lv.par >= 7)
  const sol = bfs(lv)
  assert.ok(sol)
  const crossed = new Set()
  let s = rawStart(lv)
  for (const d of sol.path) {
    const target = slideTo(lv, s.boat, d, s.tide)
    if (target !== s.boat) {
      const cells = pathBetween(lv, s.boat, target, d)
      for (const i of cells) {
        if (flat[i] === 'A') crossed.add('A')
        if (flat[i] === 'B') crossed.add('B')
      }
      const remaining = new Set(s.remaining)
      for (const i of cells) remaining.delete(i)
      s = { boat: target, remaining, tide: s.tide === 'high' ? 'low' : 'high' }
    }
  }
  assert.deepEqual([...crossed].sort(), ['A', 'B'])
})

// 真正的“穿过灯塔”：H 出现在滑行路径的内部格，不含出发格与落点格。
// 同时用核心 move 复核该步未判胜（中途穿过不算靠岸）。
function passesThroughH(index, path) {
  const level = levels[index]
  const flat = level.rows.join('')
  const h = flat.indexOf('H')
  let core = start(index)
  let found = false
  for (const d of path) {
    const before = core
    const after = move(core, d)
    if (after === before) continue
    const interior = pathBetween(level, before.boat, after.boat, d).slice(1, -1)
    if (interior.includes(h)) {
      assert.notEqual(after.phase, 'won', '中途穿过灯塔不应判胜')
      found = true
    }
    core = after
  }
  return found
}

test('章节方形规格：1-4 为 5x5，5-8 为 5x5/6x6，9-12 为 6x6/7x7', () => {
  for (let i = 0; i < levels.length; i++) {
    const lv = levels[i]
    const h = lv.rows.length
    const w = lv.rows[0].length
    assert.equal(h, w, '第 ' + i + ' 关必须方形，实为 ' + h + 'x' + w)
    if (i <= 3) assert.equal(h, 5, '第 ' + i + ' 关应 5x5')
    else if (i <= 7) assert.ok(h === 5 || h === 6, '第 ' + i + ' 关应 5x5 或 6x6')
    else assert.ok(h === 6 || h === 7, '第 ' + i + ' 关应 6x6 或 7x7')
  }
})

test('章节门与站：7-8 关用潮门，9-12 关每关两类门且 2-4 站', () => {
  for (let i = 6; i < levels.length; i++) {
    const flat = levels[i].rows.join('')
    if (i >= 8) {
      const mCount = [...flat].filter((c) => c === 'M').length
      assert.ok(mCount >= 2 && mCount <= 4, '第 ' + i + ' 关应 2-4 站，实为 ' + mCount)
    }
    if (i <= 7) {
      assert.ok(flat.includes('A') || flat.includes('B'), '第 ' + i + ' 关应使用潮门')
    } else {
      assert.ok(flat.includes('A') && flat.includes('B'), '第 ' + i + ' 关应含两类门')
    }
  }
})

test('中后段挑战：7-11 关 par 约 4-7 且最短解各不相同', () => {
  const paths = []
  for (let i = 6; i <= 10; i++) {
    const sol = bfs(levels[i])
    assert.ok(sol, '第 ' + i + ' 关无解')
    assert.ok(sol.par >= 4 && sol.par <= 7, '第 ' + i + ' 关 par=' + sol.par + ' 不在 4-7')
    paths.push(sol.path.join(','))
  }
  assert.equal(new Set(paths).size, paths.length, '7-11 关最短解应各不相同')
})

test('至少一条最优解真正穿过灯塔（不含出发格与落点格）且未判胜', () => {
  const hits = []
  for (let i = 0; i < levels.length; i++) {
    const sol = bfs(levels[i])
    if (sol && passesThroughH(i, sol.path)) hits.push(i)
  }
  assert.ok(hits.length > 0, '需要至少一关最优解中途穿过灯塔')
})

test('真实可达路线：第 10 关停在退门上，门关闭后仍能驶离', () => {
  let s = start(9)
  s = move(s, 'down') // (0,0)->(2,0)，退潮
  assert.equal(s.tide, 'low')
  s = move(s, 'right') // 退潮停在 B(2,2)，随后涨潮 B 关闭
  assert.equal(s.boat, 16, '落在退门格上')
  assert.equal(s.tide, 'high', '脚下退门已关闭')
  assert.equal(s.phase, 'playing')
  const left = move(s, 'down') // 脚下门关闭仍可离开
  assert.notEqual(left.boat, s.boat, '门虽关闭仍能驶离')
  assert.equal(left.phase, 'playing')
})

test('真实可达路线：第 9 关一次滑行投递两个信封', () => {
  let s = start(8)
  for (const d of ['down', 'right', 'left', 'up']) s = move(s, d)
  assert.equal(s.boat, 0)
  assert.equal(s.remaining.length, 2, '滑行前剩两封')
  const after = move(s, 'right')
  assert.equal(after.remaining.length, 0, '一次滑行送达两封')
  assert.deepEqual(after.moves, ['down', 'right', 'left', 'up', 'right'])
})

test('邮册成绩：stampsFor 对 par / par+1 / 其他 / 0', () => {
  for (let i = 0; i < levels.length; i++) {
    assert.equal(stampsFor(i, 0), 0)
    assert.equal(stampsFor(i, levels[i].par), 3)
    assert.equal(stampsFor(i, levels[i].par + 1), 2)
    assert.equal(stampsFor(i, levels[i].limit), 1)
  }
})
