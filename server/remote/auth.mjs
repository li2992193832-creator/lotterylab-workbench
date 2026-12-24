/**
 * 远程访问与外部通道配置（本地 JSON 落盘）
 *
 * - token：局域网 / 公网访问 API 与手机页的通行证；仅本机回环地址免校验。
 * - feishu：飞书自建应用凭据，长连接方式接收消息，不需要公网 IP。
 * - notify：消息推送通道（企业微信机器人 / Server酱 / 通用 webhook）。
 *
 * 敏感值只存本机，不写入日志。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CONFIG_PATH =
  process.env.XC_REMOTE_CONFIG_PATH || path.join(__dirname, '..', 'data', 'remote-config.json')

let cache = null

function freshToken() {
  return crypto.randomBytes(16).toString('hex')
}

function normalize(raw) {
  const cfg = raw && typeof raw === 'object' ? raw : {}
  const token = typeof cfg.token === 'string' && cfg.token.length >= 16 ? cfg.token : freshToken()
  const feishu = cfg.feishu && typeof cfg.feishu === 'object' ? cfg.feishu : {}
  const notify = cfg.notify && typeof cfg.notify === 'object' ? cfg.notify : {}
  return {
    token,
    allowLan: cfg.allowLan !== false,
    feishu: {
      appId: String(feishu.appId || ''),
      appSecret: String(feishu.appSecret || ''),
      enabled: feishu.enabled === true,
      allowOpenId: String(feishu.allowOpenId || '')
    },
    notify: {
      channel: String(notify.channel || ''),
      webhook: String(notify.webhook || ''),
      enabled: notify.enabled === true
    }
  }
}

export function loadRemoteConfig() {
  if (cache) return cache
  let raw = null
  let existed = false
  try {
    raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'))
    existed = true
  } catch {
    raw = null
  }
  const beforeToken = raw && typeof raw.token === 'string' ? raw.token : ''
  cache = normalize(raw)
  if (!existed || cache.token !== beforeToken) saveRemoteConfig(cache)
  return cache
}

export function saveRemoteConfig(patch) {
  const merged = normalize({ ...loadRemoteConfig(), ...patch })
  cache = merged
  try {
    fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true })
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2), 'utf8')
  } catch (err) {
    console.warn('[remote] 配置写入失败：', err instanceof Error ? err.message : err)
  }
  return merged
}

/** 重置令牌 */
export function rotateToken() {
  return saveRemoteConfig({ token: freshToken() })
}

/** 是否为回环地址 */
export function isLoopback(req) {
  const addr = req.socket?.remoteAddress || ''
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1'
}

/**
 * 允许跨域访问本站的页面来源（白名单）：
 * Electron file:// 渲染进程的 Origin 是字符串 "null"；开发/预览用本机页面。
 * 白名单之外一律不回显 ACAO，并且即使来自回环也按远程请求处理。
 */
const ALLOWED_ORIGINS = new Set([
  'null',
  'file://',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:4173',
  'http://127.0.0.1:4173'
])

export function isAllowedOrigin(origin) {
  const o = String(origin ?? '').trim().toLowerCase()
  if (!o) return true
  return ALLOWED_ORIGINS.has(o)
}

/** 需要回显 ACAO 的值；不在白名单或没有 Origin 时返回空串 */
export function corsOriginFor(req) {
  const raw = req?.headers?.origin
  if (typeof raw !== 'string' || !raw.trim()) return ''
  return ALLOWED_ORIGINS.has(raw.trim().toLowerCase()) ? raw.trim() : ''
}

/** 回环且来源受信才算本地，其余（含回环 + 非白名单 Origin）按远程处理 */
export function isRemoteRequest(req) {
  return !isLoopback(req) || !isAllowedOrigin(req?.headers?.origin)
}

/** 从请求中提取令牌（Header 或 query） */
export function extractToken(req, params) {
  const header = req?.headers?.['x-remote-token']
  if (header) return String(header)
  if (params && params.get('token')) return params.get('token')
  return ''
}

/** 校验请求是否被允许：可信回环放行，其余必须令牌匹配 */
export function authorize(req, params) {
  if (!isRemoteRequest(req)) return true
  const cfg = loadRemoteConfig()
  if (cfg.allowLan === false) return false
  const given = extractToken(req, params)
  if (!given) return false
  // 两端先做 SHA-256 得到定长 32 字节再比较：多字节令牌不会触发 RangeError
  const a = crypto.createHash('sha256').update(String(given), 'utf8').digest()
  const b = crypto.createHash('sha256').update(String(cfg.token), 'utf8').digest()
  return crypto.timingSafeEqual(a, b)
}

/** 本机局域网 IPv4 列表（用于在设置页展示手机可访问地址） */
export function lanAddresses() {
  const out = []
  const ifaces = os.networkInterfaces()
  for (const [name, list] of Object.entries(ifaces)) {
    for (const item of list || []) {
      if (item.family !== 'IPv4' || item.internal) continue
      // 跳过链路本地地址（169.254.x.x），这类地址无法被同网段设备稳定访问
      if (item.address.startsWith('169.254.')) continue
      out.push({ name, address: item.address })
    }
  }
  const isPrivate = (a) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a)
  // 虚拟网卡（Hyper-V 的 vEthernet、WSL、VMware、VPN 客户端）名字里也带 Ethernet，
  // 必须先按关键字识别出来再判断"真实物理网卡"，否则手机会拿到一个连不通的地址。
  const isVirtual = (n) =>
    /vEthernet|Hyper-V|VirtualBox|VMware|WSL|Loopback|VPN|aTrust|TAP-|Tailscale|ZeroTier|Docker/i.test(n)
  const isReal = (n) => !isVirtual(n) && /以太网|Ethernet|WLAN|Wi-?Fi|无线/i.test(n)
  out.sort(
    (a, b) =>
      Number(isReal(b.name)) - Number(isReal(a.name)) ||
      Number(isVirtual(a.name)) - Number(isVirtual(b.name)) ||
      Number(isPrivate(b.address)) - Number(isPrivate(a.address))
  )
  return out
}