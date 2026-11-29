<template>
  <LlCard :title="title" :subtitle="subtitle">
    <template #extra><slot name="extra" /></template>
    <div class="ll-chart">
      <slot />
    </div>
  </LlCard>
</template>

<script setup>
import LlCard from './LlCard.vue'

defineProps({
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' }
})
</script>

<style scoped>
.ll-chart {
  width: 100%;
  min-height: 260px;
}
</style>
