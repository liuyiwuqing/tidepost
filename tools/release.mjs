// 独立项目本地候选与回退，沿用工作室 release.mjs 的归档、绑定、校验与日志结构。
// 差异：命令清单为本仓 qa.mjs 实际执行的 7 条；不复制 studio shared-assets（本作全为原创程序化图形与合成音效）。
import {
  appendFileSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
} from 'node:fs'
import { execFileSync } from 'node:child_process'
import { stripVTControlCharacters } from 'node:util'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { hash, inventory, read, source } from './files.mjs'

const [action, arg] = process.argv.slice(2)
const project = read('studio.json')
const pkg = read('package.json')
const pointer = 'releases/local-preview.json'
const selected = existsSync(pointer) ? read(pointer) : null
const current = selected?.version ?? null
const historyFile = 'releases/history.jsonl'
const EXPECTED = [
  'pnpm list --depth=0',
  'pnpm typecheck',
  'pnpm test',
  'pnpm build:web',
  'pnpm build:douyin',
  'pnpm build:wechat',
  'node --test tests/native.test.mjs',
]
function previousSelection(version) {
  if (!existsSync(historyFile)) {
    assert.equal(selected, null, 'missing selection history')
    return
  }
  const records = readFileSync(historyFile, 'utf8').trim().split('\n').map((line) => JSON.parse(line))
  assert.deepEqual(records.at(-1), selected, 'preview pointer and history disagree')
  return records.findLast((row) => row.version === version && row.binding)
}
function dir(v) {
  if (typeof v !== 'string' || !/^\d+\.\d+\.\d+$/.test(v)) throw Error('need x.y.z')
  return 'releases/v' + v
}
function verifyReport(qa, version, targets, base, screenshots) {
  if ('version' in qa) assert.equal(qa.version, version, 'QA version')
  assert.equal(qa.status, 'PASS', 'QA status')
  assert.equal(qa.scope, 'local only', 'QA scope')
  assert.deepEqual(qa.commands.map(({ cmd }) => cmd), EXPECTED, 'QA commands')
  for (const step of qa.commands) assert.equal(step.exit, 0, 'QA exit ' + step.cmd)
  const header = stripVTControlCharacters(qa.commands[0].log)
    .split(/\r?\n/)
    .find((line) => line.trim() && !line.startsWith('Legend:'))
  assert.equal(header?.split(/\s+/)[0], pkg.name + '@' + version, 'QA package version')
  assert.ok(targets.length > 0 && new Set(targets).size === targets.length, 'QA targets')
  assert.deepEqual(Object.keys(qa.builds), targets, 'QA targets')
  for (const t of targets) {
    assert.ok(['web', 'douyin', 'wechat'].includes(t), 'unknown target')
    const files = inventory(base + '/' + t)
    const entry = t === 'web' ? 'index.html' : 'game.js'
    assert.ok(files.some((f) => f.path === entry && f.size > 0), 'missing ' + entry)
    const size = files.reduce((sum, file) => sum + file.size, 0)
    assert.deepEqual(qa.builds[t], { target: t, size, files }, 'QA builds ' + t)
  }
  if (targets.includes('web')) {
    assert.ok(qa.screenshots?.length, 'empty screenshots')
    assert.deepEqual(qa.screenshots, inventory(screenshots), 'QA screenshots')
  }
}
function verify(version) {
  const path = dir(version)
  const base = path + '/bundle'
  const manifest = path + '/manifest.json'
  assert.deepEqual(inventory(base), read(manifest), 'archive manifest')
  const qaPath = base + '/test-report.json'
  const qa = read(qaPath)
  const metadata = base + '/candidate.json'
  const candidate = existsSync(metadata) ? read(metadata) : null
  const targets = candidate ? candidate.targets : project.targets
  verifyReport(qa, version, targets, base, base + '/screenshots')
  for (const t of ['web', 'douyin', 'wechat']) {
    assert.equal(existsSync(base + '/' + t), targets.includes(t), 'archive targets')
  }
  assert.deepEqual(read(base + '/sizes.json'), qa.builds, 'archive sizes')
  assert.ok(readFileSync(base + '/submission.md', 'utf8').startsWith('# v' + version + ' '), 'submission version')
  const binding = {
    qaPath,
    qaSha256: hash(qaPath),
    buildsSha256: hash(base + '/sizes.json'),
    manifestSha256: hash(manifest),
  }
  if (candidate) {
    assert.equal(candidate.name, pkg.name, 'candidate name')
    assert.equal(candidate.version, version, 'candidate version')
    assert.equal(candidate.qaSha256, binding.qaSha256, 'candidate QA digest')
    for (const file of ['package.json', 'studio.json']) {
      const sources = qa.sources.filter((s) => s.path === file)
      assert.deepEqual(sources, [{ path: file, sha256: candidate.sources[file] }], 'QA source ' + file)
    }
  }
  return binding
}
function verifySelection(version) {
  const binding = verify(version)
  const previous = previousSelection(version)
  if (previous) assert.deepEqual(binding, previous.binding, 'previous binding')
  return binding
}
function pack() {
  const qa = read('output/qa.json')
  verifyReport(qa, pkg.version, project.targets, 'dist', 'qa')
  assert.deepEqual(qa.sources, source())
  const path = dir(pkg.version)
  mkdirSync('releases', { recursive: true })
  mkdirSync(path)
  const base = path + '/bundle'
  mkdirSync(base)
  const text = (name, body) => writeFileSync(base + '/' + name, body + '\n', { flag: 'wx' })
  for (const t of project.targets) cpSync('dist/' + t, base + '/' + t, { recursive: true })
  copyFileSync('output/qa.json', base + '/test-report.json')
  text(
    'candidate.json',
    JSON.stringify(
      {
        name: pkg.name,
        version: pkg.version,
        targets: project.targets,
        qaSha256: hash(base + '/test-report.json'),
        sources: {
          'package.json': hash('package.json'),
          'studio.json': hash('studio.json'),
        },
      },
      null,
      2,
    ),
  )
  if (project.targets.includes('web')) cpSync('qa', base + '/screenshots', { recursive: true })
  text('sizes.json', JSON.stringify(qa.builds, null, 2))
  let revision = '无项目提交，未打标签'
  if (existsSync('.git'))
    try {
      const sha = execFileSync('git', ['rev-parse', '--verify', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] })
        .toString()
        .trim()
      const tags = execFileSync('git', ['tag', '--points-at', sha]).toString().trim().split('\n')
      revision = sha + ' 标签 ' + (tags.includes('v' + pkg.version) ? '已存在，需核对工作区' : '未创建')
    } catch {
      revision = '无可用提交或标签未核验'
    }
  text('CHANGELOG.md', readFileSync('CHANGELOG.md', 'utf8'))
  text(
    'submission.md',
    [
      '# v' + pkg.version + ' 本地候选，未上传、未审核',
      revision,
      '项目简介草稿（未作平台宣传）',
      '    ' + project.idea,
      '目标 ' + project.targets.join(' / '),
      '本地测试见 test-report.json，包体和哈希见 sizes.json。',
      '素材来源：全部为本地原创 Canvas 矢量绘制与 Node 合成 WAV，无第三方素材与远程资源。',
      '截图 screenshots/ 为 0.1.0 Web 本地实测证据，不代表 0.2.0 原生 IDE 或真机证据。',
      '- [ ] 需 Owner 提供正式抖音/微信 AppID 与主体、类目、备案/版号适用性确认',
      '- [ ] 双端 IDE 编译、模拟器交互、Android/iPhone 真机、上传与审核均 NOT STARTED/BLOCKED',
      '- [ ] 逐端填写审核说明、测试入口和客服渠道，复核版本与更新日志',
    ].join('\n\n'),
  )
  text(
    'campaign.md',
    '# 运营草案，未发布\n分享标题草案 ' +
      pkg.name +
      ' · 短局航海解谜\n亮点假设（待验证）：一次划行投递沿途信件，潮门每步交替。\n' +
      '仅使用已核实的产品画面；未制作平台宣传视频，未配置分享素材与数据统计。',
  )
  writeFileSync(path + '/manifest.json', JSON.stringify(inventory(base), null, 2))
  console.log('verified local candidate', verify(pkg.version))
}
if (action === 'pack') pack()
else if (action === 'select' || action === 'rollback') {
  const version = arg
  const binding = verifySelection(version)
  if (action === 'rollback' && (!current || version === current || !selected.history.includes(version)))
    throw Error('need previous selection')
  const history = current ? [...selected.history, current] : []
  const change = { at: new Date().toISOString(), action, from: current, version, history, binding }
  const tmp = pointer + '.' + process.pid
  writeFileSync(tmp, JSON.stringify(change, null, 2), { flag: 'wx' })
  appendFileSync(historyFile, JSON.stringify(change) + '\n')
  renameSync(tmp, pointer)
  console.log(change)
} else if (action === 'serve' || action === 'status') {
  if (!current) throw Error('no local preview selected')
  const binding = verifySelection(current)
  if ('binding' in selected) assert.deepEqual(binding, selected.binding, 'preview binding')
  console.log(JSON.stringify({ version: current, binding }, null, 2))
  if (action === 'serve') {
    const base = dir(current) + '/bundle'
    if (!existsSync(base + '/web/index.html')) throw Error('no web target')
    const app = await preview({
      configFile: false,
      build: { outDir: resolve(base + '/web') },
      preview: { host: '127.0.0.1', port: arg === '--random-port' ? 0 : undefined },
    })
    app.printUrls()
  }
} else throw Error('pack | select x.y.z | rollback x.y.z | status | serve')
