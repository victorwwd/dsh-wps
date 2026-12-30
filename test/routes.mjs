// dsh-wps routes test (no network): exercises the loopback fence and route handlers.
// Run with: node test/routes.mjs
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const tmp = mkdtempSync(path.join(tmpdir(), 'dsh-wps-routes-'))
process.env.DSH_WPS_CONFIG = path.join(tmp, 'dsh-wps.json')

const { WpsStore, makeRoutes, WPS_API } = await import('../lib/index.js')

function assert(cond, msg) {
  if (!cond) throw new Error('routes test failed: ' + msg)
  console.log('  ✓ ' + msg)
}

function mockRes() {
  return {
    status: 0,
    headers: {},
    body: '',
    writeHead(status, headers) {
      this.status = status
      this.headers = headers
    },
    end(payload) {
      this.body = String(payload ?? '')
    },
  }
}

function mockReq({ method = 'GET', remoteAddress = '127.0.0.1', host = '127.0.0.1:53671', headers = {} } = {}) {
  return { method, socket: { remoteAddress }, headers: { host, ...headers } }
}

const store = new WpsStore()
const supervisor = {
  connected: false,
  disposed: 0,
  isConnected() { return this.connected },
  toolCount() { return 0 },
  async dispose() { this.disposed += 1; this.connected = false },
  async ensureConnected() { this.connected = true },
  async listTools() { return [] },
}
const routes = makeRoutes({ store, supervisor })

async function call(apiPath, req) {
  const route = routes.find((r) => r.path === apiPath)
  if (route === undefined) throw new Error('routes test failed: missing route ' + apiPath)
  const res = mockRes()
  await route.handler(req, res)
  return res
}

function json(res) {
  return JSON.parse(res.body)
}

console.log('dsh-wps routes')

// Happy path: loopback GET /status returns the view plus connection state.
let res = await call(WPS_API.status, mockReq())
assert(res.status === 200, 'loopback GET /status returns 200')
assert(String(res.headers['content-type'] ?? '').startsWith('application/json'), 'responses are application/json')
let body = json(res)
assert(body.authorized === false && body.connected === false && body.toolCount === 0, '/status reports unauthorized, disconnected, 0 tools')

// IPv6 loopback variants are accepted.
res = await call(WPS_API.status, mockReq({ remoteAddress: '::1', host: 'localhost:53671' }))
assert(res.status === 200, '::1 loopback with localhost Host is accepted')
res = await call(WPS_API.status, mockReq({ remoteAddress: '::ffff:127.0.0.1' }))
assert(res.status === 200, '::ffff:127.0.0.1 loopback is accepted')

// Non-loopback peers are rejected.
for (const address of ['10.0.0.5', '192.168.1.2', '203.0.113.9', null]) {
  res = await call(WPS_API.status, mockReq({ remoteAddress: address }))
  assert(res.status === 403, 'non-loopback peer ' + String(address) + ' gets 403')
  assert(json(res).error.includes('loopback'), '403 body explains loopback-only')
}

// Host header must be a loopback name.
res = await call(WPS_API.status, mockReq({ host: 'evil.example:53671' }))
assert(res.status === 403, 'non-loopback Host header gets 403')
res = await call(WPS_API.status, mockReq({ host: null }))
assert(res.status === 403, 'missing Host header gets 403')

// Cross-site fetch metadata and mismatched Origin are rejected.
res = await call(WPS_API.status, mockReq({ headers: { 'sec-fetch-site': 'cross-site' } }))
assert(res.status === 403, 'sec-fetch-site: cross-site gets 403')
res = await call(WPS_API.status, mockReq({ headers: { origin: 'http://evil.example' } }))
assert(res.status === 403, 'cross-origin Origin gets 403')
res = await call(WPS_API.status, mockReq({ headers: { origin: 'http://127.0.0.1:53671' } }))
assert(res.status === 200, 'same-origin Origin is accepted')
res = await call(WPS_API.status, mockReq({ headers: { origin: 'http://[::1]:53671' }, host: '[::1]:53671', remoteAddress: '::1' }))
assert(res.status === 200, 'IPv6 same-origin Origin is accepted')

// Method checks: each route only accepts its own verb.
res = await call(WPS_API.status, mockReq({ method: 'POST' }))
assert(res.status === 405, 'POST /status returns 405')
res = await call(WPS_API.clear, mockReq({ method: 'GET' }))
assert(res.status === 405, 'GET /clear returns 405')
res = await call(WPS_API.oauthStart, mockReq({ method: 'GET' }))
assert(res.status === 405, 'GET /oauth/start returns 405')
res = await call(WPS_API.test, mockReq({ method: 'GET' }))
assert(res.status === 405, 'GET /test returns 405')

// A non-loopback POST to /oauth/start is blocked before any browser side effect.
res = await call(WPS_API.oauthStart, mockReq({ method: 'POST', remoteAddress: '10.0.0.5' }))
assert(res.status === 403, 'non-loopback POST /oauth/start gets 403')

// Unauthorized /test reports failure without calling the network.
res = await call(WPS_API.test, mockReq({ method: 'POST' }))
assert(res.status === 200 && json(res).ok === false, '/test without a token returns ok:false')

// Once authorized, /oauth/start short-circuits without opening a browser.
await store.setToken('tok-routes-123456')
res = await call(WPS_API.oauthStart, mockReq({ method: 'POST' }))
assert(res.status === 200 && json(res).ok === true && json(res).message.includes('已授权'), '/oauth/start short-circuits when already authorized')
res = await call(WPS_API.status, mockReq())
assert(json(res).authorized === true, '/status reflects the stored token')

// /clear disposes the supervisor and revokes the token.
res = await call(WPS_API.clear, mockReq({ method: 'POST' }))
assert(res.status === 200 && json(res).ok === true, 'POST /clear returns ok:true')
assert(supervisor.disposed === 1, '/clear disposes the supervisor')
res = await call(WPS_API.status, mockReq())
assert(json(res).authorized === false, '/status reports unauthorized after /clear')

rmSync(tmp, { recursive: true, force: true })
console.log('  all routes assertions passed')
