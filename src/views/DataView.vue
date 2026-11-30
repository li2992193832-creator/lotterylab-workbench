<template>
  <div class="data-view">
    <header class="data-view__head">
      <h1 class="xc-section-title">数据管理</h1>
      <p class="xc-section-sub">本地知识库留存官方公开开奖公告，可查看缓存规模、按彩种同步公开数据，并跟踪运行过程。</p>
    </header>

    <section class="data-view__badges">
      <LlDataBadge label="收录彩种" :value="kb.types.length || registryCount" tone="brand" />
      <LlDataBadge label="本地缓存期数" :value="kb.total" tone="accent" />
      <LlDataBadge label="后端状态" :value="kb.offline ? '离线' : '在线'" :tone="kb.offline ? 'danger' : 'success'" />
      <LlDataBadge label="同步状态" :value="kb.syncing ? '同步中' : '空闲'" tone="warm" />
    </section>

    <div class="data-view__grid">
      <LlCard title="知识库目录" subtitle="各彩种本地缓存期数与最近同步时间">
        <template #extra>
          <LlPrimaryButton :loading="kb.syncing" @click="onSyncAll">一键同步全部</LlPrimaryButton>
        </template>
        <div class="data-table">
          <div v-for="t in kb.types" :key="t.key" class="data-table__row">
            <div class="data-table__main">
              <span class="data-table__name">{{ t.name }}</span>
              <span class="data-table__meta">{{ t.storedCount ?? 0 }} 期 · {{ formatTime(t.lastSync) }}</span>
            </div>
            <LlSecondaryButton :disabled="kb.syncing" @click="onSyncOne(t)">同步该彩种</LlSecondaryButton>
          </div>
          <p v-if="!kb.types.length" class="data-table__empty">暂无目录，请先同步数据。</p>
        </div>
      </LlCard>

      <LlCard title="运行日志" subtitle="同步与加载过程的本地记录">
        <LlTerminal :logs="logs" />
      </LlCard>
    </div>

    <LlAlertBanner tone="info" class="data-view__note" title="数据口径">
      所有数据来自官方公开开奖公告，仅做事后统计与可视化研究；本页不提供任何预测、荐号或购彩建议。
    </LlAlertBanner>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useMessage } from 'naive-ui'
import LlDataBadge from '@/components/ll/LlDataBadge.vue'
import LlCard from '@/components/ll/LlCard.vue'
import LlPrimaryButton from '@/components/ll/LlPrimaryButton.vue'
import LlSecondaryButton from '@/components/ll/LlSecondaryButton.vue'
import LlTerminal from '@/components/ll/LlTerminal.vue'
import LlAlertBanner from '@/components/ll/LlAlertBanner.vue'
import { useKnowledgeStore } from '@/stores/knowledge'
import { REGISTRY } from '../../shared/registry.mjs'

const kb = useKnowledgeStore()
const message = useMessage()
const registryCount = REGISTRY.length

const logs = ref([])
function pushLog(text, level = 'info') {
  logs.value.push({ time: formatTime(new Date().toISOString()), level, text })
}

onMounted(async () => {
  if (!kb.loaded) {
    pushLog('开始加载知识库目录…')
    await kb.loadTypes()
    pushLog(kb.offline ? '目录加载失败，后端可能未启动' : `目录加载完成，共 ${kb.types.length} 个彩种`, kb.offline ? 'error' : 'ok')
  }
})

async function onSyncAll() {
  pushLog('触发全量公开数据同步…')
  try {
    const report = await kb.syncAll(message)
    pushLog(`全量同步完成：成功 ${report?.ok ?? 0} / 共 ${report?.total ?? 0}`, 'ok')
  } catch (err) {
    pushLog(`全量同步失败：${err.message}`, 'error')
  }
}

async function onSyncOne(t) {
  pushLog(`开始同步 ${t.name}…`)
  try {
    await kb.syncType(t.key, message)
    pushLog(`${t.name} 同步完成`, 'ok')
  } catch (err) {
    pushLog(`${t.name} 同步失败：${err.message}`, 'error')
  }
}

function formatTime(t) {
  if (!t) return '暂无记录'
  // lastSync 可能是 { started_at, finished_at, ... } 对象，解包取最近完成时间
  const raw = typeof t === 'object' ? (t.finished_at || t.started_at || '') : t
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return typeof raw === 'string' ? raw : '暂无记录'
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

const registryNames = computed(() => REGISTRY.map((r) => r.name).join('、'))
void registryNames
</script>

<style scoped>
.data-view {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.data-view__badges {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
}
.data-view__grid {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 16px;
}
.data-table {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.data-table__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--ll-border);
  border-radius: var(--ll-radius-sm);
  background: var(--ll-panel);
}
.data-table__main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.data-table__name {
  font-size: 14px;
  font-weight: 700;
  color: var(--ll-text-1);
}
.data-table__meta {
  font-size: 12px;
  color: var(--ll-text-3);
  font-variant-numeric: tabular-nums;
}
.data-table__empty {
  padding: 24px;
  text-align: center;
  color: var(--ll-text-3);
}
.data-view__note {
  margin-top: 4px;
}

@media (max-width: 1080px) {
  .data-view__grid {
    grid-template-columns: 1fr;
  }
  .data-view__badges {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
