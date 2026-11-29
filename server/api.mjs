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
  resolveProvider,
  sanitizeProvider
} from './llm/config.mjs'
import { listModels } from './llm/providers.mjs'
import { chatWithFallback } from './llm/router.mjs'
import { buildContextSummary, buildMessages } from './llm/prompt.mjs'

const JSON_TYPE = 'application/json; charset=utf-8'

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': JSON_TYPE,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  })
  res.end(body)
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

async function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', (c) => {
      raw += c
      if (raw.length > 1e6) reject(new Error('body too large'))
    })
    req.on('end', () => {
      if (!raw) return resolve({})
      try {
        resolve(JSON.parse(raw))
      } catch {
        reject(new Error('invalid json body'))
      }
    })
    req.on('error', reject)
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
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    })
    return res.end()
  }

  const { path, params } = parseUrl(req)

  try {
    if (req.method === 'GET' && path === '/api/health') {
      return ok(res, { ok: true, time: new Date().toISOString(), service: 'lotterylab-knowledge-base' })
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
      const body = await readBody(req).catch(() => ({}))
      const typeKey = params.get('type') || body.type
      if (!getType(typeKey)) return fail(res, 400, '未知彩种')
      const report = await syncType(typeKey, { count: body.count || 50 })
      return ok(res, report, report.status === 'error' ? '同步失败' : '同步完成')
    }

    if (req.method === 'POST' && path === '/api/sync/all') {
      const body = await readBody(req).catch(() => ({}))
      const report = await syncAll({ count: body.count || 50 })
      return ok(res, report, '全量同步完成')
    }

    /* ---------- 大模型 Provider 配置 ---------- */

    if (req.method === 'GET' && path === '/api/llm/providers') {
      return ok(res, loadConfig())
    }

    if (req.method === 'POST' && path === '/api/llm/providers') {
      const body = await readBody(req)
      const cfg = upsertProvider(body)
      return ok(res, cfg)
    }

    if (req.method === 'DELETE' && path === '/api/llm/providers') {
      const key = params.get('key')
      if (!key) return fail(res, 400, '缺少 provider key')
      const cfg = removeProvider(key)
      return ok(res, cfg)
    }

    if (req.method === 'POST' && path === '/api/llm/default') {
      const body = await readBody(req)
      const cfg = setDefaultProvider(body.key)
      return ok(res, cfg)
    }

    if (req.method === 'GET' && path === '/api/llm/models') {
      const provider = resolveProvider(params.get('provider'))
      if (!provider) return fail(res, 400, '未配置可用的大模型 Provider')
      const models = await listModels(provider)
      return ok(res, { models, provider: provider.key })
    }

    if (req.method === 'POST' && path === '/api/llm/test') {
      const body = await readBody(req).catch(() => ({}))
      let provider
      if (body.providerConfig) {
        provider = sanitizeProvider(body.providerConfig)
      } else {
        provider = resolveProvider(body.provider)
      }
      if (!provider) return fail(res, 400, '未配置可用的大模型 Provider')
      const models = await listModels(provider)
      return ok(res, { models, provider: provider.key })
    }

    if (req.method === 'POST' && path === '/api/llm/chat') {
      const body = await readBody(req).catch(() => ({}))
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
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Content-Type'
        })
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
    return fail(res, 500, err instanceof Error ? err.message : String(err))
  }
}
