import { defineStore } from 'pinia'

const K = {
  theme: 'll_theme',
  profile: 'll_profile',
  fav: 'll_fav',
  his: 'll_his',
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
    profile: read(K.profile, { birthday: '1995-05-20', birthTime: '14:30', name: '', luckyNumbers: [] }),
    favList: read(K.fav, []),
    hisList: read(K.his, []),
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
    saveProfile(p) {
      this.profile = { ...this.profile, ...p }
      this.persist(K.profile, this.profile)
    },
    addFav(item) {
      this.favList.unshift(item)
      if (this.favList.length > 200) this.favList.splice(200)
      this.persist(K.fav, this.favList)
    },
    delFav(id) {
      this.favList = this.favList.filter((x) => x.id !== id)
      this.persist(K.fav, this.favList)
    },
    clearFav() {
      this.favList = []
      this.persist(K.fav, this.favList)
    },
    addHis(item) {
      this.hisList.unshift(item)
      if (this.hisList.length > 100) this.hisList.splice(100)
      this.persist(K.his, this.hisList)
    },
    clearHis() {
      this.hisList = []
      this.persist(K.his, this.hisList)
    },
    ackNotice() {
      this.noticeAck = true
      this.persist(K.notice, true)
    }
  }
})
