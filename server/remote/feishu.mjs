/**
 * 飞书机器人（长连接模式）
 *
 * 为什么用长连接：家里宽带没有公网 IP，长连接由本机主动连飞书服务器，
 * 不需要域名、不需要内网穿透、不需要备案，手机飞书发消息即可遥控本机工作台。
 *
 * 安全边界（硬约束）：
 *  - 只响应单聊（p2p），群里 @ 机器人一概不理，避免被陌生人群控。
 *  - 只提供只读能力：查概览、看记录、问模型。不执行任意系统命令、不改配置、不删数据。
 */
import { REGISTRY, getType } from '../../shared/registry.mjs'
import { listDraws, statusSummary as summary } from '../db.mjs'
import { loadConfig } from '../llm/config.mjs'
import { chatWithFallback } from '../llm/router.mjs'
import { loadRemoteConfig } from './auth.mjs'

/**
 * 延迟加载飞书 SDK：安装包万一没带上 node_modules，也不会连累工作台启动，
 * 只是飞书通道报「SDK 未安装」，其它功能照常。
 */
let Lark = null
let larkTried = false

async function loadLark() {
  if (larkTried) return Lark
  larkTried = true
  try {
    const mod = await import('@larksuiteoapi/node-sdk')
    Lark = mod?.WSClient ? mod : mod?.default || {}
  } catch {
    Lark = {}
  }
  return Lark
}

let wsClient = null
let apiClient = null
let state = { status: 'stopped', message: '未启动', since: null }

export function feishuState() {
  return { ...state }
}

function setState(status, message = '') {
  state = { status, message, since: new Date().toISOString() }
}

const HELP_TEXT = [
  'LotteryLab 工作台 · 可用指令',
  '状态 — 知识库留存概览',
  '记录 样例集A — 查看某数据集最近 10 期',
  '其它任何问题 — 交给本机大模型回答',
  '',
  '说明：仅支持单聊；远程只做只读查询与问答。'
].join('\n')

async function reply(messageId, text) {
  if (!apiClient) return
  try {
    await apiClient.im.message.reply({
      path: { message_id: messageId },
      data: { content: JSON.stringify({ text }), msg_type: 'text' }
    })
  } catch (err) {
    console.error('[feishu] 回复失败：', err instanceof Error ? err.message : err)
  }
}

function resolveTypeByWord(word) {
  if (!word) return null
  const kw = word.trim()
  const hit = REGISTRY.find((t) => t.name === kw || t.key === kw || t.name.includes(kw))
  return hit || null
}

function handleStatus() {
  const s = summary()
  const lines = [`知识库留存 ${s.total} 期`]
  for (const t of REGISTRY) {
    const c = s.counts[t.key] || 0
    if (c > 0) lines.push(`${t.name} ${c} 期`)
  }
  return lines.join('\n')
}

function handleRecords(word) {
  const type = resolveTypeByWord(word) || REGISTRY.find((t) => (summary().counts[t.key] || 0) > 0)
  if (!type) return '暂无数据，请先在电脑端同步一次。'
  const draws = listDraws(type.key, { limit: 10, offset: 0 })
  if (!draws.length) return `${type.name} 暂无记录。`
  const lines = [`${type.name} 最近 ${draws.length} 期`]
  for (const d of draws) {
    const nums = Array.isArray(d.numbers) ? d.numbers.join(' ') : ''
    lines.push(`${d.issue || d.period || ''}  ${nums}`)
  }
  return lines.join('\n')
}

async function handleAsk(text) {
  const cfg = loadConfig()
  const providers = cfg.providers || []
  const result = await chatWithFallback(cfg.defaultProvider, providers, [
    { role: 'system', content: '你是桌面数据工作台的助手，回答简洁，中文作答，只做历史数据的事后统计说明。' },
    { role: 'user', content: text }
  ])
  const tail = result?.provider ? `\n\n—— ${result.provider} · ${result.model || ''}` : ''
  return `${result?.content || '（空回答）'}${tail}`
}

async function handleCommand(text) {
  const t = text.trim()
  if (/^(\/help|帮助|指令)$/i.test(t)) return HELP_TEXT
  if (/^(\/status|状态|概览)$/i.test(t)) return handleStatus()
  const m = t.match(/^(\/data|记录|数据)\s*(.*)$/i)
  if (m) return handleRecords(m[2])
  return handleAsk(t)
}

const MAX_SEEN_MESSAGES = 200

/** 按 message_id 去重的 LRU（仅保留最近 limit 条） */
export function createMessageDeduper(limit = MAX_SEEN_MESSAGES) {
  const seen = new Set()
  return {
    accept(id) {
      if (!id || seen.has(id)) return false
      seen.add(id)
      if (seen.size > limit) seen.delete(seen.values().next().value)
      return true
    }
  }
}

const messageDeduper = createMessageDeduper()

/** 只处理单聊：chat_type 缺失或非 p2p 一律拒绝（fail-closed） */
export function isP2PChat(msg) {
  return !!msg && msg.chat_type === 'p2p'
}

/** 可选发送者白名单：feishu.allowOpenId 为空表示不限（跟随飞书应用可见范围） */
export function isAllowedSender(data, cfg) {
  const allow = String(cfg?.feishu?.allowOpenId || '').trim()
  if (!allow) return true
  const list = allow.split(',').map((s) => s.trim()).filter(Boolean)
  const openId = data?.sender?.sender_id?.open_id || data?.message?.sender_id?.open_id || ''
  return !!openId && list.includes(openId)
}

/** 消息准入：文本 + 单聊 + 未重复 */
export function acceptFeishuMessage(msg, deduper = messageDeduper) {
  if (!msg || msg.message_type !== 'text') return false
  if (!isP2PChat(msg)) return false
  return deduper.accept(msg.message_id)
}

async function onMessage(data) {
  const msg = data?.message
  if (!acceptFeishuMessage(msg)) return
  if (!isAllowedSender(data, loadRemoteConfig())) return

  let text = ''
  try {
    text = JSON.parse(msg.content || '{}').text || ''
  } catch {
    text = ''
  }
  text = text.replace(/@_user_\d+/g, '').trim()
  if (!text) return

  try {
    const answer = await handleCommand(text)
    await reply(msg.message_id, answer)
  } catch (err) {
    const msgText = err instanceof Error ? err.message : String(err)
    await reply(msg.message_id, `处理失败：${msgText}`)
  }
}

export function stopFeishu() {
  try {
    if (wsClient) wsClient.close({ force: true })
  } catch {
    /* 忽略关闭异常 */
  }
  wsClient = null
  apiClient = null
  setState('stopped', '已停止')
}

export async function startFeishu() {
  stopFeishu()
  const cfg = loadRemoteConfig()

  if (!cfg.feishu.enabled) {
    setState('disabled', '未启用')
    return feishuState()
  }
  if (!cfg.feishu.appId || !cfg.feishu.appSecret) {
    setState('incomplete', '缺少 App ID 或 App Secret')
    return feishuState()
  }
  await loadLark()
  if (!Lark.WSClient || !Lark.EventDispatcher) {
    setState('error', '飞书 SDK 未安装，无法启用')
    return feishuState()
  }

  try {
    apiClient = new Lark.Client({ appId: cfg.feishu.appId, appSecret: cfg.feishu.appSecret })
    const dispatcher = new Lark.EventDispatcher({}).register({
      'im.message.receive_v1': onMessage
    })
    wsClient = new Lark.WSClient({
      appId: cfg.feishu.appId,
      appSecret: cfg.feishu.appSecret,
      autoReconnect: true,
      source: 'lotterylab-workbench',
      onReady: () => setState('connected', '长连接已建立'),
      onError: (err) =>
        setState('error', err instanceof Error ? err.message : String(err || '连接异常'))
    })
    setState('connecting', '正在连接飞书…')
    wsClient.start({ eventDispatcher: dispatcher }).catch((err) => {
      setState('error', err instanceof Error ? err.message : String(err))
    })
  } catch (err) {
    setState('error', err instanceof Error ? err.message : String(err))
  }
  return feishuState()
}