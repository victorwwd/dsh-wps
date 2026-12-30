// dsh-wps store test (no network): exercises credential persistence and masking.
// Run with: node test/store.mjs
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const tmp = mkdtempSync(path.join(tmpdir(), 'dsh-wps-store-'))
const configFile = path.join(tmp, 'dsh-wps.json')
process.env.DSH_WPS_CONFIG = configFile

const { WpsStore, mask, configPath } = await import('../lib/index.js')

function assert(cond, msg) {
  if (!cond) throw new Error('store test failed: ' + msg)
  console.log('  ✓ ' + msg)
}

console.log('dsh-wps store')

assert(configPath() === configFile, 'DSH_WPS_CONFIG overrides the config path')

// Missing config file degrades to unauthorized, not a crash.
const fresh = new WpsStore()
const freshView = await fresh.view()
assert(freshView.configured === false && freshView.authorized === false, 'missing config reports unauthorized')
assert(freshView.mcpUrl === 'https://mcp-center.wps.cn/skill_hub/mcp', 'view exposes the SkillHub MCP url')
assert(freshView.configPath === configFile, 'view exposes the config path')

// Token persistence round-trip.
const secret = 'wps-secret-token-123456'
await fresh.setToken(secret, 3600)
const raw = JSON.parse(readFileSync(configFile, 'utf8'))
assert(raw.token === secret, 'token persisted to the config file')
assert(raw.expiresIn === 3600, 'expiresIn persisted to the config file')
if (process.platform !== 'win32') {
  const mode = statSync(configFile).mode & 0o777
  assert(mode === 0o600, 'token file mode is 0600')
}

const view = await fresh.view()
assert(view.configured === true && view.authorized === true, 'view reports authorized after setToken')
assert(typeof view.tokenUpdatedAt === 'string' && view.tokenUpdatedAt !== '', 'view reports tokenUpdatedAt')
assert(!JSON.stringify(view).includes(secret), 'view never echoes the token')

// A new store instance reads the persisted token back.
const reloaded = new WpsStore()
assert((await reloaded.view()).authorized === true, 'a new store instance reads the persisted token')

// clearToken drops authorization but keeps the file valid.
await reloaded.clearToken()
const cleared = await reloaded.view()
assert(cleared.authorized === false && cleared.configured === false, 'clearToken revokes authorization')
assert(JSON.parse(readFileSync(configFile, 'utf8')).token === null, 'clearToken writes token:null')

// Corrupted JSON is treated as unconfigured instead of throwing.
writeFileSync(configFile, '{not json')
const broken = new WpsStore()
const brokenView = await broken.view()
assert(brokenView.authorized === false && brokenView.configured === false, 'corrupted config degrades to unauthorized')

// Masking keeps only a head/tail preview.
assert(mask('') === '', 'mask of empty string is empty')
assert(mask('short') === 'sh****', 'short secret is masked')
assert(mask(secret) === 'wps-****3456', 'long secret keeps head and tail only')

rmSync(tmp, { recursive: true, force: true })
console.log('  all store assertions passed')
