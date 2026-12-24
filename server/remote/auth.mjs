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
      enabled: feishu.enabled === true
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

/** 从请求中提取令牌（Header 或 query） */
export function extractToken(req, params) {
  const header = req.headers['x-remote-token']
  if (header) return String(header)
  if (params && params.get('token')) return params.get('token')
  return ''
}

/** 校验请求是否被允许：回环放行，其余必须令牌匹配 */
export function authorize(req, params) {
  if (isLoopback(req)) return true
  const cfg = loadRemoteConfig()
  if (cfg.allowLan === false) return false
  const given = extractToken(req, params)
  if (!given || given.length !== cfg.token.length) return false
  // 定长比较，避免时序侧信道
  return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(cfg.token))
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