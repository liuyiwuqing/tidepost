// 从平台中立运行时导出自包含抖音/微信原生包（纯 IIFE，无 DOM/BOM，无远程资源）。
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'
import { inventory, read } from './files.mjs'

const target = process.argv[2]
if (!['douyin', 'wechat'].includes(target)) throw Error('need douyin | wechat')
const dy = target === 'douyin'
const out = 'dist/' + target
const configDir = 'native/' + target
const config = read(configDir + '/project.config.json')
const game = read(configDir + '/game.json')
if (config.appid || game.deviceOrientation !== 'portrait') throw Error('check native configuration')

mkdirSync(out, { recursive: true })
await build({
  entryPoints: [configDir + '.game.ts'],
  bundle: true,
  platform: 'neutral',
  format: 'iife',
  target: 'es2018',
  outfile: out + '/game.js',
  charset: 'utf8',
  legalComments: 'none',
})

const js = readFileSync(out + '/game.js', 'utf8')
if (
  (dy ? /\bwx\b/ : /\btt\b/).test(js) ||
  /\b(window|document)\b/.test(js) ||
  !js.includes(dy ? 'tt.' : 'wx.') ||
  /https?:\/\//.test(js)
) throw Error('adapter boundary or remote URL in bundle')

for (const f of ['game.json', 'project.config.json']) copyFileSync(configDir + '/' + f, out + '/' + f)
for (const f of ['tone-delivery.wav', 'tone-whistle.wav', 'tone-blocked.wav']) {
  copyFileSync('native-assets/' + f, out + '/' + f)
}

const files = inventory(out)
const size = files.reduce((sum, f) => sum + f.size, 0)
if (!files.length || files.some((f) => !f.size)) throw Error('empty build')
if (size > 4 * 1024 * 1024 || files.length !== 6) throw Error('native budget 4MB or unexpected files')
mkdirSync('output', { recursive: true })
writeFileSync('output/' + target + '.json', JSON.stringify({ target, size, files }, null, 2))
console.log(target, size, 'bytes', files.length, 'files')
