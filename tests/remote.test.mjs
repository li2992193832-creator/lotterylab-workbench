/**
 * 远程访问安全边界单测（Node 原生运行，不联网、不依赖测试框架）
 * 运行：node tests/remote.test.mjs
 */
import assert from 'node:assert'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xc-remote-test-'))
process.env.XC_LLM_CONFIG_PATH = path.join(tmpDir, 'llm-config.json')
process.env.XC_REMOTE_CONFIG_PATH = path.join(tmpDir, 'remote-config.json')
process.env.XC_DB_PATH = path.join(tmpDir, 'knowledge.db')

const { REGISTRY } = await import('../shared/registry.mjs')
const auth = await import('../server/remote/auth.mjs')
const feishu = await import('../server/remote/feishu.mjs')
const notify = await import('../server/remote/notify.mjs')
const llmConfig = await import('../server/llm/config.mjs')
const api = await import('../server/api.mjs')

let pass = 0
let fail = 0
function ok(cond, name, extra = '') {
  if (cond) {
    pass++
    console.log(`  ✓ ${name}`)
  } else {
    fail++
    console.log(`  ✗ ${name} ${extra}`)
  }
}
function section(t) {
  console.log(`\n${t}`)
}

function fakeReq({ method = 'GET', url = '/', remoteAddress = '127.0.0.1', headers = {}, body = null } = {}) {
  const req = Readable.from(body == null ? [] : [Buffer.from(body)])
  req.method = method
  req.url = url
  req.headers = { ...headers }
  req.socket = { remoteAddress }
  return req
}

function fakeRes() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    headersSent: false,
    ended: false,
    writeHead(status, headers) {
      this.statusCode = status
      this.headers = headers || {}
      this.headersSent = true
    },
    write(chunk) {
      this.body += typeof chunk === 'string' ? chunk : chunk.toString()
    },
    end(chunk) {
      if (chunk !== undefined) this.body += typeof chunk === 'string' ? chunk : chunk.toString()
      this.ended = true
    }
  }
}

async function callApi(opts = {}) {
  const req = fakeReq(opts)
  const res = fakeRes()
  await api.handleRequest(req, res)
  return res
}

/* ============ 1. authorize / Origin 白名单 ============ */
section('1. authorize 与 Origin 判断')
{
  const loopback = { socket: { remoteAddress: '127.0.0.1' }, headers: {} }
  ok(auth.authorize(loopback, new URLSearchParams()) === true, '回环 + 无 Origin 放行')
  ok(auth.isLoopback(loopback) === true, 'isLoopback 识别 127.0.0.1')

  const evil = { socket: { remoteAddress: '127.0.0.1' }, headers: { origin: 'https://evil.example' } }
  ok(auth.authorize(evil, new URLSearchParams()) === false, '回环 + 恶意 Origin 需令牌')
  ok(auth.isRemoteRequest(evil) === true, '回环 + 非白名单 Origin 按远程处理')
  ok(auth.corsOriginFor(evil) === '', '恶意 Origin 不回显 ACAO')
  ok(auth.corsOriginFor({ headers: { origin: 'null' } }) === 'null', 'null Origin 在白名单')
  ok(auth.corsOriginFor({ headers: { origin: 'http://localhost:5173' } }) === 'http://localhost:5173', 'localhost:5173 在白名单')
  ok(auth.isAllowedOrigin('file://') === true, 'file:// 在白名单')
  ok(auth.corsOriginFor({ headers: {} }) === '', '无 Origin 不产生 ACAO')

  const multi = '令牌ABC'.repeat(6)
  auth.saveRemoteConfig({ token: multi, allowLan: true })
  const remote = (token) => ({
    socket: { remoteAddress: '192.168.1.50' },
    headers: token == null ? {} : { 'x-remote-token': token }
  })
  let threw = false
  let wrongOk = true
  try {
    wrongOk = auth.authorize(remote('错误令牌XYZ'.repeat(4)), new URLSearchParams())
  } catch {
    threw = true
  }
  ok(!threw && wrongOk === false, '多字节令牌不抛 RangeError 且返回 false')
  ok(auth.authorize(remote(multi), new URLSearchParams()) === true, '多字节令牌匹配时放行')
  ok(auth.authorize({ socket: { remoteAddress: '192.168.1.50' }, headers: {} }, new URLSearchParams()) === false, '远程无令牌拒绝')

  auth.saveRemoteConfig({ token: multi, allowLan: false })
  ok(auth.authorize(remote(multi), new URLSearchParams()) === false, 'allowLan=false 时远程即使令牌正确也拒绝')
  ok(auth.authorize(loopback, new URLSearchParams()) === true, 'allowLan=false 不影响可信回环')

  auth.saveRemoteConfig({ token: 'remote-test-token-123456', allowLan: true })
}

/* ============ 2. 远程只读边界 / CORS / Content-Type ============ */
section('2. 远程只读边界与 CORS')
{
  const TOKEN = 'remote-test-token-123456'
  const json = { 'content-type': 'application/json' }
  const remote = (extra = {}) => ({
    remoteAddress: '192.168.1.50',
    headers: { 'x-remote-token': TOKEN, ...json, ...(extra.headers || {}) },
    ...extra
  })

  const typeKey = REGISTRY[0].key

  let res = await callApi(remote({ method: 'POST', url: '/api/llm/providers', body: '{}' }))
  ok(res.statusCode === 403, '远程 POST /api/llm/providers 得 403', `got ${res.statusCode}`)

  res = await callApi(remote({ method: 'POST', url: '/api/sync?type=' + typeKey, body: '{}' }))
  ok(res.statusCode === 403, '远程 POST /api/sync 得 403', `got ${res.statusCode}`)

  res = await callApi(remote({ method: 'POST', url: '/api/llm/default', body: '{"key":"local-ollama"}' }))
  ok(res.statusCode === 403, '远程 POST /api/llm/default 得 403', `got ${res.statusCode}`)

  res = await callApi(remote({ method: 'POST', url: '/api/voice/asr', body: '{}' }))
  ok(res.statusCode === 403, '远程 POST /api/voice/asr 得 403', `got ${res.statusCode}`)

  res = await callApi(remote({ method: 'GET', url: '/api/draws?type=' + typeKey }))
  ok(res.statusCode === 200, '远程 GET /api/draws 得 200', `got ${res.statusCode}`)

  res = await callApi(remote({ method: 'GET', url: '/api/llm/providers' }))
  ok(res.statusCode === 200, '远程 GET /api/llm/providers 得 200', `got ${res.statusCode}`)

  res = await callApi(remote({ method: 'GET', url: '/api/voice/info' }))
  ok(res.statusCode === 200, '远程 GET /api/voice/info 得 200', `got ${res.statusCode}`)

  res = await callApi(remote({ method: 'POST', url: '/api/llm/chat', body: '{}' }))
  ok(res.statusCode === 400, '远程 POST /api/llm/chat 通过鉴权（空消息 400 而非 403）', `got ${res.statusCode}`)

  res = await callApi(remote({ method: 'POST', url: '/api/remote/rotate', body: '{}' }))
  ok(res.statusCode === 403, '远程 POST /api/remote/rotate 得 403', `got ${res.statusCode}`)

  // CORS：恶意 Origin + 回环无令牌 → 401 且无 ACAO
  res = await callApi({ method: 'GET', url: '/api/health', headers: { origin: 'https://evil.example' } })
  ok(res.statusCode === 401 && res.headers['Access-Control-Allow-Origin'] === undefined, '回环+恶意 Origin 无令牌 401 且无 ACAO')
  ok(!res.headers['Access-Control-Allow-Origin'], '响应头中不存在通配 ACAO')

  // 白名单 Origin null + 回环 → 200 且回显 null
  res = await callApi({ method: 'GET', url: '/api/health', headers: { origin: 'null' } })
  ok(res.statusCode === 200 && res.headers['Access-Control-Allow-Origin'] === 'null', '回环 + Origin null 放行并回显 ACAO=null')

  res = await callApi({ method: 'GET', url: '/api/health' })
  ok(res.statusCode === 200 && res.headers['Access-Control-Allow-Origin'] === undefined, '回环无 Origin 放行且无 ACAO')

  res = await callApi({ method: 'OPTIONS', url: '/api/health', headers: { origin: 'https://evil.example' } })
  ok(res.statusCode === 403 && !res.headers['Access-Control-Allow-Origin'], 'OPTIONS 非白名单 Origin 得 403')

  res = await callApi({ method: 'OPTIONS', url: '/api/health', headers: { origin: 'null' } })
  ok(res.statusCode === 204 && res.headers['Access-Control-Allow-Origin'] === 'null', 'OPTIONS 白名单 Origin 得 204 + ACAO')

  // 回环 POST 未带 JSON Content-Type → 415
  res = await callApi({
    method: 'POST',
    url: '/api/llm/providers',
    headers: { 'content-type': 'text/plain' },
    body: '{}'
  })
  ok(res.statusCode === 415, 'POST 非 application/json 得 415', `got ${res.statusCode}`)

  res = await callApi({
    method: 'POST',
    url: '/api/llm/providers',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: '{}'
  })
  ok(res.statusCode !== 415 && res.statusCode !== 403, 'POST 带 charset 的 application/json 不被 415 拦截', `got ${res.statusCode}`)

  // 回环 + 恶意 Origin + 合法令牌 → 按远程处理，写接口仍 403
  res = await callApi({
    method: 'POST',
    url: '/api/llm/default',
    headers: { origin: 'https://evil.example', 'x-remote-token': 'remote-test-token-123456', ...json },
    body: '{"key":"local-ollama"}'
  })
  ok(res.statusCode === 403, '回环+恶意 Origin 携令牌调写接口 403', `got ${res.statusCode}`)
}

/* ============ 3. providers 输出脱敏 ============ */
section('3. Provider 输出脱敏')
{
  const SECRET = 'sk-super-secret-should-never-leak'
  llmConfig.upsertProvider({
    key: 'deepseek-cloud',
    name: 'DeepSeek 云端',
    type: 'openai',
    baseURL: 'https://api.deepseek.com',
    apiKey: SECRET,
    model: 'deepseek-chat',
    enabled: true
  })

  const res = await callApi({ method: 'GET', url: '/api/llm/providers' })
  ok(res.statusCode === 200, '本机 GET /api/llm/providers 得 200')
  ok(!res.body.includes(SECRET), 'GET /api/llm/providers 响应不含 apiKey 明文')
  const parsed = JSON.parse(res.body)
  const ds = parsed.data.providers.find((p) => p.key === 'deepseek-cloud')
  ok(!!ds && ds.hasApiKey === true, '输出含 hasApiKey: true')
  ok(!!ds && ds.apiKey === undefined, '输出不含 apiKey 字段')

  const saved = await callApi({
    method: 'POST',
    url: '/api/llm/providers',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...ds, hasApiKey: undefined, apiKey: '', enabled: true })
  })
  ok(saved.statusCode === 200 && !saved.body.includes(SECRET), 'POST /api/llm/providers 响应同样脱敏')
  ok(llmConfig.loadConfig().providers.find((p) => p.key === 'deepseek-cloud').apiKey === SECRET, '留空保存不覆盖已存 Key')

  const removed = await callApi({
    method: 'DELETE',
    url: '/api/llm/providers?key=deepseek-cloud',
    headers: { 'content-type': 'application/json' }
  })
  ok(removed.statusCode === 200 && !removed.body.includes(SECRET), 'DELETE /api/llm/providers 响应同样脱敏')
}

/* ============ 4. readBody 上限 ============ */
section('4. readBody 字节上限')
{
  const fake = new EventEmitter()
  fake.destroyed = false
  fake.destroy = () => {
    fake.destroyed = true
  }
  const p = api.readBody(fake, 16)
  fake.emit('data', Buffer.alloc(32, 65))
  let err = null
  try {
    await p
  } catch (e) {
    err = e
  }
  ok(!!err && err.code === 'BODY_TOO_LARGE', '超限返回 BODY_TOO_LARGE 错误')
  ok(!!err && err.statusCode === 413, '超限错误带 413 状态码')
  ok(fake.destroyed === true, '超限后立即 req.destroy()')
  let afterThrew = false
  try {
    fake.emit('data', Buffer.alloc(1024, 66))
    fake.emit('end')
  } catch {
    afterThrew = true
  }
  ok(!afterThrew, '超限后继续到达的数据被忽略且不抛异常')

  // 小请求体仍能正常解析
  const small = new EventEmitter()
  small.destroy = () => {}
  const sp = api.readBody(small, 64)
  small.emit('data', Buffer.from('{"ok":true}'))
  small.emit('end')
  const val = await sp
  ok(val.ok === true, '未超限 JSON 正常解析')

  // 非法 JSON → 400 类错误
  const bad = new EventEmitter()
  bad.destroy = () => {}
  const bp = api.readBody(bad, 64)
  bad.emit('data', Buffer.from('{bad'))
  bad.emit('end')
  let badErr = null
  try {
    await bp
  } catch (e) {
    badErr = e
  }
  ok(!!badErr && badErr.code === 'INVALID_JSON' && badErr.statusCode === 400, '非法 JSON 返回 400 错误')
}

/* ============ 5. 飞书单聊过滤与去重 ============ */
section('5. 飞书消息过滤')
{
  const p2p = { message_type: 'text', chat_type: 'p2p', message_id: 'om_1' }
  ok(feishu.acceptFeishuMessage({ message_type: 'text', message_id: 'om_x' }, feishu.createMessageDeduper()) === false, 'chat_type 缺失被拒')
  ok(feishu.acceptFeishuMessage({ message_type: 'text', chat_type: 'group', message_id: 'om_g' }, feishu.createMessageDeduper()) === false, 'group 被拒')
  ok(feishu.acceptFeishuMessage({ ...p2p, message_id: 'om_ok' }, feishu.createMessageDeduper()) === true, 'p2p 放行')

  const deduper = feishu.createMessageDeduper()
  ok(feishu.acceptFeishuMessage(p2p, deduper) === true, '首次 message_id 通过')
  ok(feishu.acceptFeishuMessage({ ...p2p }, deduper) === false, '重复 message_id 被去重')

  const lru = feishu.createMessageDeduper(2)
  ok(lru.accept('a') === true && lru.accept('b') === true && lru.accept('c') === true, 'LRU 接收三个不同 id')
  ok(lru.accept('b') === false, 'LRU 保留最近 2 条（b 仍在）')
  ok(lru.accept('a') === true, 'LRU 淘汰最旧（a 可再次通过）')

  ok(feishu.isAllowedSender({}, { feishu: { allowOpenId: '' } }) === true, 'allowOpenId 为空时不限制发送者')
  ok(feishu.isAllowedSender({ sender: { sender_id: { open_id: 'ou_2' } } }, { feishu: { allowOpenId: 'ou_1' } }) === false, 'allowOpenId 不匹配拒绝')
  ok(feishu.isAllowedSender({ sender: { sender_id: { open_id: 'ou_1' } } }, { feishu: { allowOpenId: 'ou_1' } }) === true, 'allowOpenId 匹配放行')
}

/* ============ 6. webhook SSRF 校验 ============ */
section('6. webhook SSRF 校验')
{
  ok(notify.isPrivateAddress('127.0.0.1') === true, '127.0.0.1 判为私网')
  ok(notify.isPrivateAddress('169.254.169.254') === true, '169.254.169.254 云元数据判为私网')
  ok(notify.isPrivateAddress('10.0.0.8') === true, '10.0.0.8 判为私网')
  ok(notify.isPrivateAddress('192.168.1.20') === true, '192.168.1.20 判为私网')
  ok(notify.isPrivateAddress('::1') === true, '::1 判为回环')
  ok(notify.isPrivateAddress('fe80::1') === true, 'fe80::1 判为链路本地')
  ok(notify.isPrivateAddress('8.8.8.8') === false, '8.8.8.8 判为公网')

  let v = await notify.validateWebhookUrl('http://127.0.0.1:8080/hook')
  ok(v.ok === false && !!v.error, '私网地址被拒')
  v = await notify.validateWebhookUrl('http://169.254.169.254/latest/meta-data')
  ok(v.ok === false && !!v.error, '云元数据地址被拒')
  v = await notify.validateWebhookUrl('ftp://example.com/hook')
  ok(v.ok === false && !!v.error, '非 http(s) 被拒')
  v = await notify.validateWebhookUrl('file:///etc/passwd')
  ok(v.ok === false && !!v.error, 'file:// 被拒')
  v = await notify.validateWebhookUrl('https://8.8.8.8/hook')
  ok(v.ok === true, '公网 http(s) 地址通过校验')

  auth.saveRemoteConfig({ notify: { enabled: true, channel: 'webhook', webhook: 'http://127.0.0.1:9/hook' } })
  let pushed = null
  let pushThrew = false
  try {
    pushed = await notify.pushNotify('t', 'c')
  } catch {
    pushThrew = true
  }
  ok(!pushThrew && pushed?.ok === false && !!pushed?.error, 'pushNotify 校验失败返回 {ok:false,error} 不抛')
  auth.saveRemoteConfig({ notify: { enabled: false, channel: '', webhook: '' } })
}

/* ============ 7. 快速添加 / upsert 空 Key 不覆盖旧 Key ============ */
section('7. Provider 快速添加与空 Key 保护')
{
  llmConfig.upsertProvider({
    key: 'deepseek-cloud',
    name: 'DeepSeek 云端',
    type: 'openai',
    baseURL: 'https://api.deepseek.com',
    apiKey: 'sk-old-key',
    model: 'deepseek-chat',
    enabled: true
  })
  // 模拟快速添加模板：apiKey 为空、enabled 试图为 true
  llmConfig.upsertProvider({
    key: 'deepseek-cloud',
    name: 'DeepSeek 云端',
    type: 'openai',
    baseURL: 'https://api.deepseek.com',
    apiKey: '',
    model: 'deepseek-chat',
    enabled: true
  })
  let ds = llmConfig.loadConfig().providers.find((p) => p.key === 'deepseek-cloud')
  ok(ds.apiKey === 'sk-old-key', '快速添加空 Key 不覆盖已保存 Key')
  ok(ds.enabled === true, '已有 Key 的 Provider 保持启用')

  llmConfig.upsertProvider({
    key: 'qwen-dashscope',
    name: '通义千问',
    type: 'openai',
    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey: '',
    model: 'qwen-plus',
    enabled: true
  })
  const qwen = llmConfig.loadConfig().providers.find((p) => p.key === 'qwen-dashscope')
  ok(qwen.enabled === false, '云端模板未填 Key 保持 disabled')
  ok(llmConfig.publicConfig(llmConfig.loadConfig()).providers.every((p) => p.apiKey === undefined && typeof p.hasApiKey === 'boolean'), 'publicConfig 全量脱敏且带 hasApiKey')

  llmConfig.upsertProvider({
    key: 'local-ollama',
    name: '本地 Ollama',
    type: 'ollama',
    baseURL: 'http://127.0.0.1:11434',
    apiKey: '',
    model: 'qwen3:8b',
    enabled: true
  })
  const ollama = llmConfig.loadConfig().providers.find((p) => p.key === 'local-ollama')
  ok(ollama.enabled === true, 'Ollama 无鉴权本地端点可自动启用')

  llmConfig.upsertProvider({
    key: 'deepseek-cloud',
    name: 'DeepSeek 云端',
    type: 'openai',
    baseURL: 'https://api.deepseek.com',
    apiKey: 'sk-new-key',
    model: 'deepseek-chat',
    enabled: true
  })
  ds = llmConfig.loadConfig().providers.find((p) => p.key === 'deepseek-cloud')
  ok(ds.apiKey === 'sk-new-key' && ds.enabled === true, '填入新 Key 时替换旧 Key 并启用')
}

// Windows 上 SQLite 文件句柄在进程退出前可能仍被占用，清理失败不影响断言结果
try {
  fs.rmSync(tmpDir, { recursive: true, force: true })
} catch {
  /* 忽略临时目录清理失败 */
}

console.log(`\n──────────────────────────────────────────────`)
console.log(`结果：${pass} 通过 / ${fail} 失败`)
process.exit(fail ? 1 : 0)
