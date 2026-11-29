<template>
  <aside class="ll-banner" :class="`ll-banner--${tone}`" role="note">
    <span class="ll-banner__dot" aria-hidden="true" />
    <div class="ll-banner__body">
      <slot>
        <p class="ll-banner__title">{{ title }}</p>
        <p class="ll-banner__text">{{ text }}</p>
      </slot>
    </div>
  </aside>
</template>

<script setup>
defineProps({
  tone: { type: String, default: 'warn' }, // warn | info | success | danger
  title: { type: String, default: '合规说明' },
  text: {
    type: String,
    default:
      '本工具仅用于公开开奖数据学习、可视化研究与本地模拟体验，不提供投注、售彩、代出票、资金交易、付费预测或号码推荐。每期开奖相互独立，历史统计不代表未来概率。'
  }
})
</script>

<style scoped>
.ll-banner {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 13px 16px;
  border-radius: var(--ll-radius-sm);
  border: 1px solid var(--ll-border);
  background: var(--ll-panel);
}
.ll-banner__dot {
  width: 8px;
  height: 8px;
  margin-top: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}
.ll-banner--warn .ll-banner__dot { background: var(--ll-warning); box-shadow: 0 0 10px rgba(255, 199, 107, 0.5); }
.ll-banner--info .ll-banner__dot { background: var(--ll-accent); box-shadow: 0 0 10px rgba(54, 240, 255, 0.5); }
.ll-banner--success .ll-banner__dot { background: var(--ll-success); }
.ll-banner--danger .ll-banner__dot { background: var(--ll-danger); }
.ll-banner__title {
  font-size: 13px;
  font-weight: 700;
  color: var(--ll-text-1);
}
.ll-banner__text {
  margin-top: 2px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--ll-text-2);
}
</style>
