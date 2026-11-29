<template>
  <router-link :to="to" class="ll-nav" :class="{ 'is-active': active, 'is-collapsed': collapsed }">
    <span class="ll-nav__icon" aria-hidden="true">{{ icon }}</span>
    <span v-if="!collapsed" class="ll-nav__label">{{ label }}</span>
  </router-link>
</template>

<script setup>
defineProps({
  to: { type: String, required: true },
  icon: { type: String, default: '' },
  label: { type: String, required: true },
  active: { type: Boolean, default: false },
  collapsed: { type: Boolean, default: false }
})
</script>

<style scoped>
.ll-nav {
  display: flex;
  align-items: center;
  gap: 11px;
  height: 42px;
  padding: 0 13px;
  border-radius: var(--ll-radius-sm);
  color: var(--ll-text-2);
  border: 1px solid transparent;
  transition: all 0.22s var(--ll-ease);
}
.ll-nav:hover {
  color: var(--ll-text-1);
  background: var(--ll-panel);
}
.ll-nav.is-active {
  color: var(--ll-text-1);
  background: linear-gradient(135deg, rgba(43, 110, 242, 0.22), rgba(43, 110, 242, 0.08));
  border-color: rgba(43, 110, 242, 0.35);
  box-shadow: inset 0 0 0 1px rgba(43, 110, 242, 0.12), 0 0 18px rgba(43, 110, 242, 0.12);
}
.ll-nav__icon {
  width: 20px;
  text-align: center;
  font-size: 16px;
  flex-shrink: 0;
}
.ll-nav__label {
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
}
.ll-nav.is-collapsed {
  justify-content: center;
  padding: 0;
}
</style>
