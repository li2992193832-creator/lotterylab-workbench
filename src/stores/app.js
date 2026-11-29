import { defineStore } from 'pinia'

const K = {
  theme: 'll_theme',
  notice: 'll_notice'
}

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : JSON.parse(raw)
  } catch {
    return fallback
  }
}

export const useAppStore = defineStore('app', {
  state: () => ({
    theme: read(K.theme, 'dark'),
    noticeAck: read(K.notice, false) || (typeof location !== 'undefined' && new URLSearchParams(location.search).has('ack'))
  }),

  getters: {
    isDark: (s) => s.theme === 'dark'
  },

  actions: {
    persist(key, val) {
      try {
        localStorage.setItem(key, JSON.stringify(val))
      } catch {
        /* 隐私模式下 localStorage 不可用时静默降级 */
      }
    },
    toggleTheme() {
      this.theme = this.theme === 'dark' ? 'light' : 'dark'
      this.persist(K.theme, this.theme)
      this.applyTheme()
    },
    applyTheme() {
      const root = document.documentElement
      root.classList.remove('theme-dark', 'theme-light')
      root.classList.add(this.theme === 'dark' ? 'theme-dark' : 'theme-light')
      root.style.colorScheme = this.theme
    },
    ackNotice() {
      this.noticeAck = true
      this.persist(K.notice, true)
    }
  }
})
