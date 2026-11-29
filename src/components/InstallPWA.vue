<template>
  <transition name="xc-fade">
    <div v-if="visible" class="pwa-tip xc-card" role="dialog" aria-label="安装应用">
      <button class="pwa-close" aria-label="关闭" @click="dismiss">✕</button>

      <div class="pwa-icon">▦</div>

      <div class="pwa-body">
        <div class="pwa-title">把「LotteryLab」装到桌面</div>
        <div class="pwa-desc">
          {{ tipText }}
        </div>
      </div>

      <div class="pwa-actions">
        <n-button v-if="canInstall" type="primary" size="small" @click="doInstall">
          立即安装
        </n-button>
        <n-button v-else size="small" tertiary @click="showGuide = !showGuide">
          {{ showGuide ? '收起' : '查看步骤' }}
        </n-button>
      </div>

      <ol v-if="showGuide" class="pwa-guide">
        <li><b>iPhone / iPad（Safari）</b>：点底部「分享」↑ → 选「添加到主屏幕」→ 确认。</li>
        <li><b>安卓（Chrome / Edge）</b>：点右上角 ⋮ → 「安装应用」或「添加到主屏幕」。</li>
        <li><b>电脑（Chrome / Edge）</b>：地址栏右侧的安装图标 ⊕，或 ⋮ → 「安装 LotteryLab」。</li>
        <li>安装后可离线打开、独立窗口运行，图标与原生 App 一致。</li>
      </ol>
    </div>
  </transition>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { NButton } from 'naive-ui'

const DISMISS_KEY = 'xc_pwa_tip_dismissed'
const INSTALLED_KEY = 'xc_pwa_installed'

const visible = ref(false)
const showGuide = ref(false)
const deferred = ref(null)
const isIOS = ref(false)
const isStandalone = ref(false)

const canInstall = computed(() => !!deferred.value)

const tipText = computed(() => {
  if (deferred.value) return '装到桌面后，可离线使用、独立窗口打开，不再受浏览器标签页干扰。'
  if (isIOS.value) return '在 Safari 中点「分享 → 添加到主屏幕」，即可像 App 一样使用。'
  return '支持一键安装到桌面/开始菜单，离线也能打开。'
})

function isIOSSafari() {
  const ua = navigator.userAgent
  const iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  // iOS 上只有 Safari 内核支持添加到主屏幕（Chrome/微信内置浏览器并不支持）
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|QQ|MicroMessenger/.test(ua)
  return iOS && safari
}

function onBeforeInstallPrompt(e) {
  // 阻止浏览器默认的迷你信息条，改用我们自己的引导卡片
  e.preventDefault()
  deferred.value = e
  maybeShow()
}

function onAppInstalled() {
  localStorage.setItem(INSTALLED_KEY, '1')
  deferred.value = null
  visible.value = false
}

function maybeShow() {
  if (localStorage.getItem(INSTALLED_KEY) === '1') return
  if (localStorage.getItem(DISMISS_KEY) === '1') return
  // 浏览器里判断：已经以独立窗口运行说明装过了
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
  if (standalone) return

  isIOS.value = isIOSSafari()
  // 桌面端没有 beforeinstallprompt 时，也给出手动步骤（Chrome/Edge 都支持）
  visible.value = true
}

function doInstall() {
  const e = deferred.value
  if (!e) return
  e.prompt()
  e.userChoice.then((choice) => {
    if (choice.outcome === 'accepted') localStorage.setItem(INSTALLED_KEY, '1')
    else localStorage.setItem(DISMISS_KEY, '1')
    deferred.value = null
    visible.value = false
  })
}

function dismiss() {
  localStorage.setItem(DISMISS_KEY, '1')
  visible.value = false
}

onMounted(() => {
  // 非 HTTPS / 非 localhost 下没有 Service Worker，也不弹安装引导，避免误导
  const secure = window.isSecureContext
  if (!secure) return

  isStandalone.value =
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true

  window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
  window.addEventListener('appinstalled', onAppInstalled)

  // 没有 beforeinstallprompt 的浏览器（iOS Safari / Firefox）延迟几秒后给手动步骤
  setTimeout(() => {
    if (!deferred.value) maybeShow()
  }, 6000)
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
  window.removeEventListener('appinstalled', onAppInstalled)
})
</script>

<style scoped lang="less">
.pwa-tip {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 3000;
  width: min(360px, calc(100vw - 36px));
  padding: 14px 16px;
  display: grid;
  grid-template-columns: 40px 1fr auto;
  grid-template-areas:
    'icon body act'
    'guide guide guide';
  gap: 10px 12px;
  align-items: center;
  background: var(--xc-card-solid);
  border: 1px solid rgba(43, 110, 242, 0.28);
  box-shadow:
    0 18px 48px rgba(0, 0, 0, 0.55),
    0 0 34px rgba(43, 110, 242, 0.22);
  backdrop-filter: blur(18px) saturate(150%);
  animation: xc-fade-up 0.45s var(--xc-ease) both;
}

.pwa-close {
  position: absolute;
  top: 6px;
  right: 8px;
  width: 24px;
  height: 24px;
  line-height: 1;
  border: none;
  background: transparent;
  color: var(--xc-text-sub);
  font-size: 13px;
  cursor: pointer;
  border-radius: 6px;
  transition: all 0.2s var(--xc-ease);

  &:hover {
    color: var(--xc-gold);
    background: rgba(43, 110, 242, 0.12);
  }
}

.pwa-icon {
  grid-area: icon;
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  font-size: 22px;
  border-radius: 12px;
  background: radial-gradient(circle at 32% 28%, rgba(43, 110, 242, 0.34), rgba(43, 110, 242, 0.2));
  border: 1px solid rgba(43, 110, 242, 0.3);
  animation: xc-breathe 3.4s var(--xc-ease) infinite;
}

.pwa-body {
  grid-area: body;
  min-width: 0;
}

.pwa-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--xc-gold);
  letter-spacing: 0.4px;
}

.pwa-desc {
  margin-top: 3px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--xc-text-sub);
}

.pwa-actions {
  grid-area: act;
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

.pwa-guide {
  grid-area: guide;
  margin: 2px 0 0;
  padding: 10px 12px 10px 28px;
  list-style: decimal;
  border-top: 1px dashed rgba(43, 110, 242, 0.2);
  font-size: 12px;
  line-height: 1.85;
  color: var(--xc-text-sub);

  b {
    color: var(--xc-text);
  }
}

@media (max-width: 560px) {
  .pwa-tip {
    right: 12px;
    left: 12px;
    bottom: 12px;
    width: auto;
    grid-template-columns: 36px 1fr;
    grid-template-areas:
      'icon body'
      'act act'
      'guide guide';
  }

  .pwa-actions {
    justify-content: flex-end;
  }
}
</style>
