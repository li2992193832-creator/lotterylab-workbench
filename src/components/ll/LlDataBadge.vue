<template>
  <div class="ll-badge" :class="`ll-badge--${tone}`">
    <span class="ll-badge__label">{{ label }}</span>
    <span class="ll-badge__value">{{ value }}</span>
    <slot />
  </div>
</template>

<script setup>
defineProps({
  label: { type: String, default: '' },
  value: { type: [String, Number], default: '' },
  tone: { type: String, default: 'muted' } // brand | accent | warm | success | danger | muted
})
</script>

<style scoped>
.ll-badge {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 12px 14px;
  border-radius: var(--ll-radius-sm);
  background: var(--ll-panel);
  border: 1px solid var(--ll-border);
}
.ll-badge__label {
  font-size: 12px;
  color: var(--ll-text-3);
}
.ll-badge__value {
  font-size: 20px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: var(--ll-text-1);
}
.ll-badge--brand .ll-badge__value { color: var(--ll-brand-soft); }
.ll-badge--accent .ll-badge__value { color: var(--ll-accent); }
.ll-badge--warm .ll-badge__value { color: var(--ll-warm); }
.ll-badge--success .ll-badge__value { color: var(--ll-success); }
.ll-badge--danger .ll-badge__value { color: var(--ll-danger); }
</style>
