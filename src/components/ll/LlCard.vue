<template>
  <section class="ll-card" :class="{ 'll-card--pad': pad }">
    <header v-if="title || $slots.title || $slots.extra" class="ll-card__head">
      <div class="ll-card__head-main">
        <slot name="title">
          <h3 class="ll-card__title">{{ title }}</h3>
          <p v-if="subtitle" class="ll-card__sub">{{ subtitle }}</p>
        </slot>
      </div>
      <div v-if="$slots.extra" class="ll-card__head-extra">
        <slot name="extra" />
      </div>
    </header>
    <div class="ll-card__body">
      <slot />
    </div>
  </section>
</template>

<script setup>
defineProps({
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  pad: { type: Boolean, default: true }
})
</script>

<style scoped>
.ll-card {
  position: relative;
  background: var(--ll-glass);
  border: 1px solid var(--ll-border);
  border-radius: var(--ll-radius);
  backdrop-filter: blur(var(--ll-glass-blur));
  -webkit-backdrop-filter: blur(var(--ll-glass-blur));
  transition: border-color 0.3s var(--ll-ease), background 0.3s var(--ll-ease),
    transform 0.3s var(--ll-ease);
}
.ll-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px 0;
}
.ll-card__title {
  font-size: 15px;
  font-weight: 700;
  color: var(--ll-text-1);
  letter-spacing: 0.3px;
}
.ll-card__sub {
  margin-top: 2px;
  font-size: 12.5px;
  color: var(--ll-text-3);
}
.ll-card__head-extra {
  flex-shrink: 0;
}
.ll-card__body {
  padding: 16px 18px;
}
.ll-card--pad .ll-card__body {
  padding: 18px;
}
</style>
