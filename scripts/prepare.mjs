/**
 * Git installs clone source without `lib/`. Packed tarballs already include
 * `lib/client.js` and omit `tsdown.config.ts`. Skip the rebuild in that case
 * so installing the tarball does not fail looking for tsdown.
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(root)

const config = join(root, 'tsdown.config.ts')
const client = join(root, 'lib/client.js')
const host = join(root, 'lib/index.js')

if (!existsSync(config)) {
  if (!existsSync(client) || !existsSync(host)) {
    console.error('dsh-session-git: packed install is missing lib/index.js or lib/client.js')
    process.exit(1)
  }
  process.exit(0)
}

const bin = join(root, 'node_modules/.bin/tsdown')
if (!existsSync(bin)) {
  console.error('dsh-session-git: tsdown is not installed; run pnpm install (or npm install) first')
  process.exit(1)
}

const result = spawnSync(bin, ['--config', 'tsdown.config.ts'], { stdio: 'inherit' })
process.exit(result.status === null ? 1 : result.status)
