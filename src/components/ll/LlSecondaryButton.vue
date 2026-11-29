<template>
  <button
    type="button"
    class="ll-btn ll-btn--secondary"
    :class="{ 'is-block': block }"
    :disabled="disabled"
    @click="emit('click', $event)"
  >
    <slot />
  </button>
</template>

<script setup>
defineProps({
  block: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false }
})
const emit = defineEmits(['click'])
</script>

<style scoped>
.ll-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 38px;
  padding: 0 16px;
  border-radius: var(--ll-radius-sm);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.25s var(--ll-ease);
  white-space: nowrap;
}
.ll-btn--secondary {
  color: var(--ll-text-2);
  background: var(--ll-panel);
  border: 1px solid var(--ll-border);
}
.ll-btn--secondary:hover:not(:disabled) {
  color: var(--ll-text-1);
  border-color: var(--ll-border-strong);
  background: #162236;
}
.ll-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.is-block {
  width: 100%;
}
</style>
