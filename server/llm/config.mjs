/**
 * 大模型 Provider 本地配置读写（零依赖，JSON 文件落盘）
 *
 * 合规：apiKey 仅保存在本机配置文件，不上传任何服务器；不在日志中打印密钥。
 * 配置路径可用环境变量 XC_LLM_CONFIG_PATH 覆盖（测试用）。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_CONFIG_PATH =
  process.env.XC_LLM_CONFIG_PATH || path.join(__dirname, '..', 'data', 'llm-config.json')

/**
 * 内置 Provider 模板
 * 成本调度顺序：本机 Ollama(0) → 魔芋中转(10) → MiniMax(20) → DeepSeek(30)。
 * 云端模板默认 enabled=false：未填 API Key / 真实地址前不进入降级候选链；
 * 密钥仅保存在本机，不在日志中打印。
 * 注意：魔芋为第三方聚合中转网关，地址与模型名随服务商而定，需使用者自行填写。
 */
function builtinProviders() {
  return [
    {
      key: 'local-ollama',
      name: '本地 Ollama',
      type: 'ollama',
      baseURL: 'http://127.0.0.1:11434',
      apiKey: '',
      model: 'qwen3:8b',
      temperature: 0.6,
      priority: 0,
      enabled: true
    },
    {
      key: 'moyu-gateway',
      name: '魔芋中转（聚合网关）',
      type: 'openai',
      baseURL: 'https://your-moyu-gateway/v1',
      apiKey: '',
      model: '',
      temperature: 0.6,
      priority: 10,
      enabled: false,
      builtin: true
    },
    {
      key: 'minimax-cloud',
      name: 'MiniMax 云端',
      type: 'openai',
      baseURL: 'https://api.minimax.cn/v1',
      apiKey: '',
      model: 'MiniMax-Text-01',
      temperature: 0.6,
      priority: 20,
      enabled: false,
      builtin: true
    },
    {
      key: 'deepseek-cloud',
      name: 'DeepSeek 云端',
      type: 'openai',
      baseURL: 'https://api.deepseek.com',
      apiKey: '',
      model: 'deepseek-chat',
      temperature: 0.6,
      priority: 30,
      enabled: false,
      builtin: true
    },
    {
      key: 'zhipu-glm',
      name: '智谱 GLM',
      type: 'openai',
      baseURL: 'https://open.bigmodel.cn/api/paas/v4',
      apiKey: '',
      model: 'glm-4-flash',
      temperature: 0.6,
      priority: 40,
      enabled: false,
      builtin: true
    },
    {
      key: 'openai-cloud',
      name: 'OpenAI',
      type: 'openai',
      baseURL: 'https://api.openai.com/v1',
      apiKey: '',
      model: 'gpt-4o-mini',
      temperature: 0.6,
      priority: 50,
      enabled: false,
      builtin: true
    },
    {
      key: 'qwen-dashscope',
      name: '通义千问',
      type: 'openai',
      baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      apiKey: '',
      model: 'qwen-plus',
      temperature: 0.6,
      priority: 60,
      enabled: false,
      builtin: true
    },
    {
      key: 'moonshot-kimi',
      name: 'Kimi（月之暗面）',
      type: 'openai',
      baseURL: 'https://api.moonshot.cn/v1',
      apiKey: '',
      model: 'moonshot-v1-8k',
      temperature: 0.6,
      priority: 70,
      enabled: false,
      builtin: true
    },
    {
      key: 'siliconflow',
      name: '硅基流动',
      type: 'openai',
      baseURL: 'https://api.siliconflow.cn/v1',
      apiKey: '',
      model: 'Qwen/Qwen2.5-7B-Instruct',
      temperature: 0.6,
      priority: 80,
      enabled: false,
      builtin: true
    },
    {
      key: 'gemini-openai',
      name: 'Gemini（兼容口）',
      type: 'openai',
      baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai',
      apiKey: '',
      model: 'gemini-2.0-flash',
      temperature: 0.6,
      priority: 90,
      enabled: false,
      builtin: true
    }
  ]
}

/** 预设模板清单（不含密钥），供前端展示「一键添加」 */
export function listPresets() {
  return builtinProviders().map(({ apiKey, ...rest }) => rest)
}

export function defaultConfig() {
  return { defaultProvider: 'local-ollama', providers: builtinProviders(), removedBuiltins: [] }
}

/** 幂等补齐内置模板：未被显式删除的内置项缺失时追加，不覆盖已有配置 */
function mergeBuiltins(cfg) {
  const removed = new Set(cfg.removedBuiltins || [])
  const existing = new Set(cfg.providers.map((p) => p.key))
  for (const bp of builtinProviders()) {
    if (!removed.has(bp.key) && !existing.has(bp.key)) cfg.providers.push(bp)
  }
  return cfg
}

function readConfigFile() {
  try {
    const raw = fs.readFileSync(DEFAULT_CONFIG_PATH, 'utf8')
    const cfg = JSON.parse(raw)
    if (!cfg || !Array.isArray(cfg.providers)) return defaultConfig()
    const merged = {
      defaultProvider: cfg.defaultProvider || cfg.providers[0]?.key || null,
      providers: cfg.providers,
      removedBuiltins: cfg.removedBuiltins || []
    }
    return mergeBuiltins(merged)
  } catch {
    return defaultConfig()
  }
}

export function loadConfig() {
  return readConfigFile()
}

/** 对外输出用的脱敏副本：不暴露 apiKey 明文，只给出是否已保存 */
export function publicProvider(provider) {
  if (!provider || typeof provider !== 'object') return provider
  const { apiKey, ...rest } = provider
  return { ...rest, hasApiKey: !!apiKey }
}

export function publicConfig(cfg) {
  return { ...cfg, providers: (cfg?.providers || []).map(publicProvider) }
}

export function saveConfig(cfg) {
  fs.mkdirSync(path.dirname(DEFAULT_CONFIG_PATH), { recursive: true })
  fs.writeFileSync(DEFAULT_CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8')
}

/** 校验并清洗 Provider 输入；非法输入抛错 */
export function sanitizeProvider(input) {
  if (!input || typeof input !== 'object') throw new Error('provider 配置无效')
  const key = String(input.key || '').trim()
  if (!key) throw new Error('缺少 provider 标识 key')
  if (!/^[a-z0-9-_]+$/i.test(key)) throw new Error('key 仅支持字母、数字、中划线与下划线')
  const type = input.type === 'ollama' ? 'ollama' : 'openai'
  const baseURL = String(input.baseURL || '').trim().replace(/\/+$/, '')
  const model = String(input.model || '').trim()
  if (!baseURL) throw new Error('缺少接口地址 baseURL')
  if (!/^https?:\/\//.test(baseURL)) throw new Error('baseURL 需以 http:// 或 https:// 开头')
  if (!model) throw new Error('缺少模型名称 model')
  const temperature = Number(input.temperature)
  const rawPriority = Number(input.priority)
  // 调度优先级：数字越小越先尝试；未显式填写时本机 Ollama 0、云端兼容 10
  const priority = Number.isFinite(rawPriority) && rawPriority >= 0 ? Math.round(rawPriority) : type === 'ollama' ? 0 : 10
  return {
    key,
    name: String(input.name || key).trim(),
    type,
    baseURL,
    apiKey: String(input.apiKey || ''),
    model,
    temperature: Number.isFinite(temperature) ? Math.min(2, Math.max(0, temperature)) : 0.6,
    priority,
    enabled: input.enabled !== false
  }
}

export function getProvider(key) {
  const cfg = loadConfig()
  return cfg.providers.find((p) => p.key === key) || null
}

/** 解析有效 Provider：优先指定 key，否则默认，再退回到第一个启用项 */
export function resolveProvider(key) {
  const cfg = loadConfig()
  return (
    cfg.providers.find((p) => p.key === key) ||
    cfg.providers.find((p) => p.key === cfg.defaultProvider) ||
    cfg.providers.find((p) => p.enabled) ||
    cfg.providers[0] ||
    null
  )
}

export function upsertProvider(input) {
  const clean = sanitizeProvider(input)
  const cfg = loadConfig()
  const idx = cfg.providers.findIndex((p) => p.key === clean.key)
  const prev = idx >= 0 ? cfg.providers[idx] : null
  // 留空表示「不修改已保存的 Key」，避免快速添加/留空保存把旧 Key 清空
  if (prev && !clean.apiKey) clean.apiKey = prev.apiKey || ''
  // 云端模板没有 Key 不进入候选链；Ollama 这类无鉴权本地端点可自动启用
  const isLocalNoAuth = clean.type === 'ollama'
  if (!isLocalNoAuth && !clean.apiKey) clean.enabled = false
  if (idx >= 0) cfg.providers[idx] = { ...prev, ...clean }
  else cfg.providers.push(clean)
  cfg.removedBuiltins = (cfg.removedBuiltins || []).filter((k) => k !== clean.key)
  if (!cfg.defaultProvider) cfg.defaultProvider = clean.key
  saveConfig(cfg)
  return cfg
}

export function removeProvider(key) {
  const cfg = loadConfig()
  const target = cfg.providers.find((p) => p.key === key)
  cfg.providers = cfg.providers.filter((p) => p.key !== key)
  if (target?.builtin || builtinProviders().some((b) => b.key === key)) {
    cfg.removedBuiltins = [...new Set([...(cfg.removedBuiltins || []), key])]
  }
  if (cfg.defaultProvider === key) cfg.defaultProvider = cfg.providers[0]?.key || null
  saveConfig(cfg)
  return cfg
}

export function setDefaultProvider(key) {
  const cfg = loadConfig()
  if (!cfg.providers.some((p) => p.key === key)) throw new Error('指定的 Provider 不存在')
  cfg.defaultProvider = key
  saveConfig(cfg)
  return cfg
}
