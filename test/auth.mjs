// dsh-wps auth test (no network): exercises pollToken's state machine with a stubbed fetch.
// Run with: node test/auth.mjs
import { pollToken } from '../lib/index.js'

function assert(cond, msg) {
  if (!cond) throw new Error('auth test failed: ' + msg)
  console.log('  ✓ ' + msg)
}

const realFetch = globalThis.fetch

async function withFetch(impl, fn) {
  globalThis.fetch = impl
  try {
    return await fn()
  } finally {
    globalThis.fetch = realFetch
  }
}

function jsonResponse(body) {
  return { ok: true, status: 200, json: async () => body }
}

console.log('dsh-wps auth pollToken')

// 200 with token (nested data shape) resolves with token + expiresIn.
await withFetch(
  async () => jsonResponse({ code: 200, data: { code: 200, token: 'tok-123', expires_in: 3600 } }),
  async () => {
    const out = await pollToken('code-1', 5000)
    assert(out.token === 'tok-123', '200 nested token resolves with token')
    assert(out.expiresIn === 3600, '200 nested expires_in resolves with expiresIn')
  },
)

// 403 = enterprise account rejected: must throw immediately, not poll until timeout.
let calls = 0
await withFetch(
  async () => {
    calls += 1
    return jsonResponse({ code: 403 })
  },
  async () => {
    let message = ''
    try {
      await pollToken('code-2', 5000)
    } catch (error) {
      message = String(error.message)
    }
    assert(message.includes('企业账号'), '403 rejects with enterprise-account error')
    assert(calls === 1, '403 does not keep polling')
  },
)

// 409 = user cancelled: must throw immediately.
await withFetch(
  async () => jsonResponse({ code: 409 }),
  async () => {
    let message = ''
    try {
      await pollToken('code-3', 5000)
    } catch (error) {
      message = String(error.message)
    }
    assert(message.includes('取消'), '409 rejects with cancelled error')
  },
)

// Network failures keep polling until the deadline, then report a timeout.
await withFetch(
  async () => { throw new Error('network down') },
  async () => {
    let message = ''
    try {
      await pollToken('code-4', 20)
    } catch (error) {
      message = String(error.message)
    }
    assert(message.includes('授权超时'), 'network errors end in timeout error')
  },
)

// Non-OK HTTP responses keep polling until the deadline too.
await withFetch(
  async () => ({ ok: false, status: 500, json: async () => ({}) }),
  async () => {
    let message = ''
    try {
      await pollToken('code-5', 20)
    } catch (error) {
      message = String(error.message)
    }
    assert(message.includes('授权超时'), 'non-OK HTTP ends in timeout error')
  },
)

console.log('  all auth assertions passed')
