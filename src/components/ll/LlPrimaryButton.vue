<template>
  <button
    type="button"
    class="ll-btn ll-btn--primary"
    :class="{ 'is-block': block, 'is-loading': loading, 'is-danger': danger }"
    :disabled="disabled || loading"
    @click="emit('click', $event)"
  >
    <span v-if="loading" class="ll-btn__spin" aria-hidden="true" />
    <slot />
  </button>
</template>

<script setup>
defineProps({
  block: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  danger: { type: Boolean, default: false }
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
  border: 1px solid transparent;
  border-radius: var(--ll-radius-sm);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.2px;
  cursor: pointer;
  transition: all 0.25s var(--ll-ease);
  white-space: nowrap;
}
.ll-btn--primary {
  color: #fff;
  background: linear-gradient(135deg, var(--ll-brand-soft), var(--ll-brand) 55%, var(--ll-brand-deep));
  box-shadow: 0 6px 18px rgba(43, 110, 242, 0.28);
}
.ll-btn--primary:hover:not(:disabled) {
  filter: brightness(1.08);
  box-shadow: 0 8px 22px rgba(43, 110, 242, 0.38);
}
.ll-btn--primary:active:not(:disabled) {
  transform: translateY(1px);
}
.ll-btn--primary.is-danger {
  background: linear-gradient(135deg, #ff7a88, var(--ll-danger) 55%, #c22b3a);
  box-shadow: 0 6px 18px rgba(255, 91, 107, 0.28);
}
.ll-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.is-block {
  width: 100%;
}
.ll-btn__spin {
  width: 15px;
  height: 15px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #fff;
  border-radius: 50%;
  animation: ll-spin 0.8s linear infinite;
}
@keyframes ll-spin {
  to { transform: rotate(1turn); }
}
</style>
