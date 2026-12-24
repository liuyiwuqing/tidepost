import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { build } from 'esbuild'
import { levels, start, move, record, encode, decode, stampsFor } from '../src/core.ts'

const TARGETS = ['douyin', 'wechat']
const DIRS = ['up', 'right', 'down', 'left']
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps

async function bundle(target) {
  const result = await build({
    entryPoints: ['native/' + target + '.game.ts'],
    bundle: true,
    platform: 'neutral',
    format: 'iife',
    target: 'es2018',
    charset: 'utf8',
    legalComments: 'none',
    write: false,
  })
  return result.outputFiles[0].text
}

const BUNDLES = Object.fromEntries(await Promise.all(TARGETS.map(async (t) => [t, await bundle(t)])))

function hostFactory(target, options = {}) {
  const dy = target === 'douyin'
  const info = options.info ?? {
    windowWidth: 390,
    windowHeight: 844,
    pixelRatio: 2,
    safeArea: { left: 0, right: 390, top: 47, bottom: 844 - 34 },
  }
  const saved = new Map(options.storage !== undefined ? [['tidepost.v1', options.storage]] : [])
  const events = {}
  const labels = new Map()
  const rects = []
  const strokes = []
  const ops = []
  const calls = { fill: 0, stroke: 0, text: 0, arc: 0, ellipse: 0, dash: 0, transform: 0 }
  let matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }
  const matrixStack = []
  const record = (kind, data = {}) => {
    const entry = { kind, ...data, m: { ...matrix } }
    ops.push(entry)
    return entry
  }
  const ctx = {
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'alphabetic',
    setTransform(a, b, c, d, e, f) {
      calls.transform++
      matrix = { a, b, c, d, e, f }
      Object.assign(this, matrix)
    },
    resetTransform() {
      calls.transform++
      matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }
      Object.assign(this, matrix)
    },
    clearRect(x, y, w, h) { record('clearRect', { x, y, w, h }) },
    fillRect(x, y, w, h) {
      calls.fill++
      const entry = record('fillRect', { x, y, w, h, style: this.fillStyle })
      if (x === 0 && y === 0 && w >= info.windowWidth && h >= info.windowHeight) {
        labels.clear(); rects.length = 0; strokes.length = 0; ops.length = 0; ops.push(entry)
      } else rects.push({ x, y, w, h })
    },
    strokeRect(x, y, w, h) {
      strokes.push({ x, y, w, h })
      record('strokeRect', { x, y, w, h, style: this.strokeStyle, lineWidth: this.lineWidth })
    },
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {},
    arc() { calls.arc++ },
    ellipse() { calls.ellipse++ },
    fill() {}, stroke() { calls.stroke++ },
    save() { matrixStack.push({ ...matrix }) },
    restore() { matrix = matrixStack.pop() ?? { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 } },
    translate(x, y) {
      matrix = { ...matrix, e: matrix.a * x + matrix.c * y + matrix.e, f: matrix.b * x + matrix.d * y + matrix.f }
    },
    rotate(angle) {
      if (!angle) return
      const cos = Math.cos(angle), sin = Math.sin(angle)
      matrix = {
        a: matrix.a * cos + matrix.c * sin, b: matrix.b * cos + matrix.d * sin,
        c: -matrix.a * sin + matrix.c * cos, d: -matrix.b * sin + matrix.d * cos,
        e: matrix.e, f: matrix.f,
      }
    },
    scale(x, y) {
      matrix = { a: matrix.a * x, b: matrix.b * x, c: matrix.c * y, d: matrix.d * y, e: matrix.e, f: matrix.f }
    },
    setLineDash() { calls.dash++ },
    fillText(text, x, y) {
      calls.text++
      labels.set(text, { x, y })
      record('fillText', { text, x, y })
    },
  }
  const canvas = { width: 0, height: 0, getContext: () => (options.noCtx ? null : ctx) }
  const audio = {
    src: '',
    play() { calls.play = (calls.play ?? 0) + 1 },
    stop() { calls.stop = (calls.stop ?? 0) + 1 },
    destroy() { calls.destroy = (calls.destroy ?? 0) + 1 },
    onError(fn) { events.audioError = fn },
  }
  const host = {
    createCanvas: () => canvas,
    createInnerAudioContext: options.noAudio ? undefined : () => audio,
    onTouchStart: (fn) => { events.start = fn },
    onTouchEnd: (fn) => { events.end = fn },
    onTouchCancel: (fn) => { events.cancel = fn },
    onShow: (fn) => { events.show = fn },
    onHide: (fn) => { events.hide = fn },
    onError: (fn) => { events.error = fn },
    getStorageSync: (k) => {
      if (options.throwGet) throw Error('get denied')
      return saved.get(k)
    },
    setStorageSync: (k, v) => {
      if (options.throwSet) throw Error('set denied')
      saved.set(k, v)
    },
    [dy ? 'getSystemInfoSync' : 'getWindowInfo']: () => info,
  }
  runInNewContext(BUNDLES[target], { [dy ? 'tt' : 'wx']: host, GameGlobal: {}, console }, { timeout: 3000 })
  const point = (x, y, identifier = 0) => dy
    ? { screenX: x, screenY: y, identifier }
    : { clientX: x, clientY: y, identifier }
  const api = {
    info, saved, events, labels, rects, strokes, ops, calls, canvas, audio,
    deviceRect(entry) {
      const { a, b, c, d, e, f } = entry.m
      const points = [
        [entry.x, entry.y],
        [entry.x + entry.w, entry.y],
        [entry.x, entry.y + entry.h],
        [entry.x + entry.w, entry.y + entry.h],
      ].map(([x, y]) => ({ x: a * x + c * y + e, y: b * x + d * y + f }))
      const xs = points.map((p) => p.x), ys = points.map((p) => p.y)
      return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }
    },
    devicePoint(entry) {
      const { a, b, c, d, e, f } = entry.m
      return { x: a * entry.x + c * entry.y + e, y: b * entry.x + d * entry.y + f }
    },
    state: () => (saved.has('tidepost.v1') ? decode(saved.get('tidepost.v1')).save : decode(null).save),
    raw: () => saved.get('tidepost.v1'),
    point,
    start: (...touches) => events.start({ changedTouches: touches }),
    end: (...touches) => events.end({ changedTouches: touches }),
    cancel: (...touches) => events.cancel?.({ changedTouches: touches }),
    tap(x, y, identifier = 0) {
      const p = point(x, y, identifier)
      events.start({ changedTouches: [p] })
      events.end({ changedTouches: [p] })
    },
    tapLabel(label, identifier = 0) {
      const at = labels.get(label)
      assert.ok(at, `未绘制按钮或文本：${label}`)
      api.tap(at.x, at.y, identifier)
    },
    textIncludes(fragment) {
      return [...labels.keys()].some((text) => text.includes(fragment))
    },
    swipe(x1, y1, x2, y2, identifier = 0) {
      events.start({ changedTouches: [point(x1, y1, identifier)] })
      events.end({ changedTouches: [point(x2, y2, identifier)] })
    },
    board() {
      const box = strokes
        .filter((r) => r.h > 100 && r.w > 100)
        .sort((a, b) => b.w * b.h - a.w * a.h)[0]
      assert.ok(box, '未绘制海图区域')
      return { ...box, cx: box.x + box.w / 2, cy: box.y + box.h / 2 }
    },
    swipeDir(dir, fromY) {
      const b = api.board()
      const y = fromY ?? b.cy
      const delta = { up: [0, -60], down: [0, 60], left: [-60, 0], right: [60, 0] }[dir]
      api.swipe(b.cx, y, b.cx + delta[0], y + delta[1])
    },
  }
  return api
}

// 仅用于测试的最短航次求解：引用真实 core.move，不复制规则语义。
function shortest(levelIndex) {
  const q = [{ s: start(levelIndex), path: [] }]
  const seen = new Set()
  for (let i = 0; i < q.length; i += 1) {
    const { s, path } = q[i]
    if (s.phase === 'won') return path
    for (const d of DIRS) {
      const next = move(s, d)
      if (next === s) continue
      const key = `${next.boat}:${next.tide}:${next.remaining.join(',')}`
      if (seen.has(key)) continue
      seen.add(key)
      q.push({ s: next, path: [...path, d] })
    }
  }
  throw Error('unsolvable ' + levelIndex)
}

for (const target of TARGETS) {
  test(`${target}：产物自包含、配置与预算合规、与源码编译一致`, () => {
    const dir = 'dist/' + target
    assert.ok(existsSync(dir + '/game.js'), '缺少 game.js')
    for (const f of ['game.js', 'game.json', 'project.config.json', 'tone-delivery.wav', 'tone-whistle.wav', 'tone-blocked.wav']) {
      assert.ok(existsSync(dir + '/' + f), '缺少 ' + f)
    }
    const js = readFileSync(dir + '/game.js', 'utf8')
    assert.equal(js, BUNDLES[target], '构建产物与入口源码不一致')
    assert.ok(js.includes(target === 'douyin' ? 'tt.' : 'wx.'))
    assert.equal((target === 'douyin' ? /\bwx\b/ : /\btt\b/).test(js), false)
    assert.equal(/\b(window|document)\b/.test(js), false)
    assert.equal(/https?:\/\//.test(js), false, '不得含远程地址')
    const config = JSON.parse(readFileSync(dir + '/project.config.json', 'utf8'))
    const game = JSON.parse(readFileSync(dir + '/game.json', 'utf8'))
    assert.equal(config.appid ?? '', '')
    assert.equal(game.deviceOrientation, 'portrait')
    if (target === 'wechat') assert.equal(config.compileType, 'game')
    let total = 0
    for (const f of ['game.js', 'game.json', 'project.config.json', 'tone-delivery.wav', 'tone-whistle.wav', 'tone-blocked.wav']) {
      const buf = readFileSync(dir + '/' + f)
      assert.ok(buf.length > 0)
      total += buf.length
      if (f.endsWith('.wav')) {
        assert.equal(buf.toString('ascii', 0, 4), 'RIFF')
        assert.equal(buf.toString('ascii', 8, 12), 'WAVE')
      }
    }
    assert.ok(total < 4 * 1024 * 1024, '主包超过 4MB 保守预算')
  })

  test(`${target}：首页与海图绘制、安全区内按钮`, () => {
    for (const info of [
      { windowWidth: 390, windowHeight: 844, pixelRatio: 2, safeArea: { left: 0, right: 390, top: 47, bottom: 844 - 34 } },
      { windowWidth: 844, windowHeight: 390, pixelRatio: 3, safeArea: { left: 47, right: 844 - 20, top: 8, bottom: 390 - 21 } },
    ]) {
      const h = hostFactory(target, { info })
      assert.ok(h.labels.has('潮汐邮局'))
      assert.ok(h.labels.has('邮戳 0/36 · 三章 12 关'))
      assert.ok(h.labels.has('开始投递'))
      assert.ok(h.labels.has('邮册'))
      assert.ok(h.labels.has('声音：开'))
      for (const label of ['开始投递', '邮册', '声音：开']) {
        const p = h.labels.get(label)
        assert.ok(p.x >= info.safeArea.left && p.x <= info.safeArea.right, label + ' 横向越出安全区')
        assert.ok(p.y >= info.safeArea.top && p.y <= info.safeArea.bottom, label + ' 纵向越出安全区')
      }
      h.tapLabel('开始投递')
      assert.ok(h.labels.has('第1关 · 风帆湾'))
      assert.ok(h.textIncludes('已送 0/1'))
      assert.ok(h.textIncludes('余 5 航次'))
      assert.ok(h.textIncludes('本海图无潮门'))
      assert.ok(h.calls.fill > 10 && h.calls.text > 5 && h.calls.transform > 0)
      assert.ok(h.calls.ellipse > 0, '海图浅滩与水纹应被绘制')
      const b = h.board()
      assert.ok(b.x >= info.safeArea.left && b.x + b.w <= info.safeArea.right)
      assert.ok(b.y >= info.safeArea.top && b.y + b.h <= info.safeArea.bottom)
      assert.equal(h.canvas.width, info.windowWidth * Math.min(2, info.pixelRatio))
    }
  })

  test(`${target}：方向按钮、滑动手势与首关三邮戳`, () => {
    const h = hostFactory(target)
    h.tapLabel('开始投递')
    h.tapLabel('→')
    assert.deepEqual(h.state().active.moves, ['right'])
    assert.ok(h.textIncludes('已送 1/1'))
    assert.ok(h.textIncludes('余 4 航次'))
    assert.ok((h.calls.play ?? 0) > 0, '投递应触发音效')
    h.tapLabel('↓')
    assert.equal(h.state().best[0], 2)
    assert.equal(h.state().active, null)
    assert.ok(h.labels.has('投递完成'))
    assert.ok(h.textIncludes('✦✦✦ 2 航次 · 最短 2 · 累计 3/36'))
    h.tapLabel('下一关')
    assert.ok(h.labels.has('第2关 · 风帆湾'))
    assert.deepEqual(h.state().active.moves, [])
    // 短划与斜划不生效，合法划动生效
    const b = h.board()
    h.swipe(b.cx, b.cy, b.cx + 10, b.cy)
    h.swipe(b.cx, b.cy, b.cx + 40, b.cy + 35)
    assert.deepEqual(h.state().active.moves, [])
    h.swipeDir('right')
    assert.deepEqual(h.state().active.moves, ['right'])
  })

  test(`${target}：撤销、重来确认、暂停、静音、邮册与首页`, () => {
    const h = hostFactory(target)
    h.tapLabel('开始投递')
    h.tapLabel('→')
    h.tapLabel('撤销')
    assert.deepEqual(h.state().active.moves, [])
    h.swipeDir('right')
    h.tapLabel('重来')
    assert.ok(h.labels.has('放弃当前路线？'), '路线风险时应确认')
    h.tapLabel('取消')
    assert.deepEqual(h.state().active.moves, ['right'], '取消不得放弃路线')
    h.tapLabel('重来')
    h.tapLabel('确定')
    assert.deepEqual(h.state().active.moves, [])
    h.tapLabel('暂停')
    assert.ok(h.labels.has('已暂停'))
    const before = h.state().active.moves.length
    h.swipeDir('right', h.board().y + 16)
    assert.equal(h.state().active.moves.length, before, '暂停时拒绝棋盘输入')
    h.tapLabel('继续')
    assert.equal(h.labels.has('已暂停'), false)
    h.tapLabel('声音：开')
    assert.equal(h.state().muted, true)
    assert.ok(h.labels.has('声音：关'))
    const plays = h.calls.play ?? 0
    h.swipeDir('right')
    assert.equal(h.calls.play ?? 0, plays, '静音时不播音效')
    h.tapLabel('暂停')
    h.tapLabel('回首页')
    assert.ok(h.labels.has('继续投递'))
    h.tapLabel('邮册')
    assert.ok(h.labels.has('航海邮册'))
    assert.ok(h.labels.has('第1关 ·'))
    assert.ok(h.labels.has('第2关 未解锁'))
    h.tapLabel('返回首页')
    assert.ok(h.labels.has('潮汐邮局'))
  })

  test(`${target}：失败路径与撤销补救`, () => {
    const h = hostFactory(target)
    h.tapLabel('开始投递')
    for (const d of ['right', 'left', 'right', 'left', 'right']) h.swipeDir(d)
    assert.equal(h.state().active.phase, 'lost')
    assert.ok(h.labels.has('本次未完成'))
    assert.ok(h.labels.has('撤销'))
    h.tapLabel('撤销')
    assert.equal(h.state().active.phase, 'playing')
    assert.equal(h.state().active.moves.length, 4)
    assert.equal(h.labels.has('本次未完成'), false)
  })

  test(`${target}：存档恢复、坏档保护与存储拒绝降级`, () => {
    const good = encode({ v: 1, best: [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], active: null, muted: true })
    const h = hostFactory(target, { storage: good })
    assert.deepEqual(h.state().best[0], 2)
    assert.equal(h.state().muted, true)
    assert.ok(h.labels.has('声音：关'))
    h.tapLabel('开始投递')
    assert.ok(h.labels.has('第2关 · 风帆湾'))

    const bad = hostFactory(target, { storage: '{坏档' })
    assert.ok(bad.labels.has('存档损坏，已恢复为初始进度'))
    assert.equal(bad.state().best.every((x) => x === 0), true)
    assert.ok(bad.raw()?.startsWith('{"v":1'))

    const denied = hostFactory(target, { throwSet: true })
    denied.tapLabel('开始投递')
    denied.swipeDir('right')
    assert.ok(denied.textIncludes('已送 1/1'), '写入被拒仍可本局游玩')
    assert.ok(denied.labels.has('本次进度仅在此局保留'))

    const readDenied = hostFactory(target, { throwGet: true })
    assert.ok(readDenied.textIncludes('存储不可用'))
  })

  test(`${target}：前后台暂停恢复与音频能力降级`, () => {
    const h = hostFactory(target)
    h.tapLabel('开始投递')
    h.swipeDir('right')
    const playsBefore = h.calls.play ?? 0
    assert.ok(playsBefore > 0)
    const destroysBeforeHide = h.calls.destroy ?? 0
    h.events.hide()
    assert.equal(h.calls.destroy, destroysBeforeHide + 1, '后台应销毁音频')
    h.swipeDir('left')
    assert.deepEqual(h.state().active.moves, ['right'], '后台不得响应输入')
    h.events.show()
    assert.ok(h.labels.has('已暂停'), '回到前台保持暂停，不自动恢复操作')
    h.tapLabel('继续')
    h.swipeDir('left')
    assert.deepEqual(h.state().active.moves, ['right', 'left'])

    const noAudio = hostFactory(target, { noAudio: true })
    noAudio.tapLabel('开始投递')
    noAudio.swipeDir('right')
    assert.deepEqual(noAudio.state().active.moves, ['right'], '无音频能力时静默降级')
    noAudio.events.hide()
    noAudio.events.show()

    const audioFail = hostFactory(target)
    audioFail.tapLabel('开始投递')
    audioFail.events.audioError()
    audioFail.swipeDir('right')
    assert.deepEqual(audioFail.state().active.moves, ['right'])

    const noCtx = hostFactory(target, { noCtx: true })
    assert.equal(noCtx.events.start, undefined, '无 2D 上下文时安全退出')
    noCtx.events.error?.({})
  })

  test(`${target}：12 关最短解三端规则一致，36/36 邮戳`, () => {
    const h = hostFactory(target)
    h.tapLabel('开始投递')
    let expected = record(decode(null).save, start(0))
    assert.equal(h.raw(), encode(expected), '首关开局存档一致')
    let total = 0
    for (let level = 0; level < levels.length; level += 1) {
      const route = shortest(level)
      for (const dir of route) {
        expected = record(expected, move(expected.active, dir))
        h.swipeDir(dir)
      }
      assert.equal(h.raw(), encode(expected), `第 ${level + 1} 关存档与纯规则一致`)
      assert.equal(h.state().best[level], route.length, `第 ${level + 1} 关最短航次`)
      total += stampsFor(level, route.length)
      if (level < levels.length - 1) {
        h.tapLabel('下一关')
        expected = record(expected, start(level + 1))
        assert.equal(h.raw(), encode(expected), `进入第 ${level + 2} 关存档一致`)
      }
    }
    assert.equal(total, 36, '累计邮戳 36/36')
    assert.ok(h.labels.has('航线全部完成'))
    assert.ok(h.textIncludes('累计 36/36'))
  })

  test(`${target}：海图清屏与变换落在棋盘内，标题保留且海图居中`, () => {
    for (const info of [
      { windowWidth: 390, windowHeight: 844, pixelRatio: 2, safeArea: { left: 0, right: 390, top: 47, bottom: 844 - 34 } },
      { windowWidth: 844, windowHeight: 390, pixelRatio: 3, safeArea: { left: 47, right: 844 - 20, top: 8, bottom: 390 - 21 } },
    ]) {
      const h = hostFactory(target, { info })
      h.tapLabel('开始投递')
      const dpr = Math.min(2, info.pixelRatio)
      const board = h.board()
      const boardDevice = { x: board.x * dpr, y: board.y * dpr, w: board.w * dpr, h: board.h * dpr }
      const within = (rect, outer) =>
        rect.x >= outer.x - 1e-6 && rect.y >= outer.y - 1e-6 &&
        rect.x + rect.w <= outer.x + outer.w + 1e-6 && rect.y + rect.h <= outer.y + outer.h + 1e-6
      const clears = h.ops.filter((o) => o.kind === 'clearRect')
      assert.ok(clears.length >= 1, '进入关卡后应清屏重绘海图')
      for (const clear of clears) {
        const rect = h.deviceRect(clear)
        assert.ok(near(clear.m.a, dpr) && near(clear.m.d, dpr), '清屏变换应保持 dpr 缩放')
        assert.ok(near(clear.m.e, boardDevice.x) && near(clear.m.f, boardDevice.y), '清屏原点应平移到棋盘左上角')
        assert.ok(within(rect, boardDevice), '清屏区域不得越出棋盘')
        assert.ok(
          near(rect.x, boardDevice.x) && near(rect.y, boardDevice.y) &&
          near(rect.w, boardDevice.w) && near(rect.h, boardDevice.h),
          '清屏区域应正好覆盖棋盘视口',
        )
      }
      const title = h.ops.find((o) => o.kind === 'fillText' && o.text === '第1关 · 风帆湾')
      assert.ok(title, '进入关卡应绘制标题')
      const titlePoint = h.devicePoint(title)
      assert.ok(titlePoint.y < boardDevice.y, '标题应位于棋盘上方')
      for (const clear of clears) {
        const rect = h.deviceRect(clear)
        const covered = titlePoint.x >= rect.x && titlePoint.x <= rect.x + rect.w &&
          titlePoint.y >= rect.y && titlePoint.y <= rect.y + rect.h
        assert.equal(covered, false, '清屏不得擦除标题')
      }
      const hint = h.ops.filter((o) => o.kind === 'fillText' && o.text.includes('向右划')).at(-1)
      assert.ok(hint, '应绘制底部提示')
      const hintPoint = h.devicePoint(hint)
      assert.ok(hintPoint.y > boardDevice.y + boardDevice.h, '提示应位于棋盘下方')
      assert.ok(near(hint.m.e, 0) && near(hint.m.f, 0), '海图渲染后应恢复宿主坐标系')
      const deep = h.ops.filter((o) => {
        if (o.kind !== 'fillRect' || o.style !== '#227B91') return false
        const rect = h.deviceRect(o)
        return within(rect, boardDevice) && near(rect.w, boardDevice.w) && near(rect.h, boardDevice.h)
      })
      assert.equal(deep.length, 1, '棋盘视口应填充不透明深海蓝底色，避免透明带')
      const paper = h.ops
        .filter((o) => o.kind === 'fillRect' && o.style === '#FFF6DF' && within(h.deviceRect(o), boardDevice))
        .sort((a, b) => b.w * b.h - a.w * a.h)[0]
      assert.ok(paper, '海图图纸应绘制在棋盘内')
      const paperRect = h.deviceRect(paper)
      assert.ok(near(paperRect.x + paperRect.w / 2, boardDevice.x + boardDevice.w / 2, 1e-3), '海图应水平居中于棋盘')
      assert.ok(near(paperRect.y + paperRect.h / 2, boardDevice.y + boardDevice.h / 2, 1e-3), '海图应垂直居中于棋盘')
    }
  })

  test(`${target}：首次无存档或空串不提示坏档，真实坏档仍恢复`, () => {
    for (const options of [{}, { storage: '' }]) {
      const fresh = hostFactory(target, options)
      assert.equal(fresh.textIncludes('存档损坏'), false, '首次空存储不得误报坏档')
      assert.deepEqual(fresh.state().best, Array(12).fill(0))
      if ('storage' in options) assert.equal(fresh.raw(), '', '空串按无档处理，不改写存档')
      fresh.tapLabel('开始投递')
      assert.deepEqual(fresh.state().active.moves, [])
      fresh.swipeDir('right')
      assert.deepEqual(fresh.state().active.moves, ['right'])
      assert.ok(fresh.raw()?.startsWith('{"v":1'))
    }
    const bad = hostFactory(target, { storage: '{坏档' })
    assert.ok(bad.labels.has('存档损坏，已恢复为初始进度'), '真实坏档仍需提示')
    assert.ok(bad.raw()?.startsWith('{"v":1'), '真实坏档仍重写默认档')
  })
}
