import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

// Writes sw.js with the list of everything the game needs, so an installed copy plays
// with no connection. The cache name changes whenever any of it does.
const offline = () => ({
  name: 'offline',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    const hash = createHash('sha256'), extra = readdirSync('public')
    for (const f of Object.values(bundle)) hash.update(f.fileName).update(f.code ?? f.source ?? '')
    for (const f of extra) hash.update(readFileSync(`public/${f}`))
    const files = ['./', ...Object.keys(bundle).filter((f) => f !== 'index.html' && !f.endsWith('.map')), ...extra]
    const source = readFileSync('src/sw.js', 'utf8').replace("'__CACHE__'", JSON.stringify(`maze95-${hash.digest('hex').slice(0, 10)}`)).replace("['__FILES__']", JSON.stringify(files))
    this.emitFile({ type: 'asset', fileName: 'sw.js', source })
  },
})

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/maze95/' : '/',
  plugins: [offline()],
})
