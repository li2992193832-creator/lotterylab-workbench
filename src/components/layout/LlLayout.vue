<template>
  <div class="ll-shell">
    <!-- ① 顶栏 -->
    <header class="ll-topbar">
      <router-link to="/dashboard" class="ll-brand" aria-label="LotteryLab 首页">
        <span class="ll-brand__mark" aria-hidden="true">
          <span class="ll-brand__dot" />
        </span>
        <span class="ll-brand__text">
          <span class="ll-brand__name">LotteryLab</span>
          <span class="ll-brand__sub">彩研工作台</span>
        </span>
      </router-link>

      <div class="ll-topbar__search">
        <span class="ll-topbar__search-icon" aria-hidden="true">⌕</span>
        <input
          v-model="keyword"
          class="ll-topbar__search-input"
          type="search"
          placeholder="搜索彩种或期号，回车跳转记录"
          @keyup.enter="onSearch"
        />
      </div>

      <div class="ll-topbar__actions">
        <button
          class="ll-topbar__btn"
          :disabled="kb.syncing"
          :title="kb.syncing ? '正在同步…' : '同步全部彩种公开数据'"
          @click="onSyncAll"
        >
          <span class="ll-topbar__btn-icon" :class="{ 'is-spin': kb.syncing }">⟳</span>
          <span class="ll-topbar__btn-label">{{ kb.syncing ? '同步中' : '一键同步' }}</span>
        </button>
        <button
          class="ll-topbar__btn"
          :title="app.isDark ? '切换到亮色' : '切换到暗色'"
          @click="app.toggleTheme()"
        >
          <span class="ll-topbar__btn-icon">{{ app.isDark ? '☀' : '☾' }}</span>
        </button>
        <router-link class="ll-topbar__btn" to="/settings" title="系统设置">
          <span class="ll-topbar__btn-icon">⚙</span>
        </router-link>
      </div>
    </header>

    <div class="ll-body">
      <!-- ② 侧栏 -->
      <aside class="ll-side" :class="{ 'is-collapsed': collapsed }">
        <nav class="ll-side__nav" aria-label="主导航">
          <LlNavPill
            v-for="item in navs"
            :key="item.to"
            :to="item.to"
            :icon="item.icon"
            :label="item.label"
            :active="route.path === item.to"
            :collapsed="collapsed"
          />
        </nav>
        <button class="ll-side__collapse" :title="collapsed ? '展开侧栏' : '收起侧栏'" @click="toggleCollapse">
          {{ collapsed ? '›' : '‹' }}
        </button>
      </aside>

      <!-- ③ 主工作区 -->
      <main class="ll-main">
        <div class="ll-main__scroll">
          <LlAlertBanner class="ll-main__banner" />
          <router-view v-slot="{ Component }">
            <transition name="ll-fade" mode="out-in">
              <component :is="Component" />
            </transition>
          </router-view>
        </div>
      </main>

      <!-- ④ 右辅面板槽（筛选 / 详情 / 导出 / 方案配置，按需挂载） -->
      <aside v-if="$slots.aside" class="ll-aside">
        <slot name="aside" />
      </aside>
    </div>

    <!-- ⑤ 底部状态栏 -->
    <footer class="ll-status">
      <span class="ll-status__item">v{{ version }}</span>
      <span class="ll-status__sep" />
      <span class="ll-status__item" :class="kb.offline ? 'is-offline' : 'is-online'">
        {{ statusText }}
      </span>
      <span class="ll-status__sep" />
      <span class="ll-status__item">本地缓存 {{ kb.total }} 期</span>
      <span class="ll-status__sep" />
      <span class="ll-status__item">最近同步 {{ lastSyncText }}</span>
      <span class="ll-status__spacer" />
      <a
        v-if="repoUrl"
        class="ll-status__item ll-status__link"
        :href="repoUrl"
        target="_blank"
        rel="noopener noreferrer"
      >
        GitHub
      </a>
    </footer>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMessage } from 'naive-ui'
import LlNavPill from '@/components/ll/LlNavPill.vue'
import LlAlertBanner from '@/components/ll/LlAlertBanner.vue'
import { useAppStore } from '@/stores/app'
import { useKnowledgeStore } from '@/stores/knowledge'

const route = useRoute()
const router = useRouter()
const message = useMessage()
const app = useAppStore()
const kb = useKnowledgeStore()

const version = '1.0.1'
// 仓库地址；留空则状态栏不显示 GitHub 入口
const repoUrl = 'https://github.com/li2992193832-creator/lotterylab-workbench'

const navs = [
  { to: '/dashboard', label: '数据看板', icon: '▦' },
  { to: '/records', label: '开奖记录', icon: '🗂' },
  { to: '/trend', label: '走势图表', icon: '📈' },
  { to: '/heatmap', label: '热力统计', icon: '🔥' },
  { to: '/schemes', label: '方案研究', icon: '🎯' },
  { to: '/data', label: '数据管理', icon: '🗄' },
  { to: '/settings', label: '系统设置', icon: '⚙' }
]

const collapsed = ref(localStorage.getItem('ll_nav_collapsed') === '1')
function toggleCollapse() {
  collapsed.value = !collapsed.value
  localStorage.setItem('ll_nav_collapsed', collapsed.value ? '1' : '0')
}

const keyword = ref('')
function onSearch() {
  const kw = keyword.value.trim()
  router.push(kw ? `/records?kw=${encodeURIComponent(kw)}` : '/records')
}

async function onSyncAll() {
  try {
    await kb.syncAll(message)
  } catch (err) {
    /* 错误已由 store 内 message 提示 */
  }
}

const statusText = computed(() => {
  if (kb.syncing) return '同步中…'
  if (kb.offline) return '本地离线'
  return '后端已连接'
})

const lastSyncText = computed(() => {
  const meta = kb.selectedTypeMeta
  return meta?.lastSync ? formatTime(meta.lastSync) : '暂无记录'
})

function formatTime(t) {
  if (!t) return '暂无记录'
  // lastSync 可能是 { started_at, finished_at, ... } 对象，解包取最近完成时间
  const raw = typeof t === 'object' ? (t.finished_at || t.started_at || '') : t
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return typeof raw === 'string' ? raw : '暂无记录'
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
</script>

<style scoped>
.ll-shell {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
}

/* 顶栏 */
.ll-topbar {
  display: flex;
  align-items: center;
  gap: 16px;
  height: 60px;
  padding: 0 18px;
  border-bottom: 1px solid var(--ll-border);
  background: var(--ll-glass);
  backdrop-filter: blur(var(--ll-glass-blur));
  -webkit-backdrop-filter: blur(var(--ll-glass-blur));
  position: sticky;
  top: 0;
  z-index: 100;
}
.ll-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}
.ll-brand__mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: linear-gradient(135deg, var(--ll-brand-soft), var(--ll-brand-deep));
  box-shadow: 0 4px 14px rgba(43, 110, 242, 0.35);
}
.ll-brand__dot {
  width: 12px;
  height: 12px;
  border-radius: 4px;
  background: var(--ll-accent);
  box-shadow: 0 0 10px rgba(54, 240, 255, 0.7);
}
.ll-brand__text {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}
.ll-brand__name {
  font-size: 17px;
  font-weight: 800;
  letter-spacing: 0.5px;
  color: var(--ll-text-1);
}
.ll-brand__sub {
  font-size: 11px;
  color: var(--ll-text-3);
  letter-spacing: 1px;
}

.ll-topbar__search {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 420px;
  margin: 0 auto;
  padding: 0 12px;
  height: 38px;
  border-radius: var(--ll-radius-sm);
  background: var(--ll-panel);
  border: 1px solid var(--ll-border);
}
.ll-topbar__search-icon {
  color: var(--ll-text-3);
  font-size: 16px;
}
.ll-topbar__search-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: var(--ll-text-1);
  font-size: 14px;
}
.ll-topbar__search-input::placeholder {
  color: var(--ll-text-3);
}

.ll-topbar__actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.ll-topbar__btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--ll-border);
  border-radius: var(--ll-radius-sm);
  background: var(--ll-panel);
  color: var(--ll-text-2);
  cursor: pointer;
  transition: all 0.22s var(--ll-ease);
  font-size: 13px;
}
.ll-topbar__btn:hover:not(:disabled) {
  color: var(--ll-text-1);
  border-color: var(--ll-border-strong);
}
.ll-topbar__btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.ll-topbar__btn-icon {
  font-size: 15px;
}
.is-spin {
  display: inline-block;
  animation: ll-rot 0.9s linear infinite;
}
@keyframes ll-rot {
  to { transform: rotate(1turn); }
}

/* 主体 */
.ll-body {
  flex: 1;
  display: flex;
  min-height: 0;
}
.ll-side {
  position: relative;
  width: 216px;
  flex-shrink: 0;
  padding: 16px 12px;
  border-right: 1px solid var(--ll-border);
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: width 0.25s var(--ll-ease);
}
.ll-side.is-collapsed {
  width: 64px;
}
.ll-side__nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ll-side__collapse {
  margin-top: auto;
  height: 32px;
  border: 1px solid var(--ll-border);
  border-radius: var(--ll-radius-sm);
  background: var(--ll-panel);
  color: var(--ll-text-3);
  cursor: pointer;
  font-size: 16px;
}
.ll-side__collapse:hover {
  color: var(--ll-text-1);
}

.ll-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.ll-main__scroll {
  flex: 1;
  padding: 18px 22px 28px;
  overflow-y: auto;
}
.ll-main__banner {
  margin-bottom: 18px;
}

.ll-aside {
  width: 300px;
  flex-shrink: 0;
  border-left: 1px solid var(--ll-border);
  padding: 16px;
  overflow-y: auto;
}

/* 状态栏 */
.ll-status {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 34px;
  padding: 0 18px;
  border-top: 1px solid var(--ll-border);
  background: var(--ll-panel);
  font-size: 12px;
  color: var(--ll-text-3);
}
.ll-status__item {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.ll-status__sep {
  width: 1px;
  height: 12px;
  background: var(--ll-border);
}
.ll-status__spacer {
  flex: 1;
}
.ll-status__link {
  color: var(--ll-text-2);
}
.ll-status__link:hover {
  color: var(--ll-accent);
}
.is-online { color: var(--ll-success); }
.is-offline { color: var(--ll-warning); }

.ll-fade-enter-active,
.ll-fade-leave-active {
  transition: opacity 0.2s var(--ll-ease), transform 0.2s var(--ll-ease);
}
.ll-fade-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.ll-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (max-width: 900px) {
  .ll-side {
    width: 64px;
  }
  .ll-side__nav :deep(.ll-nav__label) {
    display: none;
  }
  .ll-topbar__search {
    display: none;
  }
  .ll-topbar__btn-label {
    display: none;
  }
}
</style>
