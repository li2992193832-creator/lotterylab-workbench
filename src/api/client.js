/**
 * 知识库后端 API 封装
 * -  base 来自 VITE_API_BASE_URL，开发环境由 vite proxy 转发到本地后端
 * -  后端不可达时抛出带 offline 标记的错误，页面据此降级提示
 */

const BASE = import.meta.env.VITE_API_BASE_URL || ''

async function request(path, options = {}) {
  let resp
  try {
    resp = await fetch(BASE + path, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    })
  } catch (err) {
    const e = new Error('知识库后端不可达：请先启动本地后端服务（node server/index.mjs）')
    e.offline = true
    throw e
  }

  let body
  try {
    body = await resp.json()
  } catch {
    throw new Error('后端响应解析失败')
  }

  if (!resp.ok || body.code !== 200) {
    const e = new Error(body.msg || `请求失败（HTTP ${resp.status}）`)
    e.status = resp.status
    throw e
  }
  return body.data
}

export const kbApi = {
  health: () => request('/api/health'),
  types: () => request('/api/types'),
  status: () => request('/api/knowledge/status'),
  draws: (typeKey, limit = 50, offset = 0) =>
    request(`/api/draws?type=${encodeURIComponent(typeKey)}&limit=${limit}&offset=${offset}`),
  stats: (typeKey, window = 0) =>
    request(`/api/stats?type=${encodeURIComponent(typeKey)}&window=${window || 0}`),
  sync: (typeKey) =>
    request(`/api/sync?type=${encodeURIComponent(typeKey)}`, {
      method: 'POST',
      body: JSON.stringify({})
    }),
  syncAll: () => request('/api/sync/all', { method: 'POST', body: '{}' })
}

/** 解析 SSE 流，逐段回调 onDelta，返回最终完成帧 */
async function parseSseStream(resp, onDelta) {
  const reader = resp.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let final = null
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const blocks = buffer.split('\n\n')
    buffer = blocks.pop() || ''
    for (const block of blocks) {
      const line = block.trim()
      if (!line.startsWith('data:')) continue
      const json = line.slice(5).trim()
      if (!json) continue
      let data
      try {
        data = JSON.parse(json)
      } catch {
        continue
      }
      if (data.delta) onDelta?.(data.delta)
      if (data.done) final = data
      if (data.error) throw new Error(data.error)
    }
  }
  return final
}

export const llmApi = {
  presets: () => request('/api/llm/presets'),
  providers: () => request('/api/llm/providers'),
  upsertProvider: (provider) =>
    request('/api/llm/providers', { method: 'POST', body: JSON.stringify(provider) }),
  removeProvider: (key) =>
    request(`/api/llm/providers?key=${encodeURIComponent(key)}`, { method: 'DELETE' }),
  setDefault: (key) => request('/api/llm/default', { method: 'POST', body: JSON.stringify({ key }) }),
  models: (provider) => request(`/api/llm/models?provider=${encodeURIComponent(provider || '')}`),
  test: (payload) => request('/api/llm/test', { method: 'POST', body: JSON.stringify(payload) }),
  chat: (payload) => request('/api/llm/chat', { method: 'POST', body: JSON.stringify(payload) }),

  /** 流式对话：onDelta 接收逐段文本增量，返回完成帧 { content, model, provider } */
  async chatStream(payload, onDelta) {
    let resp
    try {
      resp = await fetch(BASE + '/api/llm/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, stream: true })
      })
    } catch (err) {
      const e = new Error('知识库后端不可达：请先启动本地后端服务（node server/index.mjs）')
      e.offline = true
      throw e
    }
    if (!resp.ok) {
      let body = null
      try {
        body = await resp.json()
      } catch {
        /* 忽略解析失败 */
      }
      throw new Error(body?.msg || `请求失败（HTTP ${resp.status}）`)
    }
    const final = await parseSseStream(resp, onDelta)
    return final || { content: '' }
  }
}

export const voiceApi = {
  info: () => request('/api/voice/info'),
  // audio 为 base64 的 16kHz/单声道/16bit WAV
  asr: (audio) => request('/api/voice/asr', { method: 'POST', body: JSON.stringify({ audio }) })
}

export const remoteApi = {
  info: () => request('/api/remote/info'),
  config: (patch) => request('/api/remote/config', { method: 'POST', body: JSON.stringify(patch) }),
  rotate: () => request('/api/remote/rotate', { method: 'POST' }),
  feishuState: () => request('/api/remote/feishu/state'),
  feishuRestart: () => request('/api/remote/feishu/restart', { method: 'POST' }),
  feishuStop: () => request('/api/remote/feishu/stop', { method: 'POST' }),
  notifyTest: () => request('/api/remote/notify/test', { method: 'POST' })
}
