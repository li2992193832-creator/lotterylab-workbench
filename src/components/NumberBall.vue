<template>
  <span class="xc-ball" :class="`xc-ball--${color}`" :style="style">{{ text }}</span>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  value: { type: [String, Number], required: true },
  color: { type: String, default: 'red' },
  delay: { type: Number, default: 0 }
})

const text = computed(() => String(props.value))
const style = computed(() => ({ animationDelay: `${props.delay}ms` }))
</script>

<style scoped>
.xc-ball {
  animation-name: xc-pop;
  animation-duration: 0.42s;
  animation-timing-function: var(--xc-ease);
  animation-fill-mode: both;
}
</style>
