// 独立项目本地 QA：对齐工作室 qa.mjs 的报告结构与 PASS 门槛，命令按本仓实际能力裁剪。
// 结果仅表示本地自动化与构建 PASS；IDE 编译、真机、上传与发布另行签证。
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { read, inventory, source } from './files.mjs'

mkdirSync('output', { recursive: true })
const { targets } = read('studio.json')
const pkg = read('package.json')
for (const [name, version] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) {
  assert.equal(read('node_modules/' + name + '/package.json').version, version)
}
const report = {
  at: new Date().toISOString(),
  version: pkg.version,
  status: 'PARTIAL',
  scope: 'local only',
  commands: [],
  builds: {},
  sources: source(),
}
const save = () => writeFileSync('output/qa.json', JSON.stringify(report, null, 2))
save()
const checks = [
  'pnpm list --depth=0',
  'pnpm typecheck',
  'pnpm test',
  'pnpm build:web',
  'pnpm build:douyin',
  'pnpm build:wechat',
  'node --test tests/native.test.mjs',
]
for (const cmd of checks) {
  const [bin, ...args] = cmd.split(' ')
  const result = spawnSync(bin, args, { encoding: 'utf8', timeout: 120000 })
  const log = (result.stdout || '') + (result.stderr || '')
  console.log(cmd, 'exit', result.status, log)
  report.commands.push({ cmd, exit: result.status, log })
  save()
  if (result.status !== 0) process.exit(1)
}
for (const target of targets) {
  const manifest = read('output/' + target + '.json')
  assert.deepEqual(inventory('dist/' + target), manifest.files)
  report.builds[target] = manifest
}
assert.deepEqual(source(), report.sources)
if (targets.includes('web')) report.screenshots = inventory('qa')
report.status = 'PASS'
save()
console.log('Local QA PASS（本地自动化与构建；IDE/真机/发布未验）')
