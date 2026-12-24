/**
 * 消息推送：把分析结果 / 状态推到手机
 * 支持企业微信群机器人、Server酱、通用 webhook 三种口径，均走同一个 webhook 地址。
 */
import { loadRemoteConfig } from './auth.mjs'

function buildBody(channel, title, content) {
  const text = `【${title}】\n${content}`
  if (channel === 'wecom') return { msgtype: 'text', text: { content: text } }
  if (channel === 'serverchan') return { title, desp: content }
  return { title, content, text }
}

function buildUrl(channel, webhook) {
  const url = String(webhook || '').trim()
  if (!url) return ''
  // Server酱 允许只填 SendKey
  if (channel === 'serverchan' && !/^https?:\/\//i.test(url)) {
    return `https://sctapi.ftqq.com/${url}.send`
  }
  return url
}

/**
 * 推送一条消息
 * @returns {Promise<{ok:boolean, reason?:string, status?:number}>}
 */
export async function pushNotify(title, content) {
  const cfg = loadRemoteConfig()
  const n = cfg.notify || {}
  if (!n.enabled) return { ok: false, reason: '推送未启用' }

  const url = buildUrl(n.channel, n.webhook)
  if (!url) return { ok: false, reason: '未配置 webhook 地址' }

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 15000)
  try {
    const resp = await fetch(url, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildBody(n.channel, title, content))
    })
    if (!resp.ok) return { ok: false, reason: `HTTP ${resp.status}`, status: resp.status }
    return { ok: true, status: resp.status }
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) }
  } finally {
    clearTimeout(timer)
  }
}