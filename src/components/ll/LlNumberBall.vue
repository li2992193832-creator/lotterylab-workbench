<template>
  <span class="ll-ball" :class="[`ll-ball--${variant}`]" :style="ballStyle">
    {{ num }}
  </span>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  num: { type: [String, Number], required: true },
  variant: { type: String, default: 'red' }, // red | blue | cyan | ghost
  size: { type: Number, default: 44 }
})

const ballStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  fontSize: `${Math.round(props.size * 0.36)}px`
}))
</script>

<style scoped>
.ll-ball {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: #fff;
  user-select: none;
}
.ll-ball--red {
  background: radial-gradient(circle at 32% 28%, #ffb28a, #e8623a 62%, #8f2f16);
  box-shadow: 0 4px 12px rgba(232, 98, 58, 0.3), inset 0 -3px 8px rgba(0, 0, 0, 0.3),
    inset 0 2px 6px rgba(255, 255, 255, 0.28);
}
.ll-ball--blue {
  background: radial-gradient(circle at 32% 28%, #7fb0ff, #2b6ef2 62%, #16356f);
  box-shadow: 0 4px 12px rgba(43, 110, 242, 0.32), inset 0 -3px 8px rgba(0, 0, 0, 0.3),
    inset 0 2px 6px rgba(255, 255, 255, 0.28);
}
.ll-ball--cyan {
  background: radial-gradient(circle at 32% 28%, #8ff3ff, #22b8cf 60%, #0b5563);
  color: #06222a;
  box-shadow: 0 4px 14px rgba(34, 184, 207, 0.3), inset 0 -3px 8px rgba(0, 0, 0, 0.22),
    inset 0 2px 6px rgba(255, 255, 255, 0.4);
}
.ll-ball--ghost {
  background: var(--ll-panel);
  color: var(--ll-text-3);
  border: 1px dashed var(--ll-border);
  box-shadow: none;
}
</style>
