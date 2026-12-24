import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'

export const read = (p) => JSON.parse(readFileSync(p, 'utf8'))
export const hash = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')
export function inventory(dir, base = '') {
  return readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((d) => {
      const path = dir + '/' + d.name
      if (d.isDirectory()) return inventory(path, base + d.name + '/')
      if (!d.isFile()) throw Error('unsupported file ' + path)
      return [{ path: base + d.name, size: readFileSync(path).length, sha256: hash(path) }]
    })
}
export function source() {
  return ['src', 'native', 'tools', 'native-assets']
    .filter((dir) => existsSync(dir))
    .flatMap((dir) => inventory(dir, dir + '/'))
    .concat(
      ['package.json', 'pnpm-lock.yaml', 'studio.json', 'tsconfig.json', 'tsconfig.core.json', 'tsconfig.native.json', 'vite.config.mjs']
        .filter((path) => existsSync(path))
        .map((path) => ({ path, sha256: hash(path) })),
    )
}
