/**
 * dsh-wps DSH 0.4.1-alpha.1 compatibility test.
 *
 * Verifies the manifest declares an engines.dsh range satisfied by the current
 * runtime, that the client inject list only names packages that still exist in
 * 0.4.1, and that every helper tool's output schema passes the 0.4.1 schema
 * subset assertion (which rejects root-level `required` arrays).
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(path.join(root, 'package.json'))

function assert(cond, msg) {
  if (!cond) throw new Error('compat test failed: ' + msg)
  console.log('  ✓ ' + msg)
}

const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
const runtimeVersion = JSON.parse(readFileSync(require.resolve('@deepseek-ai/dsh-tools/package.json'), 'utf8')).version
console.log('dsh-wps compat with DSH ' + runtimeVersion)

// engines.dsh is the sole compatibility gate in 0.4.1.
assert(typeof pkg.engines?.dsh === 'string' && pkg.engines.dsh.length > 0, 'engines.dsh is declared')
const semver = require('semver')
assert(semver.satisfies(runtimeVersion, pkg.engines.dsh, { includePrerelease: true }),
  'engines.dsh range satisfies the installed runtime')

// Client inject entries must exist as packages in this runtime.
const inject = pkg.dsh?.client?.inject ?? []
assert(!inject.includes('@deepseek-ai/dsh-client-runtime'), 'inject drops removed dsh-client-runtime')
assert(!inject.includes('@deepseek-ai/dsh-client-connection'), 'inject drops removed dsh-client-connection')
for (const name of inject) {
  let resolved = true
  try { require.resolve(name + '/package.json') } catch { resolved = false }
  assert(resolved, 'inject package exists: ' + name)
}

// Every helper tool's output schema must pass the 0.4.1 subset assertion.
const { assertSupportedJsonSchema } = await import('@deepseek-ai/dsh-tools')
const { apply } = await import('../lib/index.js')
const tools = []
const ctx = {
  logger: { info() {}, warn() {}, error() {} },
  effect(fn) { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} },
  tools: { register(tool) { tools.push(tool); return () => {} } },
  systemPrompt: { section() { return () => {} } },
  webServer: { register() { return () => {} } },
}
apply(ctx, { enabled: true, announceToAgent: true })
assert(tools.length === 4, '4 helper tools registered')
for (const tool of tools) {
  try {
    assertSupportedJsonSchema(tool.output.schema)
    assert(true, tool.name + ' output schema passes 0.4.1 subset')
  } catch (error) {
    throw new Error('compat test failed: ' + tool.name + ' output schema: ' + error.message)
  }
}

console.log('all compat assertions passed')