<template>
  <div class="xc-container">
    <h1 class="xc-section-title">方案研究 · 加权抽样演示</h1>
    <p class="xc-section-sub">
      以本机历史样本的频次 / 遗漏 / 冷热分层 / 偏差 / 尾数与区间热度作为抽样权重，
      并参照历史高频奇偶、大小比例软引导出号；权重只反映过去样本，不预测下一期开奖。
    </p>

    <n-alert type="warning" :bordered="false" style="margin-bottom: 16px">
      ⚠️ 本页全部为<b>本地随机模拟</b>：每期开奖相互独立，历史冷热、遗漏、形态不代表未来概率；
      输出号码<b>不预测开奖、不构成购彩建议，不保证任何结果</b>，未满 18 周岁请勿使用。
    </n-alert>

    <n-alert v-if="offline" type="warning" :bordered="false" style="margin-bottom: 16px">
      {{ error || '后端不可达，暂无历史统计；当前按等权随机出号，同步知识库后可按大数据权重抽样。' }}
    </n-alert>

    <div class="panel xc-card">
      <div class="panel-row">
        <n-select v-model:value="typeKey" :options="kb.typeOptions" style="max-width: 220px" @update:value="onTypeChange" />
        <n-select v-model:value="mode" :options="modeOptions" style="max-width: 200px" />
        <n-select v-model:value="windowSize" :options="windowOptions" style="max-width: 140px" @update:value="onWindowChange" />
        <n-select v-model:value="count" :options="countOptions" style="max-width: 120px" />
        <n-button type="primary" :loading="loading" @click="onGenerate">生成模拟方案</n-button>
      </div>
      <div class="mode-desc xc-muted">{{ currentModeDesc }}</div>
      <div class="meta xc-muted" v-if="statsData">
        样本 {{ statsData.sampleSize }} 期 · {{ statsData.typeName }} · 口径：历史事后统计，不代表未来概率
      </div>
    </div>

    <div v-if="tickets.length" class="actions">
      <n-button size="small" @click="onCopy">复制全部</n-button>
      <n-button size="small" quaternary @click="onExportTxt">导出 TXT</n-button>
      <n-button size="small" quaternary @click="onExportCsv">导出 CSV</n-button>
    </div>

    <n-grid v-if="tickets.length" cols="1 s:2 l:3" :x-gap="16" :y-gap="16" style="margin-top: 16px">
      <n-gi v-for="(t, i) in tickets" :key="i">
        <div class="ticket xc-card">
          <div class="ticket-head">
            <span class="ticket-no">第 {{ i + 1 }} 注</span>
            <span class="ticket-mode xc-muted">{{ currentModeLabel }}</span>
          </div>
          <div class="ticket-groups">
            <div v-for="g in t.groups" :key="g.name" class="group">
              <span class="group-name xc-muted">{{ g.name }}</span>
              <span class="balls">
                <span v-for="(n, ni) in g.numbers" :key="ni" class="ball-wrap">
                  <NumberBall :value="n.val" :color="g.color" />
                  <span v-if="n.meta" class="ball-meta xc-muted">{{ metaText(n.meta) }}</span>
                </span>
              </span>
            </div>
          </div>
          <div class="ticket-shape xc-muted" v-for="g in t.groups" :key="'s-' + g.name">
            <template v-if="g.shape">{{ shapeText(g) }}</template>
          </div>
          <div class="ticket-text xc-muted">{{ t.text }}</div>
        </div>
      </n-gi>
    </n-grid>

    <div v-else class="empty xc-card">
      <div class="empty-icon">🎯</div>
      <div class="xc-muted">选择彩种、样本窗口与权重模式后，点击「生成模拟方案」</div>
    </div>

    <p class="note xc-muted" style="margin-top: 16px">
      ※ 权重口径：热号偏重 = 频次越高权重越大；冷热混合 = 频次为主 + 遗漏小幅补偿；冷号回补 = 遗漏越大权重越高。
      综合评分另参考冷热分层、概率偏差、尾数与区间热度；形态引导仅对齐历史高频奇偶/大小比例。
      所有模式均为加权随机，不存在“更容易中奖”的模式；随机事件无补偿机制，冷热号不影响下一次开奖结果。
    </p>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { NGrid, NGi, NSelect, NButton, NAlert, useMessage } from 'naive-ui'
import NumberBall from '@/components/NumberBall.vue'
import { useKnowledgeStore } from '@/stores/knowledge'
import { kbApi } from '@/api/client'
import { REGISTRY_MAP } from '../../shared/registry.mjs'
import { PICK_MODES, buildBatch } from '../../shared/pick.mjs'
import { exportTxt, exportCsv } from '@/utils/exporter'

const kb = useKnowledgeStore()
const message = useMessage()

const typeKey = ref(kb.selectedType)
const mode = ref('mixed')
const windowSize = ref(0)
const count = ref(5)
const tickets = ref([])
const statsData = ref(null)
const loading = ref(false)
const offline = ref(false)
const error = ref('')

const modeOptions = PICK_MODES.map((m) => ({ label: m.label, value: m.value }))
const countOptions = [
  { label: '1 注', value: 1 },
  { label: '5 注', value: 5 },
  { label: '10 注', value: 10 }
]
const windowOptions = [
  { label: '全量样本', value: 0 },
  { label: '近 30 期', value: 30 },
  { label: '近 10 期', value: 10 }
]

const TIER_LABEL = { hot: '热', warm: '温', cold: '冷' }

const currentMode = computed(() => PICK_MODES.find((m) => m.value === mode.value) || PICK_MODES[1])
const currentModeLabel = computed(() => currentMode.value.label)
const currentModeDesc = computed(() => currentMode.value.desc)

onMounted(async () => {
  if (!kb.loaded) await kb.loadTypes()
  await fetchStats()
})

async function fetchStats() {
  loading.value = true
  error.value = ''
  offline.value = false
  try {
    statsData.value = await kbApi.stats(typeKey.value, windowSize.value)
  } catch (err) {
    offline.value = true
    error.value = err.message
    statsData.value = null
  } finally {
    loading.value = false
  }
}

async function onTypeChange(key) {
  typeKey.value = key
  tickets.value = []
  await fetchStats()
}

async function onWindowChange() {
  tickets.value = []
  await fetchStats()
}

function onGenerate() {
  const registry = REGISTRY_MAP[typeKey.value]
  if (!registry) {
    message.error('未知彩种')
    return
  }
  tickets.value = buildBatch(registry, statsData.value, mode.value, count.value)
}

function metaText(meta) {
  return `${meta.appearances}次·漏${meta.missing}·${TIER_LABEL[meta.tier] || '温'}`
}

function shapeText(g) {
  const s = g.shape
  const r = g.shapeRef || {}
  if (!s) return ''
  const parts = []
  if (s.patternLabel) {
    const hit = (r.patterns || []).find((p) => p.key === s.pattern)
    const pct = hit ? Math.round(hit.ratio * 100) : null
    parts.push(`位型 ${s.patternLabel}${pct != null ? `（历史 ${pct}%）` : ''}`)
  }
  const oddPct = Math.round((r.oddRatio || 0) * 100)
  parts.push(`奇偶 ${s.odd}:${s.even}（历史奇 ${oddPct}%）`)
  parts.push(`大小 ${s.big}:${s.small}`)
  parts.push(`区间 ${s.zones.join('/')}`)
  parts.push(`和值 ${s.sum}`)
  if (r.sumAvg != null) parts.push(`均值 ${r.sumAvg}`)
  if (r.repeatAvg != null) parts.push(`重号 ${s.repeat}（历史 ${r.repeatAvg}/期）`)
  if (r.consecAvg != null) parts.push(`连号 ${s.consec} 对（历史 ${r.consecAvg}/期）`)
  return parts.join(' · ')
}

function ticketLines() {
  return tickets.value.map((t, i) => {
    const shape = t.groups.map((g) => (g.shape ? shapeText(g) : '')).filter(Boolean).join('；')
    const line = `第 ${i + 1} 注（${currentModeLabel.value}）：${t.text}`
    return shape ? `${line}\n  形态：${shape}` : line
  })
}

function onCopy() {
  if (!tickets.value.length) return
  navigator.clipboard
    .writeText(ticketLines().join('\n'))
    .then(() => message.success('已复制全部号码'))
    .catch(() => message.error('复制失败，请手动选择复制'))
}

function onExportTxt() {
  if (!tickets.value.length) return
  const title = `大数据加权选号（娱乐演示）· ${statsData.value?.typeName || typeKey.value} · ${currentModeLabel.value} · 样本 ${statsData.value?.sampleSize ?? '未知'} 期`
  exportTxt(
    [title, '说明：本地加权随机模拟，不预测开奖，不构成购彩建议，不保证任何结果。', '', ...ticketLines()],
    '大数据选号_娱乐演示'
  )
}

function onExportCsv() {
  if (!tickets.value.length) return
  const rows = [['序号', '彩种', '样本期数', '权重模式', '号码', '形态']]
  tickets.value.forEach((t, i) => {
    const shape = t.groups.map((g) => (g.shape ? shapeText(g) : '')).filter(Boolean).join('；')
    rows.push([i + 1, statsData.value?.typeName || typeKey.value, statsData.value?.sampleSize ?? '', currentModeLabel.value, t.text, shape])
  })
  exportCsv(rows, '大数据选号_娱乐演示')
}
</script>

<style scoped>
.panel { padding: 16px; margin-bottom: 16px; }
.panel-row { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }
.mode-desc { margin-top: 10px; font-size: 12.5px; }
.meta { margin-top: 6px; font-size: 12px; }
.actions { display: flex; gap: 8px; }
.ticket { padding: 16px; }
.ticket-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.ticket-no { font-weight: 700; font-size: 14px; }
.ticket-mode { font-size: 12px; }
.ticket-groups { display: grid; gap: 10px; }
.group { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.group-name { font-size: 12px; width: 44px; }
.balls { display: flex; gap: 10px; flex-wrap: wrap; }
.ball-wrap { display: inline-flex; flex-direction: column; align-items: center; gap: 3px; }
.ball-meta { font-size: 10px; white-space: nowrap; }
.ticket-shape { margin-top: 8px; font-size: 11.5px; line-height: 1.7; }
.ticket-text { margin-top: 10px; font-size: 12px; }
.empty { padding: 48px 20px; text-align: center; display: grid; gap: 10px; justify-items: center; }
.empty-icon { font-size: 36px; }
.note { font-size: 12px; line-height: 1.8; }
</style>
