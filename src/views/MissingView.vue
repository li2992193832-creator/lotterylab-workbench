<template>
  <div class="xc-container">
    <h1 class="xc-section-title">热力统计</h1>
    <p class="xc-section-sub">基于本地知识库留存的公开历史开奖，统计各号码的出现频次与当前遗漏；均为事后样本描述。</p>

    <n-alert v-if="kb.offline" type="warning" :bordered="false" style="margin-bottom: 16px">
      {{ kb.error || '后端不可达，暂无历史统计。启动后端并同步公开开奖公告后可查看。' }}
    </n-alert>
    <n-alert type="info" :bordered="false" style="margin-bottom: 16px">
      遗漏值 = 距离上一次出现已过去的期数。冷/热号只是对历史样本的事后描述，<b>不存在补偿机制，不影响下一次开奖</b>。
    </n-alert>

    <div class="panel xc-card">
      <div class="panel-row">
        <n-select
          v-model:value="kb.selectedType"
          :options="kb.typeOptions"
          style="max-width: 240px"
          @update:value="onTypeChange"
        />
        <n-radio-group v-model:value="order" size="small">
          <n-radio-button value="missing">按遗漏排序</n-radio-button>
          <n-radio-button value="appear">按频次排序</n-radio-button>
          <n-radio-button value="num">按号码排序</n-radio-button>
        </n-radio-group>
        <n-button size="small" :disabled="!sortedResult.length" @click="exportCsvFile">导出 CSV</n-button>
        <span class="xc-muted total">样本 {{ kb.stats?.sampleSize ?? 0 }} 期</span>
      </div>
    </div>

    <div v-if="!sortedResult.length && !kb.loading" class="empty xc-card">
      <div class="xc-muted">当前彩种暂无留存统计，同步公开开奖公告后可查看。</div>
    </div>

    <div v-for="(g, gi) in sortedResult" :key="gi" class="blk xc-card">
      <div class="blk-t">{{ g.name }}遗漏（共 {{ g.stat.length }} 个号码）</div>

      <div class="legend xc-muted">
        <span><i class="dot hot"></i>热号（遗漏 ≤ 2）</span>
        <span><i class="dot warm"></i>温号（3-8）</span>
        <span><i class="dot cold"></i>冷号（≥ 9）</span>
      </div>

      <div class="grid">
        <div
          v-for="s in g.stat"
          :key="s.val"
          class="cell"
          :class="level(s.missing)"
          :title="`出现 ${s.appear} 次 · 频率 ${s.rateText}%`"
        >
          <div class="cell-num" :class="`xc-ball--${g.color}`">{{ s.val }}</div>
          <div class="cell-miss">{{ s.missing }}</div>
        </div>
      </div>
    </div>

    <div class="note xc-muted">
      ※ 历史频率、遗漏与冷热分层均为样本描述，不代表未来概率；本页不提供预测或号码推荐。
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { NSelect, NRadioGroup, NRadioButton, NButton, NAlert } from 'naive-ui'
import { useKnowledgeStore } from '@/stores/knowledge'
import { exportCsv } from '@/utils/exporter'

const kb = useKnowledgeStore()
const order = ref('missing')

const sortedResult = computed(() => {
  const groups = kb.stats?.groups || []
  return groups.map((g) => {
    const stat = (g.numbers || []).map((n) => ({
      val: n.val,
      appear: n.appearances ?? 0,
      missing: n.missing ?? 0,
      rateText: ((n.rate ?? 0) * 100).toFixed(1)
    }))
    if (order.value === 'missing') stat.sort((a, b) => b.missing - a.missing)
    else if (order.value === 'appear') stat.sort((a, b) => b.appear - a.appear)
    else stat.sort((a, b) => a.val - b.val)
    return { name: g.name, color: g.color, stat }
  })
})

function level(m) {
  if (m <= 2) return 'is-hot'
  if (m <= 8) return 'is-warm'
  return 'is-cold'
}

function onTypeChange() {
  kb.selectType(kb.selectedType)
}

function exportCsvFile() {
  const rows = [['分组', '号码', '遗漏期数', '出现次数', '出现频率(%)']]
  sortedResult.value.forEach((g) => {
    g.stat.forEach((s) => rows.push([g.name, s.val, s.missing, s.appear, s.rateText]))
  })
  exportCsv(rows, `LotteryLab_遗漏统计_${kb.selectedTypeMeta?.name || kb.selectedType}`)
}

onMounted(async () => {
  if (!kb.loaded) await kb.loadTypes()
  if (!kb.stats) await kb.loadStats()
})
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
.blk {
  padding: 16px;
  margin-bottom: 16px;
}
.blk-t {
  font-size: 15px;
  font-weight: 700;
  margin-bottom: 10px;
}
.legend {
  display: flex;
  gap: 16px;
  font-size: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.dot {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  margin-right: 5px;
}
.dot.hot { background: #e5484d; }
.dot.warm { background: #d4af37; }
.dot.cold { background: #3b82f6; }

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(58px, 1fr));
  gap: 8px;
}
.cell {
  border: 1px solid var(--ll-border);
  border-radius: 10px;
  padding: 8px 4px;
  text-align: center;
  background: var(--ll-panel);
  transition: transform 0.18s var(--ll-ease);
}
.cell:hover {
  transform: translateY(-2px);
}
.cell-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  font-size: 13px;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(145deg, #64748b, #334155);
}
.cell-num.xc-ball--red { background: linear-gradient(145deg, #ef4444, #b91c1c); }
.cell-num.xc-ball--blue { background: linear-gradient(145deg, #60a5fa, #1d4ed8); }
.cell-num.xc-ball--gold { background: linear-gradient(145deg, #8ff3ff, #22b8cf); color: #06222a; }
.cell-num.xc-ball--zodiac { background: linear-gradient(145deg, #c3d2ee, #5b7296); }
.cell-miss {
  margin-top: 6px;
  font-size: 12px;
  font-weight: 700;
}
.is-hot .cell-miss { color: #e5484d; }
.is-warm .cell-miss { color: #d4af37; }
.is-cold .cell-miss { color: #3b82f6; }

.note {
  font-size: 12px;
  line-height: 1.8;
}
</style>
