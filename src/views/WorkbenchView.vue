<template>
  <div class="xc-container">
    <h1 class="xc-section-title">数据看板</h1>
    <p class="xc-section-sub">本地知识库留存公开历史开奖，多维统计频率、遗漏与形态分布；数据可手动/定时同步</p>

    <n-alert v-if="kb.offline" type="warning" :bordered="false" style="margin-bottom: 16px">
      后端服务当前不可达：{{ kb.error || '请先在项目目录运行 node server/index.mjs 启动知识库后端' }}。
      下方目录为本地兜底列表，同步与统计需后端在线。
    </n-alert>

    <n-alert type="info" :bordered="false" style="margin-bottom: 16px">
      历史开奖为公开信息统计；每期开奖相互独立，历史频率、遗漏与冷热均<b>不代表未来概率</b>。
      本工具不销售、不代购彩票，不提供中奖承诺或购彩建议。
    </n-alert>

    <!-- 总览指标 -->
    <n-grid cols="2 s:4" :x-gap="16" :y-gap="16" style="margin-bottom: 20px">
      <n-gi><div class="stat xc-card"><div class="stat-num">{{ kb.total }}</div><div class="stat-label">知识库留存期数</div></div></n-gi>
      <n-gi><div class="stat xc-card"><div class="stat-num">{{ kb.types.length }}</div><div class="stat-label">已接入彩种</div></div></n-gi>
      <n-gi><div class="stat xc-card"><div class="stat-num" :class="kb.offline ? 'is-off' : 'is-on'">{{ kb.offline ? '离线' : '在线' }}</div><div class="stat-label">后端服务状态</div></div></n-gi>
      <n-gi>
        <div class="stat xc-card">
          <div class="stat-num sm">{{ lastSyncText }}</div>
          <div class="stat-label">最近同步</div>
        </div>
      </n-gi>
    </n-grid>

    <!-- 快捷入口 -->
    <n-grid cols="1 s:2" :x-gap="16" :y-gap="16" style="margin-bottom: 20px">
      <n-gi>
        <router-link to="/records" class="entry xc-card xc-hover">
          <div class="entry-icon">🗂️</div>
          <div>
            <div class="entry-title">开奖记录</div>
            <div class="entry-desc">按期号 / 日期浏览各彩种历史开奖，支持加载更多与 CSV 导出</div>
          </div>
        </router-link>
      </n-gi>
      <n-gi>
        <router-link to="/heatmap" class="entry xc-card xc-hover">
          <div class="entry-icon">📈</div>
          <div>
            <div class="entry-title">热力统计</div>
            <div class="entry-desc">频次 / 遗漏 / 奇偶 / 大小 / 和值 / 跨度 / 区间 / 尾数，对照理论概率</div>
          </div>
        </router-link>
      </n-gi>
      <n-gi>
        <router-link to="/schemes" class="entry xc-card xc-hover">
          <div class="entry-icon">🎯</div>
          <div>
            <div class="entry-title">方案研究演示</div>
            <div class="entry-desc">热号偏重 / 冷热混合 / 冷号回补三模式，基于本机统计权重的本地随机模拟</div>
          </div>
        </router-link>
      </n-gi>
    </n-grid>

    <div class="panel xc-card">
      <div class="panel-row">
        <h2 class="blk-t" style="margin: 0">彩种知识库</h2>
        <n-button type="primary" :loading="kb.syncing" @click="onSyncAll">🔄 全量同步</n-button>
      </div>
    </div>

    <n-grid cols="1 s:2 l:3" :x-gap="16" :y-gap="16">
      <n-gi v-for="t in kb.types" :key="t.key">
        <div class="type-card xc-card">
          <div class="type-head">
            <div>
              <div class="type-name">{{ t.name }}</div>
              <div class="type-desc xc-muted">{{ t.desc }}</div>
            </div>
            <span class="type-count">{{ t.storedCount || 0 }} 期</span>
          </div>
          <div class="type-meta xc-muted">
            <div>数据源：{{ t.source || '—' }}</div>
            <div v-if="t.latest">最新：第 {{ t.latest.issue }} 期 · {{ t.latest.drawDate }}</div>
            <div v-else>暂无留存数据</div>
            <div v-if="t.lastSync" :class="syncClass(t.lastSync.status)">
              同步：{{ t.lastSync.message || t.lastSync.status }}
            </div>
          </div>
          <div class="type-actions">
            <n-button size="small" :loading="kb.syncing" @click="onSyncOne(t.key)">同步本期种</n-button>
            <n-button size="small" quaternary @click="$router.push(`/records?type=${t.key}`)">查看历史</n-button>
          </div>
        </div>
      </n-gi>
    </n-grid>

    <p class="note xc-muted" style="margin-top: 18px">
      ※ 同步仅拉取官方公开开奖公告并存入本地知识库；若数据源暂时不可用，已留存的历史数据不受影响。
    </p>

    <n-button class="llm-fab" type="primary" @click="panelOpen = true">🤖 AI 解读</n-button>
    <LlmPanel v-model:open="panelOpen" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { NGrid, NGi, NButton, NAlert, useMessage } from 'naive-ui'
import { useKnowledgeStore } from '@/stores/knowledge'
import LlmPanel from '@/components/LlmPanel.vue'

const kb = useKnowledgeStore()
const message = useMessage()
const panelOpen = ref(false)

onMounted(() => {
  if (!kb.loaded) kb.loadTypes()
})

const lastSyncText = computed(() => {
  const logs = kb.types.map((t) => t.lastSync?.finished_at).filter(Boolean)
  if (!logs.length) return '—'
  return logs.sort().slice(-1)[0].slice(0, 16).replace('T', ' ')
})

function syncClass(status) {
  return status === 'error' ? 'is-off' : status === 'empty' ? 'is-warn' : 'is-on'
}

async function onSyncOne(key) {
  await kb.syncType(key, message)
}

async function onSyncAll() {
  await kb.syncAll(message)
}
</script>

<style scoped>
.panel { padding: 16px; margin-bottom: 16px; }
.panel-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.stat { padding: 18px; text-align: center; }
.stat-num { font-size: 28px; font-weight: 800; color: var(--xc-gold); }
.stat-num.sm { font-size: 18px; line-height: 36px; }
.stat-num.is-on { color: var(--xc-cyan); }
.stat-num.is-off { color: var(--xc-red); }
.stat-label { margin-top: 4px; font-size: 12px; color: var(--xc-text-sub); }
.entry { display: flex; gap: 14px; padding: 18px; align-items: flex-start; }
.entry-icon { font-size: 28px; }
.entry-title { font-size: 16px; font-weight: 700; margin-bottom: 4px; }
.entry-desc { font-size: 13px; color: var(--xc-text-sub); }
.type-card { padding: 16px; }
.type-head { display: flex; justify-content: space-between; gap: 10px; align-items: flex-start; }
.type-name { font-size: 16px; font-weight: 700; }
.type-desc { font-size: 12px; margin-top: 2px; }
.type-count { font-size: 13px; font-weight: 700; color: var(--xc-gold); white-space: nowrap; }
.type-meta { margin: 12px 0; font-size: 12.5px; display: grid; gap: 4px; }
.type-actions { display: flex; gap: 8px; }
.is-on { color: var(--xc-cyan); }
.is-off { color: var(--xc-red); }
.is-warn { color: var(--xc-gold); }
.note { font-size: 12px; line-height: 1.8; }
.llm-fab { position: fixed; right: 24px; bottom: 24px; border-radius: 999px; box-shadow: 0 6px 20px rgba(0,0,0,0.25); z-index: 900; }
</style>
