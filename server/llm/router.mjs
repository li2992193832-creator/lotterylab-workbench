/**
 * 多 Provider 对话调度与自动降级
 *
 * 候选顺序：指定/默认 Provider 优先；其余启用项按「本机 Ollama 在前、云端兼容在后」排序，
 * 同类型保持配置内稳定顺序。当前 Provider 连接失败时自动切换下一个可用项；
 * 一旦开始流式输出（已产生增量文本），不再中途切换，避免重复拼接。
 */
import { chatStream } from './providers.mjs'

/**
 * 计算候选 Provider 顺序（纯函数，可单测）
 * @param {Array} providers 全部配置项
 * @param {string} preferredKey 指定或默认 Provider key
 */
/** 调度优先级数值：未显式配置时本机 Ollama 0、云端兼容 10 */
function priorityOf(p) {
  const n = Number(p?.priority)
  if (Number.isFinite(n) && n >= 0) return n
  return p?.type === 'ollama' ? 0 : 10
}

export function orderCandidates(providers, preferredKey) {
  const enabled = (providers || []).filter((p) => p.enabled !== false)
  const preferred = enabled.find((p) => p.key === preferredKey) || null
  const rest = enabled.filter((p) => p.key !== preferred?.key)
  rest.sort(
    (a, b) =>
      priorityOf(a) - priorityOf(b) || (a.type === 'ollama' ? 0 : 1) - (b.type === 'ollama' ? 0 : 1)
  )
  return preferred ? [preferred, ...rest] : rest
}

/**
 * 按候选顺序对话，失败自动降级
 * @param {string} preferredKey 指定/默认 key（可空）
 * @param {Array} providers 全部配置项
 * @param {Array} messages 消息序列
 * @param {{onDelta?:Function, signal?:AbortSignal}} opts
 * @returns {Promise<{content:string, model:string, provider:string, attempted:string[]}>}
 */
export async function chatWithFallback(preferredKey, providers, messages, { onDelta, signal } = {}) {
  const candidates = orderCandidates(providers, preferredKey)
  if (!candidates.length) throw new Error('未配置可用的大模型 Provider')

  const errors = []
  let started = false
  const wrapDelta = (delta) => {
    started = true
    onDelta?.(delta)
  }

  for (const candidate of candidates) {
    if (started) break
    try {
      const result = await chatStream(candidate, messages, { onDelta: wrapDelta, signal })
      return { ...result, attempted: candidates.map((c) => c.key) }
    } catch (err) {
      if (started) throw err
      errors.push(`${candidate.name || candidate.key}：${err instanceof Error ? err.message : String(err)}`)
    }
  }
  throw new Error(`所有模型均不可用（${errors.join('；')}）`)
}
