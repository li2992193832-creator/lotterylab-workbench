/**
 * 知识库状态仓库：彩种目录、历史开奖、多维统计、同步动作
 * 后端不可达时保留空态与错误提示，不影响其余页面使用。
 */
import { defineStore } from 'pinia'
import { kbApi } from '@/api/client'
import { REGISTRY } from '../../shared/registry.mjs'

export const useKnowledgeStore = defineStore('knowledge', {
  state: () => ({
    types: [],
    total: 0,
    selectedType: REGISTRY[0]?.key || 'ssq',
    draws: [],
    drawsTotal: 0,
    stats: null,
    window: 0,
    loading: false,
    syncing: false,
    error: '',
    offline: false,
    loaded: false
  }),

  getters: {
    typeOptions: (s) =>
      s.types.length
        ? s.types.map((t) => ({ label: `${t.name}（${t.storedCount} 期）`, value: t.key }))
        : REGISTRY.map((t) => ({ label: t.name, value: t.key })),
    selectedTypeMeta(s) {
      return s.types.find((t) => t.key === s.selectedType) || REGISTRY.find((t) => t.key === s.selectedType) || null
    }
  },

  actions: {
    async loadTypes() {
      this.loading = true
      this.error = ''
      try {
        const data = await kbApi.types()
        this.types = data.types || []
        this.total = data.total || 0
        this.offline = false
        this.loaded = true
      } catch (err) {
        this.offline = true
        this.error = err.message
        // 离线兜底：用共享注册表填充目录，保证页面可渲染
        this.types = REGISTRY.map((t) => ({ ...t, storedCount: 0, latest: null, lastSync: null }))
      } finally {
        this.loading = false
      }
    },

    async selectType(key) {
      this.selectedType = key
      this.draws = []
      this.drawsTotal = 0
      this.stats = null
      await Promise.all([this.loadDraws(), this.loadStats()])
    },

    async loadDraws(append = false) {
      if (!this.selectedType) return
      this.loading = true
      this.error = ''
      try {
        const offset = append ? this.draws.length : 0
        const data = await kbApi.draws(this.selectedType, 50, offset)
        this.draws = append ? [...this.draws, ...data.draws] : data.draws
        this.drawsTotal = data.total || 0
        this.offline = false
      } catch (err) {
        this.offline = true
        this.error = err.message
        if (!append) this.draws = []
      } finally {
        this.loading = false
      }
    },

    async loadStats() {
      if (!this.selectedType) return
      this.error = ''
      try {
        this.stats = await kbApi.stats(this.selectedType, this.window)
        this.offline = false
      } catch (err) {
        this.offline = true
        this.error = err.message
        this.stats = null
      }
    },

    async setWindow(w) {
      this.window = w
      await this.loadStats()
    },

    async syncType(key, message) {
      this.syncing = true
      try {
        const report = await kbApi.sync(key)
        await Promise.all([this.loadTypes(), this.loadDraws(), this.loadStats()])
        message?.success(report.message || '同步完成')
        return report
      } catch (err) {
        message?.error(err.message)
        throw err
      } finally {
        this.syncing = false
      }
    },

    async syncSelected(message) {
      if (!this.selectedType) return null
      this.syncing = true
      try {
        const report = await kbApi.sync(this.selectedType)
        await Promise.all([this.loadDraws(), this.loadStats(), this.loadTypes()])
        message?.success(report.message || '同步完成')
        return report
      } catch (err) {
        message?.error(err.message)
        throw err
      } finally {
        this.syncing = false
      }
    },

    async syncAll(message) {
      this.syncing = true
      try {
        const report = await kbApi.syncAll()
        await Promise.all([this.loadTypes(), this.loadDraws(), this.loadStats()])
        message?.success(`全量同步完成：成功 ${report.ok} / 共 ${report.total}`)
        return report
      } catch (err) {
        message?.error(err.message)
        throw err
      } finally {
        this.syncing = false
      }
    }
  }
})
