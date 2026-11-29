<template>
  <div class="xc-container">
    <h1 class="xc-section-title">走势图表</h1>
    <p class="xc-section-sub">基于本地知识库留存的公开历史开奖绘制和值走势、号码频次与奇偶大小分布，均为事后统计。</p>

    <n-alert v-if="kb.offline" type="warning" :bordered="false" style="margin-bottom: 16px">
      {{ kb.error || '后端不可达，暂无历史数据。启动后端并同步公开开奖公告后可查看。' }}
    </n-alert>
    <n-alert type="info" :bordered="false" style="margin-bottom: 16px">
      图表仅描述历史样本形态，每期开奖相互独立，走势与冷热<b>不代表未来概率</b>，不构成购彩建议。
    </n-alert>

    <div class="panel xc-card">
      <div class="panel-row">
        <n-select
          v-model:value="kb.selectedType"
          :options="kb.typeOptions"
          style="max-width: 260px"
          @update:value="onTypeChange"
        />
        <n-button :loading="kb.loading" @click="kb.loadDraws()">刷新记录</n-button>
        <span class="xc-muted total">样本 {{ history.length }} 期</span>
      </div>
    </div>

    <div v-if="!history.length && !kb.loading" class="empty xc-card">
      <div class="xc-muted">当前彩种暂无留存开奖记录，同步公开开奖公告后可绘制走势。</div>
    </div>

    <div class="chart xc-card">
      <div class="chart-t">和值走势（{{ currentMeta?.name || '' }}）</div>
      <div ref="lineRef" class="chart-box"></div>
    </div>

    <div class="chart xc-card">
      <div class="chart-t">{{ firstGroup?.name || '号码' }}出现频次</div>
      <div ref="barRef" class="chart-box"></div>
    </div>

    <div class="chart xc-card">
      <div class="chart-t">奇偶 / 大小分布</div>
      <div ref="pieRef" class="chart-box"></div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick, watch } from 'vue'
import { NSelect, NButton, NAlert } from 'naive-ui'
import echarts, { chartPalette } from '@/utils/chart'
import { useAppStore } from '@/stores/app'
import { useKnowledgeStore } from '@/stores/knowledge'
import { REGISTRY_MAP } from '../../shared/registry.mjs'

const app = useAppStore()
const kb = useKnowledgeStore()

const lineRef = ref(null)
const barRef = ref(null)
const pieRef = ref(null)
let lineChart = null
let barChart = null
let pieChart = null

const currentMeta = computed(() => REGISTRY_MAP[kb.selectedType] || null)
const firstGroup = computed(() => currentMeta.value?.groups?.[0] || null)

// 记录按期号倒序存储，画走势时反转为旧 → 新
const history = computed(() => [...kb.draws].reverse())

function sumOf(groups) {
  return groups.flat().reduce((s, n) => s + Number(n), 0)
}

function oddEvenDist() {
  const flat = history.value.flatMap((h) => h.groups.flat().map(Number))
  const odd = flat.filter((n) => n % 2 === 1).length
  return [
    { name: '奇数', value: odd },
    { name: '偶数', value: flat.length - odd }
  ]
}

function bigSmallDist() {
  const g = firstGroup.value
  if (!g) return []
  const mid = (g.min + g.max) / 2
  const flat = history.value.flatMap((h) => (h.groups[0] || []).map(Number))
  const big = flat.filter((n) => n > mid).length
  return [
    { name: `大数（>${mid}）`, value: big },
    { name: `小数（≤${mid}）`, value: flat.length - big }
  ]
}

function render() {
  if (!lineChart || !barChart || !pieChart) return
  const c = chartPalette(app.isDark)
  const g0 = firstGroup.value

  lineChart.setOption({
    grid: { left: 46, right: 18, top: 30, bottom: 42 },
    tooltip: { trigger: 'axis', backgroundColor: app.isDark ? '#101826' : '#fff', borderColor: c.line, textStyle: { color: c.text } },
    xAxis: {
      type: 'category',
      data: history.value.map((h) => h.issue),
      axisLabel: { color: c.sub, fontSize: 10, interval: Math.max(0, Math.floor(history.value.length / 8) - 1) },
      axisLine: { lineStyle: { color: c.line } }
    },
    yAxis: {
      type: 'value',
      name: '和值',
      nameTextStyle: { color: c.sub },
      axisLabel: { color: c.sub },
      splitLine: { lineStyle: { color: c.line } }
    },
    dataZoom: [{ type: 'inside' }, { type: 'slider', height: 16, bottom: 8, borderColor: c.line }],
    series: [
      {
        type: 'line',
        name: '和值',
        smooth: true,
        symbolSize: 6,
        data: history.value.map((h) => sumOf(h.groups)),
        lineStyle: { color: c.gold, width: 2 },
        itemStyle: { color: c.gold },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(43,110,242,0.32)' },
            { offset: 1, color: 'rgba(43,110,242,0.02)' }
          ])
        }
      }
    ]
  }, true)

  const freq = []
  if (g0) {
    for (let v = g0.min; v <= g0.max; v++) {
      freq.push(history.value.filter((h) => (h.groups[0] || []).map(Number).includes(v)).length)
    }
  }
  barChart.setOption({
    grid: { left: 46, right: 18, top: 26, bottom: 36 },
    tooltip: { trigger: 'axis', backgroundColor: app.isDark ? '#101826' : '#fff', borderColor: c.line, textStyle: { color: c.text } },
    xAxis: {
      type: 'category',
      data: g0 ? Array.from({ length: g0.max - g0.min + 1 }, (_, i) => g0.min + i) : [],
      axisLabel: { color: c.sub, fontSize: 10, interval: g0 && g0.max - g0.min > 40 ? 4 : 1 },
      axisLine: { lineStyle: { color: c.line } }
    },
    yAxis: {
      type: 'value',
      name: '次数',
      nameTextStyle: { color: c.sub },
      axisLabel: { color: c.sub },
      splitLine: { lineStyle: { color: c.line } }
    },
    series: [
      {
        type: 'bar',
        name: '出现次数',
        data: freq,
        itemStyle: {
          borderRadius: [4, 4, 0, 0],
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: c.blue },
            { offset: 1, color: 'rgba(43,110,242,0.25)' }
          ])
        }
      }
    ]
  }, true)

  pieChart.setOption({
    tooltip: { trigger: 'item', backgroundColor: app.isDark ? '#101826' : '#fff', borderColor: c.line, textStyle: { color: c.text } },
    legend: { bottom: 6, textStyle: { color: c.sub } },
    series: [
      {
        type: 'pie',
        radius: ['42%', '68%'],
        center: ['50%', '45%'],
        label: { color: c.sub, formatter: '{b}\n{c} 次' },
        data: [...oddEvenDist(), ...bigSmallDist()],
        itemStyle: { borderColor: app.isDark ? '#101826' : '#fff', borderWidth: 2 }
      }
    ]
  }, true)
}

function onTypeChange() {
  kb.selectType(kb.selectedType)
}

function resize() {
  lineChart?.resize()
  barChart?.resize()
  pieChart?.resize()
}

onMounted(async () => {
  if (!kb.loaded) await kb.loadTypes()
  await Promise.all([kb.loadDraws(), kb.loadStats()])
  await nextTick()
  if (lineRef.value) lineChart = echarts.init(lineRef.value)
  if (barRef.value) barChart = echarts.init(barRef.value)
  if (pieRef.value) pieChart = echarts.init(pieRef.value)
  render()
  window.addEventListener('resize', resize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resize)
  lineChart?.dispose()
  barChart?.dispose()
  pieChart?.dispose()
})

watch(
  () => [app.theme, kb.draws],
  () => nextTick(render)
)
</script>

<style scoped>
.panel {
  padding: 16px;
  margin-bottom: 16px;
}
.panel-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  align-items: center;
}
.total {
  margin-left: auto;
  font-size: 13px;
}
.empty {
  padding: 48px 20px;
  text-align: center;
}
.chart {
  padding: 16px;
  margin-bottom: 16px;
}
.chart-t {
  font-size: 15px;
  font-weight: 700;
  margin-bottom: 8px;
}
.chart-box {
  width: 100%;
  height: 300px;
}
@media (max-width: 768px) {
  .chart-box {
    height: 240px;
  }
}
</style>
