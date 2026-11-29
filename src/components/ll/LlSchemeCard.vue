<template>
  <article class="ll-scheme">
    <header class="ll-scheme__head">
      <div>
        <h3 class="ll-scheme__title">{{ title }}</h3>
        <p v-if="subtitle" class="ll-scheme__sub">{{ subtitle }}</p>
      </div>
      <div v-if="$slots.extra" class="ll-scheme__extra"><slot name="extra" /></div>
    </header>
    <div v-if="tags && tags.length" class="ll-scheme__tags">
      <span v-for="t in tags" :key="t" class="ll-scheme__tag">{{ t }}</span>
    </div>
    <div class="ll-scheme__body"><slot /></div>
  </article>
</template>

<script setup>
defineProps({
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  tags: { type: Array, default: () => [] }
})
</script>

<style scoped>
.ll-scheme {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 18px;
  border: 1px solid var(--ll-border);
  border-radius: var(--ll-radius);
  background: var(--ll-glass);
  transition: border-color 0.25s var(--ll-ease), transform 0.25s var(--ll-ease);
}
.ll-scheme:hover {
  border-color: var(--ll-border-strong);
  transform: translateY(-2px);
}
.ll-scheme__head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}
.ll-scheme__title {
  font-size: 15px;
  font-weight: 700;
  color: var(--ll-text-1);
}
.ll-scheme__sub {
  margin-top: 2px;
  font-size: 12.5px;
  color: var(--ll-text-3);
}
.ll-scheme__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ll-scheme__tag {
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
  color: var(--ll-accent);
  background: rgba(54, 240, 255, 0.08);
  border: 1px solid rgba(54, 240, 255, 0.18);
}
.ll-scheme__body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>
