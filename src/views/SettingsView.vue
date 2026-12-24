<template>
  <div class="settings-view">
    <header class="settings-view__head">
      <h1 class="xc-section-title">系统设置</h1>
      <p class="xc-section-sub">外观、数据、更新与关于信息；所有配置仅保存在本机。</p>
    </header>

    <div class="settings-tabs" role="tablist">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        class="settings-tabs__item"
        :class="{ 'is-active': active === tab.key }"
        role="tab"
        @click="active = tab.key"
      >
        {{ tab.label }}
      </button>
    </div>

    <LlCard class="settings-panel">
      <!-- 外观 -->
      <section v-if="active === 'appearance'" class="settings-block">
        <h2 class="settings-block__title">外观主题</h2>
        <p class="settings-block__desc">在深色实验室与浅色报表之间切换，偏好仅保存在本机浏览器存储中。</p>
        <div class="settings-row">
          <LlSecondaryButton :class="{ 'is-active': app.isDark }" @click="setTheme('dark')">深色（默认）</LlSecondaryButton>
          <LlSecondaryButton :class="{ 'is-active': !app.isDark }" @click="setTheme('light')">浅色</LlSecondaryButton>
        </div>
      </section>

      <!-- 数据 -->
      <section v-if="active === 'data'" class="settings-block">
        <h2 class="settings-block__title">本地知识库</h2>
        <p class="settings-block__desc">开奖公告与统计结果仅写入本机用户目录，不上传公网；可在数据管理页查看目录并同步公开数据。</p>
        <ul class="settings-list">
          <li>数据库位置：本机用户目录下的 knowledge.db（由运行环境变量 XC_DB_PATH 覆盖）。</li>
          <li>同步方式：按彩种从官方公开公告来源拉取，做本地留存与事后统计。</li>
          <li>同步周期：可通过环境变量 XC_SYNC_INTERVAL_MIN 调整，默认 30 分钟。</li>
        </ul>
        <router-link to="/data"><LlSecondaryButton>前往数据管理</LlSecondaryButton></router-link>
      </section>

      <!-- 自动更新 -->
      <section v-if="active === 'updater'" class="settings-block">
        <h2 class="settings-block__title">自动更新</h2>
        <p class="settings-block__desc">桌面端基于 electron-updater，随 GitHub Release 发布安装包后自动检查新版本；更新来源仅为官方 GitHub Release，不接入任何第三方中转。</p>
        <div class="settings-row">
          <LlPrimaryButton :loading="checking" :disabled="!isElectron" @click="doCheckUpdate">
            {{ checking ? '检查中…' : '检查更新' }}
          </LlPrimaryButton>
        </div>
        <p class="settings-block__hint">
          版本：v{{ version }}
          <template v-if="statusText"> · {{ statusText }}</template>
        </p>
        <p v-if="!isElectron" class="settings-block__hint">当前为浏览器/网页环境，自动更新仅在打包后的桌面端可用。</p>
      </section>

      <!-- 手机与远程 -->
      <section v-if="active === 'remote'" class="settings-block">
        <h2 class="settings-block__title">手机与远程操控</h2>
        <p class="settings-block__desc">
          手机与电脑连同一个 Wi-Fi，用手机浏览器打开下面的入口即可查数据、问模型；访问需要令牌，令牌只在你这台电脑上可见。
        </p>

        <div v-if="remoteErr" class="remote-warn">{{ remoteErr }}</div>

        <template v-if="remoteInfo">
          <div class="remote-field">
            <span class="remote-label">访问令牌</span>
            <input class="remote-input" :value="remoteInfo.token" readonly />
            <button class="remote-btn" @click="copyText(remoteInfo.token)">复制</button>
            <button class="remote-btn" @click="onRotate">重置</button>
          </div>

          <div class="remote-field remote-field--col">
            <span class="remote-label">手机入口（同 Wi-Fi 下打开）</span>
            <div class="remote-links">
              <div v-for="(l, i) in remoteInfo.links" :key="l" class="remote-link-row">
                <a :href="l" target="_blank" rel="noreferrer" class="remote-link">{{ l }}</a>
                <button class="remote-btn" @click="copyText(l)">复制</button>
                <button class="remote-btn" @click="showQr(l)">二维码</button>
              </div>
              <span v-if="!remoteInfo.links.length" class="remote-hint">
                未检测到局域网地址，请确认电脑已连接 Wi-Fi 或有线网络
              </span>
            </div>
            <div v-if="qrSvg" class="remote-qr" v-html="qrSvg"></div>
          </div>

          <p class="remote-hint">
            安全提示：手机入口走局域网明文 HTTP，链接里带访问令牌（首次打开后页面会自动从地址栏清除）。请只在可信 Wi-Fi 使用，不要把链接转发给他人；怀疑泄露时点「重置」更换令牌。
          </p>

          <div class="remote-field remote-field--col">
            <span class="remote-label">飞书机器人（长连接，不需要公网 IP）</span>
            <div class="remote-grid">
              <input v-model="fs.appId" class="remote-input" placeholder="App ID（cli_ 开头）" />
              <input v-model="fs.appSecret" class="remote-input" type="password" placeholder="App Secret（留空表示不修改）" />
            </div>
            <div class="remote-field">
              <button class="remote-btn remote-btn--primary" @click="saveFeishu">保存并连接</button>
              <button class="remote-btn" @click="onRestartFeishu">重连</button>
              <button class="remote-btn" @click="onStopFeishu">断开</button>
              <span class="remote-hint">{{ fsStateText }}</span>
            </div>
            <p class="remote-hint">
              做法：飞书开放平台建自建应用 → 事件订阅选「长连接」→ 订阅 im.message.receive_v1 →
              开通「获取与发送单聊消息」权限 → 发布版本。机器人只响应单聊，群聊一律不理，也不会执行任何系统命令。
            </p>
          </div>

          <div class="remote-field remote-field--col">
            <span class="remote-label">消息推送（可选）</span>
            <div class="remote-grid">
              <select v-model="nt.channel" class="remote-input">
                <option value="wecom">企业微信群机器人</option>
                <option value="serverchan">Server 酱</option>
                <option value="webhook">通用 Webhook</option>
              </select>
              <input
                v-model="nt.webhook"
                class="remote-input"
                :placeholder="nt.channel === 'serverchan' ? '填 SendKey 即可' : 'Webhook 地址（留空表示不修改）'"
              />
            </div>
            <div class="remote-field">
              <button class="remote-btn remote-btn--primary" @click="saveNotify">保存</button>
              <button class="remote-btn" @click="onTestNotify">发一条测试</button>
              <span class="remote-hint">{{ notifyMsg }}</span>
            </div>
          </div>
        </template>
      </section>

      <!-- 关于 -->
      <section v-if="active === 'about'" class="settings-block">
        <h2 class="settings-block__title">关于 LotteryLab 彩研工作台</h2>
        <p class="settings-block__desc">版本 v{{ version }} · 公开开奖数据学习与可视化研究演示工具。</p>
        <p class="settings-block__desc">署名：弈博云天</p>
        <div class="settings-disclaimer">
          {{ disclaimer }}
        </div>
        <ul class="settings-list">
          <li>技术栈：Vue 3 · Vite · Pinia · ECharts · Node 内置 SQLite · Electron。</li>
          <li>合规边界：不投注、不售彩、不代购、不出票、不收会员费、不做付费预测、不推荐号码、不设返佣。</li>
          <li>收录范围：仅限中国大陆公开发行、官方可查的彩种；不收录境外及香港彩票。</li>
        </ul>
        <div class="settings-row">
          <router-link to="/agreement"><LlSecondaryButton>用户协议</LlSecondaryButton></router-link>
          <router-link to="/privacy"><LlSecondaryButton>隐私政策</LlSecondaryButton></router-link>
        </div>
      </section>

      <!-- 高级 -->
      <section v-if="active === 'advanced'" class="settings-block">
        <h2 class="settings-block__title">模型适配与统计口径</h2>
        <p class="settings-block__desc">内置模型适配层仅用于把本地统计数据转写为文字描述，不生成、不推荐任何号码。</p>
        <ul class="settings-list">
          <li>Provider 按 priority 顺序依次尝试，已开始流式输出后不中途切换。</li>
          <li>支持本地 Ollama 及可配置的云端接口；密钥仅保存在本机 llm-config.json。</li>
          <li>频率、遗漏、冷热、形态等指标均为历史事后统计，不代表未来概率。</li>
        </ul>
      </section>
    </LlCard>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onUnmounted } from 'vue'
import QRCode from 'qrcode'
import LlCard from '@/components/ll/LlCard.vue'
import LlPrimaryButton from '@/components/ll/LlPrimaryButton.vue'
import LlSecondaryButton from '@/components/ll/LlSecondaryButton.vue'
import { remoteApi } from '@/api/client'
import { useAppStore } from '@/stores/app'
import { useKnowledgeStore } from '@/stores/knowledge'

const app = useAppStore()
const kb = useKnowledgeStore()
const isElectron = typeof window !== 'undefined' && !!window.llApp?.isElectron
const version = ref('1.1.0')
const checking = ref(false)
const statusText = ref('')
let offUpdater = null

const statusMap = {
  checking: '正在检查更新…',
  available: '发现新版本，正在下载',
  'not-available': '当前已是最新版本',
  downloading: '正在下载更新…',
  downloaded: '更新已下载，重启后安装',
  error: '更新检查失败',
  disabled: '本地演示构建，未连接更新通道'
}

async function doCheckUpdate() {
  if (!isElectron) return
  checking.value = true
  statusText.value = statusMap.checking
  try {
    const res = await window.llApp.checkUpdate()
    statusText.value = statusMap[res?.status] || (res?.message || '检查完成')
  } catch (err) {
    statusText.value = statusMap.error
  } finally {
    checking.value = false
  }
}

onMounted(async () => {
  if (!kb.loaded) kb.loadTypes()
  loadRemote()
  if (isElectron) {
    try {
      version.value = (await window.llApp.getVersion()) || version.value
    } catch {
      /* 保留默认版本 */
    }
    offUpdater = window.llApp.onUpdaterStatus?.((p) => {
      if (p?.status === 'downloading') {
        statusText.value = `正在下载更新… ${p.percent ?? 0}%`
      } else {
        statusText.value = statusMap[p?.status] || p?.message || ''
      }
    })
  }
})

onUnmounted(() => {
  offUpdater?.()
})

const tabs = [
  { key: 'appearance', label: '外观' },
  { key: 'data', label: '数据' },
  { key: 'remote', label: '手机与远程' },
  { key: 'updater', label: '自动更新' },
  { key: 'about', label: '关于' },
  { key: 'advanced', label: '高级' }
]
const active = ref('appearance')

/* ---------- 手机与远程 ---------- */
const remoteInfo = ref(null)
const remoteErr = ref('')
const qrSvg = ref('')
const fs = reactive({ appId: '', appSecret: '' })
const fsStateText = ref('')
const nt = reactive({ channel: 'wecom', webhook: '' })
const notifyMsg = ref('')

const FEISHU_STATUS = {
  disabled: '未启用（先填 App ID 与 Secret）',
  incomplete: '配置不完整（缺少 App ID 或 App Secret）',
  connecting: '连接中…',
  connected: '已连接，可在飞书里直接发消息',
  ready: '已连接，可在飞书里直接发消息',
  error: '连接出错',
  stopped: '已断开'
}

async function refreshFeishuState() {
  try {
    const s = await remoteApi.feishuState()
    const base = FEISHU_STATUS[s?.status] || s?.status || '未知'
    fsStateText.value = s?.message ? `${base}（${s.message}）` : base
  } catch (err) {
    fsStateText.value = err.message
  }
}

async function loadRemote() {
  remoteErr.value = ''
  try {
    const info = await remoteApi.info()
    remoteInfo.value = info
    fs.appId = info.feishu?.appId || ''
    fs.appSecret = ''
    nt.channel = info.notify?.channel || 'wecom'
    nt.webhook = ''
    await refreshFeishuState()
    if (info.links?.length) await showQr(info.links[0])
  } catch (err) {
    remoteErr.value = `读取远程配置失败：${err.message}`
  }
}

async function showQr(url) {
  try {
    qrSvg.value = await QRCode.toString(url, { type: 'svg', margin: 1, width: 190 })
  } catch {
    qrSvg.value = ''
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    remoteErr.value = '已复制到剪贴板，可直接粘到微信/飞书发给自己'
  } catch {
    remoteErr.value = '复制失败，请手动选中复制'
  }
}

async function onRotate() {
  try {
    await remoteApi.rotate()
    await loadRemote()
    remoteErr.value = '令牌已重置，旧链接立即失效'
  } catch (err) {
    remoteErr.value = err.message
  }
}

async function saveFeishu() {
  try {
    const patch = { feishu: { enabled: true, appId: fs.appId } }
    if (fs.appSecret) patch.feishu.appSecret = fs.appSecret
    await remoteApi.config(patch)
    fs.appSecret = ''
    await refreshFeishuState()
  } catch (err) {
    remoteErr.value = err.message
  }
}

async function onRestartFeishu() {
  try {
    await remoteApi.feishuRestart()
    await refreshFeishuState()
  } catch (err) {
    remoteErr.value = err.message
  }
}

async function onStopFeishu() {
  try {
    await remoteApi.feishuStop()
    await refreshFeishuState()
  } catch (err) {
    remoteErr.value = err.message
  }
}

async function saveNotify() {
  notifyMsg.value = ''
  try {
    const patch = { notify: { enabled: true, channel: nt.channel } }
    if (nt.webhook) patch.notify.webhook = nt.webhook
    await remoteApi.config(patch)
    notifyMsg.value = '已保存'
    nt.webhook = ''
  } catch (err) {
    notifyMsg.value = err.message
  }
}

async function onTestNotify() {
  notifyMsg.value = '发送中…'
  try {
    const r = await remoteApi.notifyTest()
    notifyMsg.value = r?.ok ? '测试消息已发出' : `未发送：${r?.error || r?.reason || '推送未启用'}`
  } catch (err) {
    notifyMsg.value = err.message
  }
}

const disclaimer =
  'LotteryLab 彩研工作台仅为公开数据学习、可视化研究与本地模拟体验的技术演示工具，不提供任何投注、售彩、代出票、资金交易、付费预测、号码推荐等服务。彩票属于随机概率游戏，每期开奖相互独立，历史频率、遗漏、冷热、形态均不代表未来概率。请理性对待，如需购买请到线下正规门店。未满 18 周岁请勿使用。'

function setTheme(t) {
  app.theme = t
  app.persist('ll_theme', t)
  app.applyTheme()
}
</script>

<style scoped>
.settings-view {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.settings-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.settings-tabs__item {
  height: 36px;
  padding: 0 15px;
  border: 1px solid var(--ll-border);
  border-radius: var(--ll-radius-sm);
  background: var(--ll-panel);
  color: var(--ll-text-2);
  cursor: pointer;
  font-size: 13.5px;
  transition: all 0.22s var(--ll-ease);
}
.settings-tabs__item:hover {
  color: var(--ll-text-1);
}
.settings-tabs__item.is-active {
  color: #fff;
  background: linear-gradient(135deg, var(--ll-brand-soft), var(--ll-brand));
  border-color: transparent;
}
.settings-panel {
  min-height: 320px;
}
.settings-block {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.settings-block__title {
  font-size: 16px;
  font-weight: 700;
  color: var(--ll-text-1);
}
.settings-block__desc,
.settings-block__hint {
  font-size: 13px;
  color: var(--ll-text-2);
  line-height: 1.7;
}
.settings-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.settings-row :deep(.is-active) {
  border-color: var(--ll-border-strong);
  color: var(--ll-text-1);
  background: var(--ll-card-hover);
}
.settings-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-left: 18px;
  font-size: 13px;
  color: var(--ll-text-2);
  line-height: 1.8;
}
.remote-warn {
  padding: 10px 12px;
  border-left: 3px solid var(--ll-brand);
  border-radius: var(--ll-radius-sm);
  background: var(--ll-panel);
  font-size: 12.5px;
  color: var(--ll-text-1);
  line-height: 1.7;
}
.remote-field {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.remote-field--col {
  flex-direction: column;
  align-items: stretch;
}
.remote-label {
  font-size: 12.5px;
  color: var(--ll-text-2);
  white-space: nowrap;
}
.remote-input {
  flex: 1;
  min-width: 180px;
  height: 34px;
  padding: 0 10px;
  border: 1px solid var(--ll-border);
  border-radius: var(--ll-radius-sm);
  background: var(--ll-panel);
  color: var(--ll-text-1);
  font-size: 13px;
  outline: none;
}
.remote-input:focus {
  border-color: var(--ll-brand);
}
.remote-btn {
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--ll-border);
  border-radius: var(--ll-radius-sm);
  background: var(--ll-panel);
  color: var(--ll-text-2);
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.2s var(--ll-ease);
}
.remote-btn:hover {
  color: var(--ll-text-1);
  border-color: var(--ll-border-strong);
}
.remote-btn--primary {
  color: #fff;
  border-color: transparent;
  background: linear-gradient(135deg, var(--ll-brand-soft), var(--ll-brand));
}
.remote-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.remote-links {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.remote-link-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.remote-link {
  font-size: 12.5px;
  color: var(--ll-brand);
  word-break: break-all;
}
.remote-hint {
  font-size: 12px;
  color: var(--ll-text-2);
  line-height: 1.7;
}
.remote-qr {
  width: 200px;
  padding: 8px;
  border-radius: var(--ll-radius-sm);
  background: #fff;
}
.remote-qr :deep(svg) {
  display: block;
  width: 100%;
  height: auto;
}
.settings-disclaimer {
  padding: 14px 16px;
  border-left: 3px solid var(--ll-warning);
  border-radius: var(--ll-radius-sm);
  background: var(--ll-panel);
  font-size: 13px;
  line-height: 1.8;
  color: var(--ll-text-2);
}
</style>
