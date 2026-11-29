<template>
  <div class="ll-term">
    <div class="ll-term__bar">
      <span class="ll-term__title">{{ title }}</span>
      <span class="ll-term__count">{{ logs.length }} 条</span>
    </div>
    <div ref="bodyEl" class="ll-term__body">
      <p v-if="!logs.length" class="ll-term__empty">暂无日志，同步或分析后将在此显示过程记录。</p>
      <div v-for="(log, i) in logs" :key="i" class="ll-term__line" :class="`is-${log.level || 'info'}`">
        <span class="ll-term__time">{{ log.time }}</span>
        <span class="ll-term__level">{{ levelText(log.level) }}</span>
        <span class="ll-term__text">{{ log.text }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, nextTick } from 'vue'

const props = defineProps({
  title: { type: String, default: '运行日志' },
  logs: { type: Array, default: () => [] }
})

const bodyEl = ref(null)

const levelText = (lv) => ({ info: '信息', ok: '成功', warn: '提示', error: '错误' }[lv] || '信息')

watch(
  () => props.logs.length,
  async () => {
    await nextTick()
    if (bodyEl.value) bodyEl.value.scrollTop = bodyEl.value.scrollHeight
  }
)
</script>

<style scoped>
.ll-term {
  display: flex;
  flex-direction: column;
  height: 100%;
  border: 1px solid var(--ll-border);
  border-radius: var(--ll-radius-sm);
  background: #05080d;
  overflow: hidden;
}
.ll-term__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid var(--ll-border);
}
.ll-term__title {
  font-size: 13px;
  font-weight: 700;
  color: var(--ll-text-1);
}
.ll-term__count {
  font-size: 12px;
  color: var(--ll-text-3);
  font-variant-numeric: tabular-nums;
}
.ll-term__body {
  flex: 1;
  padding: 10px 14px;
  overflow-y: auto;
  font-family: 'SFMono-Regular', Consolas, Menlo, monospace;
  font-size: 12.5px;
  line-height: 1.8;
}
.ll-term__empty {
  color: var(--ll-text-3);
}
.ll-term__line {
  display: flex;
  gap: 10px;
  align-items: baseline;
}
.ll-term__time {
  color: var(--ll-text-3);
  flex-shrink: 0;
}
.ll-term__level {
  width: 38px;
  flex-shrink: 0;
  font-weight: 700;
}
.ll-term__text {
  color: var(--ll-text-2);
  word-break: break-word;
}
.is-info .ll-term__level { color: var(--ll-accent); }
.is-ok .ll-term__level { color: var(--ll-success); }
.is-warn .ll-term__level { color: var(--ll-warning); }
.is-error .ll-term__level { color: var(--ll-danger); }
</style>
