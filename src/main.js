import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import reveal from './directives/reveal'
import './styles/global.less'
import './styles/animation.less'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.directive('reveal', reveal)

app.mount('#app')

/* ============ Service Worker 注册（仅生产环境） ============ */
// Service Worker 只在 HTTPS 或 localhost 下可用。
// 有新版本时只弹提示、不强制刷新，避免打断用户正在填的表单。
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext) {
  const base = import.meta.env.BASE_URL || '/'
  const swUrl = new URL('sw.js', window.location.origin + base).href

  let refreshing = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // 用户点了"刷新"并让新 SW 接管后，这里才真正重载
    if (refreshing) return
    refreshing = true
    window.location.reload()
  })

  const notify = (type) => window.dispatchEvent(new CustomEvent('sw:' + type))

  navigator.serviceWorker
    .register(swUrl, { scope: base })
    .then((reg) => {
      // 已有等待中的新版本
      if (reg.waiting && navigator.serviceWorker.controller) {
        notify('need-refresh')
        return
      }

      const firstInstall = !navigator.serviceWorker.controller

      reg.addEventListener('updatefound', () => {
        const nw = reg.installing
        if (!nw) return
        nw.addEventListener('statechange', () => {
          if (nw.state !== 'installed') return
          if (navigator.serviceWorker.controller) {
            // 不是首次安装 → 说明有新版本待接管
            notify('need-refresh')
          } else if (firstInstall) {
            notify('offline-ready')
          }
        })
      })
    })
    .catch((err) => {
      // 注册失败不影响主流程，静默降级
      console.warn('[PWA] Service Worker 注册失败：', err)
    })
}

/* ============ 供 Toast 里的「刷新」按钮调用 ============ */
window.addEventListener('sw:apply-update', async () => {
  const reg = await navigator.serviceWorker?.getRegistration()
  const waiting = reg?.waiting
  if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' })
  else window.location.reload()
})
