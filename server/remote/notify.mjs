/**
 * 消息推送：把分析结果 / 状态推到手机
 * 支持企业微信群机器人、Server酱、通用 webhook 三种口径，均走同一个 webhook 地址。
 *
 * 安全：只允许 http/https；解析后的地址若落在私网/回环/链路本地/云元数据则拒绝；
 * 不跟随重定向（redirect: 'manual'），校验失败返回 { ok:false, error }，不抛异常。
 */
import dns from 'node:dns/promises'
import net from 'node:net'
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

function parseV4(ip) {
  const parts = ip.split('.').map(Number)
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return -1
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0
}

function isBlockedV4(ip) {
  const n = parseV4(ip)
  if (n < 0) return true
  const a = (n >>> 24) & 255
  const b = (n >>> 16) & 255
  const c = (n >>> 8) & 255
  if (a === 0 || a === 10 || a === 127) return true // 本网络 / 私网 / 回环
  if (a === 100 && b >= 64 && b <= 127) return true // CGNAT
  if (a === 169 && b === 254) return true // 链路本地（含 169.254.169.254 元数据）
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true
  if (a === 198 && (b === 18 || b === 19)) return true
  if (a === 198 && b === 51 && c === 100) return true
  if (a === 203 && b === 0 && c === 113) return true
  if (a >= 224) return true // 组播 / 保留
  return false
}

function isBlockedV6(ip) {
  const addr = ip.split('%')[0]
  if (addr === '::' || addr === '::1') return true
  const mapped = addr.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
  if (mapped) return isBlockedV4(mapped[1])
  const hex = addr.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/)
  if (hex) {
    const hi = parseInt(hex[1], 16)
    const lo = parseInt(hex[2], 16)
    return isBlockedV4(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`)
  }
  if (/^fe[89ab]/.test(addr)) return true // 链路本地
  if (/^f[cd]/.test(addr)) return true // 唯一本地
  if (/^ff/.test(addr)) return true // 组播
  return false
}

export function isPrivateAddress(address) {
  const ip = String(address || '').trim().toLowerCase()
  const family = net.isIP(ip)
  if (family === 4) return isBlockedV4(ip)
  if (family === 6) return isBlockedV6(ip)
  return true
}

/** 校验 webhook 目标：协议 + 解析后的所有地址。不抛异常。 */
export async function validateWebhookUrl(rawUrl) {
  const input = String(rawUrl || '').trim()
  if (!input) return { ok: false, error: '未配置 webhook 地址' }
  let url
  try {
    url = new URL(input)
  } catch {
    return { ok: false, error: 'webhook 地址格式无效' }
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, error: 'webhook 仅支持 http/https 协议' }
  }
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (!host) return { ok: false, error: 'webhook 缺少主机名' }

  let addrs = []
  if (net.isIP(host)) {
    addrs = [{ address: host, family: net.isIP(host) }]
  } else {
    try {
      addrs = await dns.lookup(host, { all: true, verbatim: true })
    } catch (err) {
      return { ok: false, error: `webhook 主机解析失败：${err instanceof Error ? err.message : err}` }
    }
  }
  if (!addrs.length) return { ok: false, error: 'webhook 主机解析失败：无地址' }
  for (const a of addrs) {
    if (isPrivateAddress(a.address)) {
      return { ok: false, error: `webhook 目标地址不允许（私网/回环/链路本地）：${a.address}` }
    }
  }
  return { ok: true, url: url.toString(), addresses: addrs.map((a) => a.address) }
}

/**
 * 推送一条消息
 * @returns {Promise<{ok:boolean, error?:string, reason?:string, status?:number}>}
 */
export async function pushNotify(title, content) {
  const cfg = loadRemoteConfig()
  const n = cfg.notify || {}
  if (!n.enabled) return { ok: false, error: '推送未启用', reason: '推送未启用' }

  const url = buildUrl(n.channel, n.webhook)
  if (!url) return { ok: false, error: '未配置 webhook 地址', reason: '未配置 webhook 地址' }

  const checked = await validateWebhookUrl(url)
  if (!checked.ok) return { ok: false, error: checked.error, reason: checked.error }

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 15000)
  try {
    const resp = await fetch(checked.url, {
      method: 'POST',
      signal: ctrl.signal,
      redirect: 'manual',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildBody(n.channel, title, content))
    })
    if (resp.status >= 300 && resp.status < 400) {
      const msg = `webhook 不允许重定向（HTTP ${resp.status}）`
      return { ok: false, error: msg, reason: msg, status: resp.status }
    }
    if (!resp.ok) {
      const msg = `HTTP ${resp.status}`
      return { ok: false, error: msg, reason: msg, status: resp.status }
    }
    return { ok: true, status: resp.status }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { ok: false, error: msg, reason: msg }
  } finally {
    clearTimeout(timer)
  }
}
