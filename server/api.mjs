/**
 * REST API 路由（node:http 零依赖）
 * 统一响应信封：{ code, msg, data }
 */
import { REGISTRY, getType, SOURCE_LABEL } from '../shared/registry.mjs'
import { listDraws, listAllDraws, statusSummary, latestSyncLog } from './db.mjs'
import { syncType, syncAll } from './sync.mjs'
import { analyzeType, windowDraws } from './analyzer.mjs'
import {
  loadConfig,
  upsertProvider,
  removeProvider,
  setDefaultProvider,
  getProvider,
  resolveProvider,
  sanitizeProvider,
  listPresets,
  publicConfig
} from './llm/config.mjs'
import { listModels } from './llm/providers.mjs'
import { chatWithFallback } from './llm/router.mjs'
import { buildContextSummary, buildMessages } from './llm/prompt.mjs'
import {
  authorize,
  isLoopback,
  isRemoteRequest,
  corsOriginFor,
  loadRemoteConfig,
  saveRemoteConfig,
  rotateToken,
  lanAddresses
} from './remote/auth.mjs'
import { renderMobilePage } from './remote/page.mjs'
import { startFeishu, stopFeishu, feishuState } from './remote/feishu.mjs'
import { pushNotify } from './remote/notify.mjs'
import { asrSupported, transcribeWavBase64 } from './voice/asr.mjs'

const JSON_TYPE = 'application/json; charset=utf-8'

/** 请求体上限（字节）：普通 JSON 12MB，ASR 8MB */
export const BODY_LIMIT = 12e6
export const ASR_BODY_LIMIT = 8e6

/** 远程只读白名单（REMOTE_READONLY_ALLOW）：远程请求仅允许以下 只读 GET + 问模型 POST */
export const REMOTE_READONLY_ALLOW = Object.freeze({
  GET: new Set([
    '/api/health',
    '/api/types',
    '/api/knowledge/status',
    '/api/draws',
    '/api/stats',
    '/api/llm/presets',
    '/api/llm/providers',
    '/api/llm/models',
    '/api/voice/info'
  ]),
  POST: new Set(['/api/llm/chat'])
})

export function isRemoteAllowed(method, path) {
  const m = String(method || '').toUpperCase()
  const allow = REMOTE_READONLY_ALLOW[m]
  return !!allow && allow.has(path)
}

export function isJsonContentType(req) {
  const ct = String(req?.headers?.['content-type'] || '')
  return ct.split(';')[0].trim().toLowerCase() === 'application/json'
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  const headers = { 'Content-Type': JSON_TYPE, Vary: 'Origin' }
  if (res._corsOrigin) headers['Access-Control-Allow-Origin'] = res._corsOrigin
  res.writeHead(status, headers)
  res.end(body)
}

function sendHtml(res, status, html) {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store'
  })
  res.end(html)
}

function ok(res, data, msg = 'ok') {
  sendJson(res, 200, { code: 200, msg, data })
}

function fail(res, status, msg) {
  sendJson(res, status, { code: status, msg, data: null })
}

function parseUrl(req) {
  const url = new URL(req.url, 'http://localhost')
  return { path: url.pathname, params: url.searchParams }
}

function bodyError(message, code, statusCode) {
  const err = new Error(message)
  err.code = code
  err.statusCode = statusCode
  return err
}

/**
 * 读取 JSON 请求体：按字节累计，超过上限立即丢弃已收内容并 req.destroy()，
 * 调用方收到 BODY_TOO_LARGE（413）而不是让进程崩溃或内存继续增长。
 * @param {import('node:http').IncomingMessage} req
 * @param {number} [limit] 字节上限
 */
export function readBody(req, limit = BODY_LIMIT) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let total = 0
    let done = false
    const settle = (fn, value) => {
      if (done) return
      done = true
      fn(value)
    }
    const tooLarge = () => {
      chunks.length = 0
      settle(reject, bodyError('请求体过大', 'BODY_TOO_LARGE', 413))
      try {
        req.destroy()
      } catch {
        /* 忽略 */
      }
    }
    req.on('data', (c) => {
      if (done) return
      const buf = Buffer.isBuffer(c) ? c : Buffer.from(c)
      total += buf.length
      if (total > limit) {
        tooLarge()
        return
      }
      chunks.push(buf)
    })
    req.on('end', () => {
      if (done) return
      if (!chunks.length) return settle(resolve, {})
      const raw = Buffer.concat(chunks).toString('utf8')
      chunks.length = 0
      try {
        settle(resolve, JSON.parse(raw))
      } catch {
        settle(reject, bodyError('请求体不是合法 JSON', 'INVALID_JSON', 400))
      }
    })
    req.on('error', (err) => settle(reject, err))
    req.on('aborted', () => settle(reject, bodyError('请求已中断', 'ABORTED', 400)))
  })
}

/** 类型列表 + 知识库留存概况 */
function typesPayload() {
  const summary = statusSummary()
  const types = REGISTRY.map((t) => ({
    key: t.key,
    name: t.name,
    desc: t.desc,
    source: SOURCE_LABEL[t.source.provider],
    groups: t.groups.map((g) => ({ name: g.name, color: g.color, min: g.min, max: g.max, count: g.count })),
    storedCount: summary.counts[t.key] || 0,
    latest: summary.latest[t.key] || null,
    lastSync: summary.logs[t.key] || null
  }))
  return { total: summary.total, types }
}

export async function handleRequest(req, res) {
  res._corsOrigin = corsOriginFor(req)

  if (req.method === 'OPTIONS') {
    // 预检只对白名单 Origin 放行，其余 403
    if (!res._corsOrigin) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
      return res.end('origin not allowed')
    }
    res.writeHead(204, {
      'Access-Control-Allow-Origin': res._corsOrigin,
      Vary: 'Origin',
      'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,X-Remote-Token',
      'Access-Control-Max-Age': '600'
    })
    return res.end()
  }

  const { path, params } = parseUrl(req)

  try {
    /* ---------- 手机端页面（/m） ---------- */
    if (req.method === 'GET' && (path === '/m' || path === '/m/')) {
      if (!authorize(req, params)) {
        return sendHtml(
          res,
          401,
          '<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#070b12;color:#e6edf6;font:16px/1.7 sans-serif;padding:40px 24px"><h2 style="color:#ff7a59">需要访问令牌</h2><p>请在电脑端「设置 → 手机与远程」里复制带令牌的完整地址，或直接在地址后面加 ?token=你的令牌。</p></body>'
        )
      }
      return sendHtml(res, 200, renderMobilePage())
    }

    /* ---------- 统一鉴权：可信本机回环免校验，其余必须令牌 ---------- */
    if (!authorize(req, params)) {
      return fail(res, 401, '未授权：缺少或错误的访问令牌')
    }

    /* ---------- 远程最小权限：只允许只读端点 + 问模型 ---------- */
    const remote = isRemoteRequest(req)
    if (remote && !isRemoteAllowed(req.method, path)) {
      return fail(res, 403, '远程访问仅允许只读查询与模型问答接口')
    }

    /* ---------- POST/DELETE 必须 JSON，挡住 no-cors 简单请求 ---------- */
    if ((req.method === 'POST' || req.method === 'DELETE') && !isJsonContentType(req)) {
      return fail(res, 415, '请求必须使用 Content-Type: application/json')
    }

    if (req.method === 'GET' && path === '/api/health') {
      return ok(res, { ok: true, time: new Date().toISOString(), service: 'lotterylab-knowledge-base' })
    }

    if (req.method === 'GET' && path === '/api/voice/info') {
      return ok(res, { supported: asrSupported(), platform: process.platform })
    }

    if (req.method === 'POST' && path === '/api/voice/asr') {
      const body = await readBody(req, ASR_BODY_LIMIT)
      if (!body.audio) return fail(res, 400, '缺少音频数据')
      const text = await transcribeWavBase64(body.audio)
      return ok(res, { text })
    }

    /* ---------- 远程与外部通道配置（仅本机可操作） ---------- */
    if (path.startsWith('/api/remote/')) {
      if (!isLoopback(req)) return fail(res, 403, '该接口仅允许在本机操作')

      if (req.method === 'GET' && path === '/api/remote/info') {
        const cfg = loadRemoteConfig()
        const port = Number(process.env.XC_PORT || 3001)
        const addresses = lanAddresses()
        return ok(res, {
          token: cfg.token,
          port,
          allowLan: cfg.allowLan,
          addresses,
          links: addresses.map((a) => `http://${a.address}:${port}/m?token=${cfg.token}`),
          feishu: {
            enabled: cfg.feishu.enabled,
            appId: cfg.feishu.appId,
            hasSecret: !!cfg.feishu.appSecret
          },
          notify: {
            enabled: cfg.notify.enabled,
            channel: cfg.notify.channel,
            hasWebhook: !!cfg.notify.webhook
          }
        })
      }

      if (req.method === 'POST' && path === '/api/remote/config') {
        const body = await readBody(req)
        const current = loadRemoteConfig()
        const patch = {}
        if (typeof body.allowLan === 'boolean') patch.allowLan = body.allowLan
        if (body.feishu && typeof body.feishu === 'object') {
          patch.feishu = { ...current.feishu, ...body.feishu }
        }
        if (body.notify && typeof body.notify === 'object') {
          patch.notify = { ...current.notify, ...body.notify }
        }
        const cfg = saveRemoteConfig(patch)
        // 飞书凭据或开关变化后立即重连，省掉用户再点一次
        if (patch.feishu) startFeishu().catch(() => {})
        return ok(res, {
          allowLan: cfg.allowLan,
          feishu: { enabled: cfg.feishu.enabled, appId: cfg.feishu.appId, hasSecret: !!cfg.feishu.appSecret },
          notify: { enabled: cfg.notify.enabled, channel: cfg.notify.channel, hasWebhook: !!cfg.notify.webhook }
        })
      }

      if (req.method === 'POST' && path === '/api/remote/rotate') {
        const cfg = rotateToken()
        return ok(res, { token: cfg.token })
      }

      if (req.method === 'GET' && path === '/api/remote/feishu/state') {
        return ok(res, feishuState())
      }

      if (req.method === 'POST' && path === '/api/remote/feishu/restart') {
        const st = await startFeishu()
        return ok(res, st)
      }

      if (req.method === 'POST' && path === '/api/remote/feishu/stop') {
        stopFeishu()
        return ok(res, feishuState())
      }

      if (req.method === 'POST' && path === '/api/remote/notify/test') {
        const result = await pushNotify('LotteryLab 测试消息', '在手机收到这条，说明推送通道已通。')
        return ok(res, result)
      }

      return fail(res, 404, '接口不存在')
    }

    if (req.method === 'GET' && path === '/api/types') {
      return ok(res, typesPayload())
    }

    if (req.method === 'GET' && path === '/api/knowledge/status') {
      const summary = statusSummary()
      return ok(res, { ...summary, types: typesPayload().types })
    }

    if (req.method === 'GET' && path === '/api/draws') {
      const typeKey = params.get('type')
      if (!getType(typeKey)) return fail(res, 400, '未知彩种')
      const limit = Math.min(Number(params.get('limit')) || 50, 500)
      const offset = Number(params.get('offset')) || 0
      const draws = listDraws(typeKey, { limit, offset })
      return ok(res, { typeKey, total: statusSummary().counts[typeKey] || 0, draws })
    }

    if (req.method === 'GET' && path === '/api/stats') {
      const typeKey = params.get('type')
      const registry = getType(typeKey)
      if (!registry) return fail(res, 400, '未知彩种')
      const windowSize = Number(params.get('window')) || 0
      const all = listAllDraws(typeKey)
      const draws = windowDraws(all, windowSize)
      const stats = analyzeType(registry, draws)
      return ok(res, stats)
    }

    if (req.method === 'POST' && path === '/api/sync') {
      const body = await readBody(req)
      const typeKey = params.get('type') || body.type
      if (!getType(typeKey)) return fail(res, 400, '未知彩种')
      const report = await syncType(typeKey, { count: body.count || 50 })
      return ok(res, report, report.status === 'error' ? '同步失败' : '同步完成')
    }

    if (req.method === 'POST' && path === '/api/sync/all') {
      const body = await readBody(req)
      const report = await syncAll({ count: body.count || 50 })
      return ok(res, report, '全量同步完成')
    }

    /* ---------- 大模型 Provider 配置 ---------- */

    if (req.method === 'GET' && path === '/api/llm/presets') {
      return ok(res, { presets: listPresets() })
    }

    if (req.method === 'GET' && path === '/api/llm/providers') {
      return ok(res, publicConfig(loadConfig()))
    }

    if (req.method === 'POST' && path === '/api/llm/providers') {
      const body = await readBody(req)
      const cfg = upsertProvider(body)
      return ok(res, publicConfig(cfg))
    }

    if (req.method === 'DELETE' && path === '/api/llm/providers') {
      const key = params.get('key')
      if (!key) return fail(res, 400, '缺少 provider key')
      const cfg = removeProvider(key)
      return ok(res, publicConfig(cfg))
    }

    if (req.method === 'POST' && path === '/api/llm/default') {
      const body = await readBody(req)
      const cfg = setDefaultProvider(body.key)
      return ok(res, publicConfig(cfg))
    }

    if (req.method === 'GET' && path === '/api/llm/models') {
      const provider = resolveProvider(params.get('provider'))
      if (!provider) return fail(res, 400, '未配置可用的大模型 Provider')
      const models = await listModels(provider)
      return ok(res, { models, provider: provider.key })
    }

    if (req.method === 'POST' && path === '/api/llm/test') {
      const body = await readBody(req)
      let provider
      if (body.providerConfig) {
        provider = sanitizeProvider(body.providerConfig)
        const existing = getProvider(provider.key)
        // 表单留空表示沿用服务端已保存的 Key
        if (existing && !provider.apiKey) provider.apiKey = existing.apiKey || ''
      } else {
        provider = resolveProvider(body.provider)
      }
      if (!provider) return fail(res, 400, '未配置可用的大模型 Provider')
      const models = await listModels(provider)
      return ok(res, { models, provider: provider.key })
    }

    if (req.method === 'POST' && path === '/api/llm/chat') {
      const body = await readBody(req)
      const cfg = loadConfig()
      const preferred = body.provider || cfg.defaultProvider
      if (!Array.isArray(body.messages) || !body.messages.length) {
        return fail(res, 400, '对话内容为空')
      }

      // 服务端基于知识库重新统计上下文，避免前端传入不可信数据
      let contextSummary = ''
      if (body.typeKey && getType(body.typeKey)) {
        const registry = getType(body.typeKey)
        const all = listAllDraws(body.typeKey)
        const draws = windowDraws(all, Number(body.window) || 0)
        const stats = analyzeType(registry, draws)
        contextSummary = buildContextSummary(stats, registry)
      }

      const messages = buildMessages(body.messages, contextSummary)
      const wantStream = body.stream !== false

      if (wantStream) {
        const sseHeaders = {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
          Vary: 'Origin'
        }
        if (res._corsOrigin) sseHeaders['Access-Control-Allow-Origin'] = res._corsOrigin
        res.writeHead(200, sseHeaders)
        const sse = (payload) => res.write(`data: ${JSON.stringify(payload)}\n\n`)
        try {
          const result = await chatWithFallback(preferred, cfg.providers, messages, {
            onDelta: (delta) => sse({ delta })
          })
          sse({ done: true, content: result.content, model: result.model, provider: result.provider })
        } catch (err) {
          sse({ error: err instanceof Error ? err.message : String(err) })
        }
        return res.end()
      }

      try {
        const result = await chatWithFallback(preferred, cfg.providers, messages)
        return ok(res, result)
      } catch (err) {
        return fail(res, 502, err instanceof Error ? err.message : String(err))
      }
    }

    return fail(res, 404, '接口不存在')
  } catch (err) {
    if (res.headersSent) {
      try {
        res.end()
      } catch {
        /* 忽略 */
      }
      return
    }
    const status = Number.isInteger(err?.statusCode) ? err.statusCode : 500
    return fail(res, status, err instanceof Error ? err.message : String(err))
  }
}
