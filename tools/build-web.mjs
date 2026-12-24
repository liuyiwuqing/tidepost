// Web 生产构建并写出与原生端一致的清单，供 qa 与本地候选校验。
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build as vite } from 'vite'
import { inventory } from './files.mjs'

await vite({ base: './', build: { outDir: resolve('dist/web'), emptyOutDir: true, assetsInlineLimit: 0 } })
const files = inventory('dist/web')
const size = files.reduce((sum, f) => sum + f.size, 0)
if (!files.some((f) => f.path === 'index.html' && f.size > 0)) throw Error('empty web build')
mkdirSync('output', { recursive: true })
writeFileSync('output/web.json', JSON.stringify({ target: 'web', size, files }, null, 2))
console.log('web', size, 'bytes', files.length, 'files')
