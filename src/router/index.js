import { createRouter, createWebHistory } from 'vue-router'

/**
 * LotteryLab 七页骨架：
 *  /dashboard 数据看板  /records 开奖记录  /trend 走势图表
 *  /heatmap 热力统计    /schemes 方案研究  /data 数据管理  /settings 系统设置
 * 旧版本中涉及会员、命理、足球、神谕等页面不再挂载，相关路径统一重定向到看板。
 */
const routes = [
  { path: '/', redirect: '/dashboard' },
  {
    path: '/dashboard',
    name: 'dashboard',
    component: () => import('@/views/WorkbenchView.vue'),
    meta: { title: '数据看板' }
  },
  {
    path: '/records',
    name: 'records',
    component: () => import('@/views/KnowledgeView.vue'),
    meta: { title: '开奖记录' }
  },
  {
    path: '/trend',
    name: 'trend',
    component: () => import('@/views/TrendView.vue'),
    meta: { title: '走势图表' }
  },
  {
    path: '/heatmap',
    name: 'heatmap',
    component: () => import('@/views/MissingView.vue'),
    meta: { title: '热力统计' }
  },
  {
    path: '/schemes',
    name: 'schemes',
    component: () => import('@/views/PickView.vue'),
    meta: { title: '方案研究' }
  },
  {
    path: '/data',
    name: 'data',
    component: () => import('@/views/DataView.vue'),
    meta: { title: '数据管理' }
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('@/views/SettingsView.vue'),
    meta: { title: '系统设置' }
  },

  // 合规文档保留
  { path: '/agreement', name: 'agreement', component: () => import('@/views/AgreementView.vue'), meta: { title: '用户协议' } },
  { path: '/privacy', name: 'privacy', component: () => import('@/views/PrivacyView.vue'), meta: { title: '隐私政策' } },

  // 旧路径兼容重定向
  { path: '/workbench', redirect: '/dashboard' },
  { path: '/knowledge', redirect: '/records' },
  { path: '/analysis', redirect: '/heatmap' },
  { path: '/missing', redirect: '/heatmap' },
  { path: '/pick', redirect: '/schemes' },
  { path: '/shake', redirect: '/schemes' },
  { path: '/3d', redirect: '/schemes' },
  { path: '/vault', redirect: '/schemes' },
  { path: '/check', redirect: '/dashboard' },

  // 已下线：会员 / 命理 / 足球 / 神谕 / 幸运诱导等
  { path: '/oracle', redirect: '/dashboard' },
  { path: '/football', redirect: '/dashboard' },
  { path: '/member', redirect: '/dashboard' },
  { path: '/fortune', redirect: '/dashboard' },
  { path: '/profile', redirect: '/dashboard' },
  { path: '/lucky', redirect: '/dashboard' },
  { path: '/birthday', redirect: '/dashboard' },
  { path: '/home', redirect: '/dashboard' },

  { path: '/:pathMatch(.*)*', name: 'notfound', component: () => import('@/views/NotFoundView.vue'), meta: { title: '页面不存在' } }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, saved) {
    return saved || { top: 0 }
  }
})

router.afterEach((to) => {
  const base = 'LotteryLab 彩研工作台'
  document.title = to.meta?.title ? `${to.meta.title} · ${base}` : base
})

export default router
