/**
 * 大模型 Provider 适配层
 * 支持两类协议：
 *  - ollama   本机 Ollama 原生 /api/chat、/api/tags
 *  - openai   OpenAI 兼容协议（DeepSeek / MiniMax / 通义 / 智谱 / 本地 vLLM 等），
 *             统一走 /v1/chat/completions、/v1/models；baseURL 也可直接填完整端点。
 *
 * 纯网络调用与请求体构造分离，请求体构造函数可脱离网络单测。
 */

const DEFAULT_TIMEOUT = 60_000

function extractError(data) {
  return data?.error?.message || data?.message || data?.error || ''
}

async function postJson(url, headers, body, timeout) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  try {
    const resp = await fetch(url, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body)
    })
    const text = await resp.text()
    let data
    try {
      data = text ? JSON.parse(text) : {}
    } catch {
      data = { raw: text }
    }
    if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${extractError(data) || text.slice(0, 200)}`)
    return data
  } finally {
    clearTimeout(timer)
  }
}

/** 规范化 baseURL：去掉尾部斜杠 */
function normalizeBase(baseURL) {
  return String(baseURL || '').replace(/\/+$/, '')
}

/**
 * 拼接 OpenAI 兼容子路径：
 * - 已是完整端点（/chat/completions、/models）直接返回；
 * - baseURL 已带协议版本后缀（/v1、/v4、/openai、/v1beta/openai）不再重复追加 /v1，
 *   覆盖智谱 /api/paas/v4、Gemini /v1beta/openai 这类非标准前缀；
 * - 裸域名才补 /v1，避免出现 /v1/v1/... 的双重前缀。
 */
function joinOpenAiPath(baseURL, subPath) {
  const base = normalizeBase(baseURL)
  if (/\/(chat\/completions|models)$/.test(base)) return base
  if (/\/(v\d+[a-z0-9]*|openai)$/i.test(base)) return `${base}/${subPath}`
  return `${base}/v1/${subPath}`
}

export function openAiChatUrl(baseURL) {
  return joinOpenAiPath(baseURL, 'chat/completions')
}

export function openAiModelsUrl(baseURL) {
  return joinOpenAiPath(baseURL, 'models')
}

/** 构造 Ollama 请求体（纯函数） */
export function buildOllamaRequest(provider, messages) {
  return {
    model: provider.model,
    messages,
    stream: false,
    options: { temperature: provider.temperature }
  }
}

/** 构造 OpenAI 兼容请求体（纯函数） */
export function buildOpenAiRequest(provider, messages) {
  return {
    model: provider.model,
    messages,
    temperature: provider.temperature,
    stream: false
  }
}

/** 构造 Ollama 流式请求体（纯函数） */
export function buildOllamaStreamRequest(provider, messages) {
  return {
    model: provider.model,
    messages,
    stream: true,
    options: { temperature: provider.temperature }
  }
}

/** 构造 OpenAI 兼容流式请求体（纯函数） */
export function buildOpenAiStreamRequest(provider, messages) {
  return {
    model: provider.model,
    messages,
    temperature: provider.temperature,
    stream: true
  }
}

/** 解析流式响应（Ollama NDJSON / OpenAI SSE），逐段回调 onDelta */
async function readStream(resp, { onDelta, format }) {
  const reader = resp.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let content = ''
  let model = ''

  const handleLine = (t) => {
    if (!t) return
    if (format === 'openai') {
      if (t === 'data: [DONE]') return
      const json = t.startsWith('data: ') ? t.slice(6) : t
      let data
      try {
        data = JSON.parse(json)
      } catch {
        return
      }
      model = data.model || model
      const delta = data?.choices?.[0]?.delta?.content || ''
      if (delta) {
        content += delta
        onDelta?.(delta)
      }
    } else {
      let data
      try {
        data = JSON.parse(t)
      } catch {
        return
      }
      model = data.model || model
      const delta = data?.message?.content || ''
      if (delta) {
        content += delta
        onDelta?.(delta)
      }
    }
  }

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() || ''
    for (const line of lines) handleLine(line.trim())
  }
  if (buffer.trim()) handleLine(buffer.trim())
  return { content, model }
}

/** 对话补全，返回 { content, model, provider } */
export async function chat(provider, messages, { timeout = DEFAULT_TIMEOUT } = {}) {
  if (provider.type === 'ollama') {
    const data = await postJson(
      `${provider.baseURL}/api/chat`,
      {},
      buildOllamaRequest(provider, messages),
      timeout
    )
    const content = data?.message?.content ?? ''
    return { content: String(content), model: data?.model || provider.model, provider: provider.key }
  }

  const headers = provider.apiKey ? { Authorization: `Bearer ${provider.apiKey}` } : {}
  const data = await postJson(openAiChatUrl(provider.baseURL), headers, buildOpenAiRequest(provider, messages), timeout)
  const content = data?.choices?.[0]?.message?.content ?? ''
  return { content: String(content), model: data?.model || provider.model, provider: provider.key }
}

/**
 * 流式对话补全；onDelta 逐段回调文本增量
 * 返回 { content, model, provider }
 */
export async function chatStream(provider, messages, { onDelta, timeout = DEFAULT_TIMEOUT, signal } = {}) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  if (signal) signal.addEventListener('abort', () => ctrl.abort())

  try {
    let url
    let headers
    let body
    let format
    if (provider.type === 'ollama') {
      url = `${provider.baseURL}/api/chat`
      headers = {}
      body = buildOllamaStreamRequest(provider, messages)
      format = 'ollama'
    } else {
      url = openAiChatUrl(provider.baseURL)
      headers = provider.apiKey ? { Authorization: `Bearer ${provider.apiKey}` } : {}
      body = buildOpenAiStreamRequest(provider, messages)
      format = 'openai'
    }

    const resp = await fetch(url, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body)
    })
    if (!resp.ok) {
      const text = await resp.text().catch(() => '')
      throw new Error(`HTTP ${resp.status}: ${text.slice(0, 200)}`)
    }
    const { content, model } = await readStream(resp, { onDelta, format })
    return { content: String(content), model: model || provider.model, provider: provider.key }
  } finally {
    clearTimeout(timer)
  }
}

/** 拉取 Provider 可用模型列表（连通性测试也复用） */
export async function listModels(provider, { timeout = 15_000 } = {}) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  try {
    if (provider.type === 'ollama') {
      const resp = await fetch(`${provider.baseURL}/api/tags`, { signal: ctrl.signal })
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
      const data = await resp.json()
      return (data.models || []).map((m) => m.name)
    }
    const headers = provider.apiKey ? { Authorization: `Bearer ${provider.apiKey}` } : {}
    const resp = await fetch(openAiModelsUrl(provider.baseURL), { signal: ctrl.signal, headers })
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
    const data = await resp.json()
    return (data.data || []).map((m) => m.id)
  } finally {
    clearTimeout(timer)
  }
}
