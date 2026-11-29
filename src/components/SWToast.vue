<template>
  <transition name="xc-fade">
    <div v-if="state" class="sw-toast" :class="state.type">
      <span class="sw-dot" />
      <span class="sw-text">{{ state.text }}</span>
      <button v-if="state.type === 'update'" class="sw-btn" @click="reload">刷新</button>
      <button class="sw-close" aria-label="关闭" @click="state = null">✕</button>
    </div>
  </transition>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

const state = ref(null)
let timer = null

function show(type, text, duration = 5000) {
  clearTimeout(timer)
  state.value = { type, text }
  if (duration > 0) timer = setTimeout(() => (state.value = null), duration)
}

function reload() {
  // 让等待中的新 SW 立即接管，随后 main.js 的 controllerchange 会触发重载
  window.dispatchEvent(new CustomEvent('sw:apply-update'))
}

function onNeedRefresh() {
  // 有新版本：不自动刷新，避免打断用户正在填的表单
  show('update', '已更新到新版本，点击刷新生效', 0)
}

function onOfflineReady() {
  show('offline', '已缓存完成，现在可以离线使用了')
}

function onOffline() {
  show('warn', '网络已断开，正在使用离线缓存', 0)
}

function onOnline() {
  show('offline', '网络已恢复', 2600)
}

onMounted(() => {
  window.addEventListener('sw:need-refresh', onNeedRefresh)
  window.addEventListener('sw:offline-ready', onOfflineReady)
  window.addEventListener('offline', onOffline)
  window.addEventListener('online', onOnline)
})

onBeforeUnmount(() => {
  clearTimeout(timer)
  window.removeEventListener('sw:need-refresh', onNeedRefresh)
  window.removeEventListener('sw:offline-ready', onOfflineReady)
  window.removeEventListener('offline', onOffline)
  window.removeEventListener('online', onOnline)
})
</script>

<style scoped lang="less">
.sw-toast {
  position: fixed;
  left: 50%;
  bottom: 22px;
  transform: translateX(-50%);
  z-index: 3200;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: calc(100vw - 32px);
  padding: 9px 12px 9px 14px;
  border-radius: 999px;
  font-size: 13px;
  color: var(--xc-text);
  background: var(--xc-card-solid);
  border: 1px solid rgba(232, 199, 102, 0.3);
  box-shadow: 0 12px 34px rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(16px);
  animation: xc-fade-up 0.32s var(--xc-ease) both;
}

.sw-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--xc-cyan);
  box-shadow: 0 0 10px var(--xc-cyan);
  flex-shrink: 0;
}

.sw-toast.update .sw-dot {
  background: var(--xc-gold);
  box-shadow: 0 0 10px var(--xc-gold);
}

.sw-toast.warn .sw-dot {
  background: #fbbf24;
  box-shadow: 0 0 10px #fbbf24;
}

.sw-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sw-btn,
.sw-close {
  border: none;
  cursor: pointer;
  border-radius: 999px;
  flex-shrink: 0;
  transition: all 0.2s var(--xc-ease);
}

.sw-btn {
  padding: 3px 12px;
  font-size: 12px;
  font-weight: 600;
  color: #22170a;
  background: linear-gradient(135deg, #f7e7a6, #e8c766);

  &:hover {
    filter: brightness(1.08);
  }
}

.sw-close {
  width: 22px;
  height: 22px;
  line-height: 1;
  font-size: 12px;
  background: transparent;
  color: var(--xc-text-sub);

  &:hover {
    color: var(--xc-text);
    background: rgba(140, 92, 20, 0.12);
  }
}
</style>
