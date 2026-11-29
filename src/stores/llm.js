/**
 * 大模型对话与 Provider 配置仓库
 * - Provider 配置仅存本机后端 JSON；密钥不上传服务器
 * - 对话历史存浏览器 localStorage（本机），可一键清空
 * - 对话走后端 SSE 流式，增量文本实时追加到当前助手消息
 */
import { defineStore } from 'pinia'
import { llmApi } from '@/api/client'

const STORAGE_KEY = 'll-llm-messages-v1'
const MAX_PERSIST = 200

function loadStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    return arr.filter(
      (m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'
    )
  } catch {
    return []
  }
}

function persist(messages) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-MAX_PERSIST)))
  } catch {
    // 存储不可用时静默降级为会话内存
  }
}

const REPORT_INSTRUCTION =
  '请基于上方本机统计上下文，生成一份结构化的《本期历史统计解读报告》：' +
  '1) 概述彩种与样本期数；2) 分组列出出现频次较高、当前遗漏较大的号码；' +
  '3) 概述奇偶、大小、和值、跨度等形态分布；' +
  '4) 末尾用一句话强调：每期开奖相互独立，历史统计不代表未来概率，不构成购彩建议。' +
  '不要推荐具体投注号码，不要预测下一期结果。'

export const useLlmStore = defineStore('llm', {
  state: () => ({
    providers: [],
    defaultKey: null,
    messages: loadStored(),
    loading: false,
    testing: false,
    error: '',
    offline: false,
    loaded: false
  }),

  getters: {
    currentProvider(s) {
      return s.providers.find((p) => p.key === s.defaultKey) || s.providers[0] || null
    }
  },

  actions: {
    _push(msg) {
      this.messages.push(msg)
      persist(this.messages)
    },

    async loadProviders() {
      this.error = ''
      try {
        const data = await llmApi.providers()
        this.providers = data.providers || []
        this.defaultKey = data.defaultProvider || this.providers[0]?.key || null
        this.offline = false
        this.loaded = true
      } catch (err) {
        this.offline = true
        this.error = err.message
      }
    },

    async upsertProvider(provider) {
      const cfg = await llmApi.upsertProvider(provider)
      this.providers = cfg.providers || []
      this.defaultKey = cfg.defaultProvider || this.defaultKey
    },

    async removeProvider(key) {
      const cfg = await llmApi.removeProvider(key)
      this.providers = cfg.providers || []
      this.defaultKey = cfg.defaultProvider || this.providers[0]?.key || null
    },

    async setDefault(key) {
      const cfg = await llmApi.setDefault(key)
      this.providers = cfg.providers || []
      this.defaultKey = cfg.defaultProvider
    },

    /** 连通性测试：可传已存 key，也可传未保存的 providerConfig */
    async testProvider(payload) {
      this.testing = true
      this.error = ''
      try {
        return await llmApi.test(payload)
      } catch (err) {
        this.error = err.message
        throw err
      } finally {
        this.testing = false
      }
    },

    /** 流式对话公共流程：history 为待发送消息序列，ctx 携带统计上下文 */
    async _runChat(history, { typeKey, window } = {}, { kind } = {}) {
      const assistant = { role: 'assistant', content: '', ts: Date.now(), kind, streaming: true }
      this._push(assistant)
      const idx = this.messages.length - 1
      this.loading = true
      try {
        const final = await llmApi.chatStream(
          {
            provider: this.defaultKey || undefined,
            messages: history,
            typeKey,
            window
          },
          (delta) => {
            this.messages[idx].content += delta
          }
        )
        this.messages[idx].content = final.content || this.messages[idx].content
        this.messages[idx].model = final.model
        this.messages[idx].provider = final.provider
        this.messages[idx].streaming = false
      } catch (err) {
        this.offline = !!err.offline
        this.error = err.message
        this.messages[idx].content = `⚠️ ${err.message}`
        this.messages[idx].isError = true
        this.messages[idx].streaming = false
      } finally {
        persist(this.messages)
        this.loading = false
      }
    },

    /** 发送一条消息；typeKey/window 用于服务端重组统计上下文 */
    async send(text, ctx = {}) {
      const content = String(text || '').trim()
      if (!content || this.loading) return
      this.error = ''
      const history = [
        ...this.messages.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content }
      ]
      this._push({ role: 'user', content, ts: Date.now() })
      await this._runChat(history, ctx, {})
    },

    /** 一键生成结构化解读报告（不把请求指令写入可见对话） */
    async generateReport(ctx = {}) {
      if (this.loading) return
      this.error = ''
      const history = [
        ...this.messages.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: REPORT_INSTRUCTION }
      ]
      await this._runChat(history, ctx, { kind: 'report' })
    },

    reset() {
      this.messages = []
      persist([])
      this.error = ''
    }
  }
})
