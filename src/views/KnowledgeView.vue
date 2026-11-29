<template>
  <div class="xc-container">
    <h1 class="xc-section-title">开奖记录</h1>
    <p class="xc-section-sub">本地知识库留存的公开历史开奖公告，按期号倒序排列</p>

    <n-alert v-if="kb.offline" type="warning" :bordered="false" style="margin-bottom: 16px">
      {{ kb.error || '后端不可达，暂无历史数据。启动后端后点击「同步」拉取官方开奖公告。' }}
    </n-alert>

    <div class="panel xc-card">
      <div class="panel-row">
        <n-select
          v-model:value="kb.selectedType"
          :options="kb.typeOptions"
          style="max-width: 260px"
          @update:value="onTypeChange"
        />
        <n-button type="primary" :loading="kb.syncing" @click="onSync">🔄 同步最新</n-button>
        <n-button :disabled="!kb.draws.length" @click="exportCsvFile">导出 CSV</n-button>
        <span class="xc-muted total">共 {{ kb.drawsTotal }} 期</span>
      </div>
    </div>

    <div v-if="!kb.draws.length && !kb.loading" class="empty xc-card">
      <div class="empty-icon">🗃️</div>
      <div class="xc-muted">该彩种暂无留存数据，点击「同步最新」拉取官方开奖公告</div>
    </div>

    <div v-for="d in kb.draws" :key="d.typeKey + d.issue" class="draw-row xc-card">
      <div class="draw-meta">
        <div class="draw-issue">第 {{ d.issue }} 期</div>
        <div class="draw-date xc-muted">{{ d.drawDate }}</div>
      </div>
      <div class="draw-balls">
        <template v-for="(nums, gi) in d.groups" :key="gi">
          <span v-for="n in nums" :key="gi + '-' + n" class="ball" :class="ballClass(gi)">{{ pad(n) }}</span>
          <span v-if="gi < d.groups.length - 1" class="sep">+</span>
        </template>
      </div>
      <div class="draw-source xc-muted">{{ sourceLabel(d.source) }}</div>
    </div>

    <div v-if="kb.draws.length < kb.drawsTotal" class="more">
      <n-button quaternary :loading="kb.loading" @click="kb.loadDraws(true)">加载更多</n-button>
    </div>

    <p class="note xc-muted" style="margin-top: 16px">
      ※ 号码格式以官方公告为准；本表仅做历史信息留存与查阅，不构成任何购彩建议。
    </p>
  </div>
</template>

<script setup>
import { onMounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import { NSelect, NButton, NAlert, useMessage } from 'naive-ui'
import { useKnowledgeStore } from '@/stores/knowledge'
import { exportCsv } from '@/utils/exporter'
import { SOURCE_LABEL } from '../../shared/registry.mjs'

const kb = useKnowledgeStore()
const route = useRoute()
const message = useMessage()

const meta = computed(() => kb.selectedTypeMeta)

onMounted(async () => {
  await kb.loadTypes()
  const q = route.query.type
  if (q && kb.types.some((t) => t.key === q)) {
    kb.selectedType = q
  }
  await Promise.all([kb.loadDraws(), kb.loadStats()])
})

function onTypeChange() {
  kb.loadDraws()
  kb.loadStats()
}

async function onSync() {
  await kb.syncSelected(message)
}

function ballClass(gi) {
  const color = meta.value?.groups?.[gi]?.color || 'red'
  return `xc-ball--${color}`
}

function pad(n) {
  return String(n).padStart(2, '0')
}

function sourceLabel(s) {
  return SOURCE_LABEL[s] || (s ? s : '本地')
}

function exportCsvFile() {
  const rows = [['期号', '日期', '开奖号码', '数据源']]
  kb.draws.forEach((d) => {
    const text = d.groups.map((g) => g.map(pad).join(' ')).join(' + ')
    rows.push([d.issue, d.drawDate, text, sourceLabel(d.source)])
  })
  exportCsv(rows, `LotteryLab_记录_${meta.value?.name || kb.selectedType}`)
  message.success('CSV 已导出')
}
</script>

<style scoped>
.panel { padding: 16px; margin-bottom: 16px; }
.panel-row { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }
.total { margin-left: auto; font-size: 13px; }
.empty { padding: 48px 20px; text-align: center; display: grid; gap: 10px; justify-items: center; }
.empty-icon { font-size: 36px; }
.draw-row { display: flex; align-items: center; gap: 18px; padding: 14px 18px; margin-bottom: 10px; flex-wrap: wrap; }
.draw-meta { min-width: 130px; }
.draw-issue { font-weight: 700; }
.draw-date { font-size: 12px; }
.draw-balls { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; flex: 1; }
.sep { color: var(--xc-text-sub); margin: 0 4px; }
.draw-source { font-size: 12px; min-width: 150px; text-align: right; }
.more { text-align: center; margin: 16px 0; }
.note { font-size: 12px; line-height: 1.8; }
</style>
