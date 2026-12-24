<template>
  <n-drawer v-model:show="show" :width="drawerWidth" placement="right" :mask-closable="false">
    <n-drawer-content closable title="🤖 AI 解读助手" class="llm-drawer">
      <template #header-extra>
        <n-button size="small" quaternary @click="onReset">清空对话</n-button>
      </template>

      <n-alert type="info" :bordered="false" style="margin-bottom: 12px">
        仅基于本机历史开奖统计做客观解读；<b>不预测开奖、不推荐投注号码</b>，历史频率不代表未来概率。
      </n-alert>
      <n-alert v-if="llm.offline" type="error" :bordered="false" style="margin-bottom: 12px">
        本地后端不可达：请确认工作台后端已启动，知识库与模型配置无法读取。
      </n-alert>

      <!-- Provider 状态行 -->
      <div class="provider-bar">
        <n-select
          v-if="llm.providers.length"
          :value="llm.defaultKey"
          :options="providerOptions"
          size="small"
          style="flex: 1"
          @update:value="onSelectProvider"
        />
        <n-button size="small" quaternary @click="cfgOpen = !cfgOpen">⚙️ 模型配置</n-button>
      </div>

      <!-- 配置区 -->
      <div v-if="cfgOpen" class="cfg xc-card">
        <div class="cfg-row">
          <span class="xc-muted">快速添加</span>
          <n-select
            :value="presetPick"
            :options="presetOptions"
            size="small"
            placeholder="选平台，自动填好地址与模型"
            style="flex: 1"
            @update:value="onPickPreset"
          />
        </div>
        <div class="cfg-row">
          <span class="xc-muted">配置项</span>
          <n-select
            :value="draft.key || '__new__'"
            :options="editOptions"
            size="small"
            style="flex: 1"
            @update:value="onPickEdit"
          />
        </div>
        <n-input v-model:value="draft.name" placeholder="名称（如 DeepSeek 兼容）" size="small" style="margin-top: 8px" />
        <div class="cfg-row" style="margin-top: 8px">
          <n-select v-model:value="draft.type" :options="typeOptions" size="small" style="width: 130px" />
          <n-select
            v-model:value="draft.model"
            filterable
            tag
            :options="modelOptions"
            placeholder="模型名（可搜索或手填）"
            size="small"
            style="flex: 1"
          />
          <n-button size="small" quaternary :loading="listingModels" @click="onListModels">拉取</n-button>
        </div>
        <n-input v-model:value="draft.baseURL" placeholder="接口地址（如 https://api.deepseek.com 或 http://127.0.0.1:11434）" size="small" style="margin-top: 8px" />
        <n-input
          v-model:value="draft.apiKey"
          type="password"
          show-password-on="click"
          :placeholder="draft.hasApiKey ? '已保存，留空表示不改' : 'API Key（本地 Ollama 可留空）'"
          size="small"
          style="margin-top: 8px"
        />
        <div v-if="draft.hasApiKey && !draft.apiKey" class="mode-desc xc-muted" style="margin-top: 6px">
          服务端已保存 Key（不回显）；留空保存不会覆盖，填入新值则替换。
        </div>
        <div class="cfg-row" style="margin-top: 8px">
          <span class="xc-muted">温度</span>
          <n-input-number v-model:value="draft.temperature" :min="0" :max="2" :step="0.1" size="small" style="width: 120px" />
          <span class="xc-muted">优先级</span>
          <n-input-number v-model:value="draft.priority" :min="0" :max="999" :step="1" size="small" style="width: 120px" />
        </div>
        <div class="mode-desc xc-muted" style="margin-top: 6px">
          优先级数字越小越先尝试：本机 Ollama 默认 0；云端建议 魔芋 10 / MiniMax 20 / DeepSeek 30
        </div>

        <div class="cfg-actions">
          <n-button size="small" type="primary" :loading="llm.loading" @click="onSave">保存</n-button>
          <n-button size="small" :disabled="!draft.key" @click="onSetDefault">设为默认</n-button>
          <n-button size="small" :loading="llm.testing" @click="onTest">测试连通</n-button>
          <n-button size="small" quaternary :disabled="!draft.key" @click="onRemove">删除</n-button>
        </div>
        <div v-if="testMsg" class="test-msg" :class="testOk ? 'is-on' : 'is-off'">{{ testMsg }}</div>
      </div>

      <!-- 消息区 -->
      <div ref="msgBox" class="msg-box">
        <div v-if="!llm.messages.length" class="empty xc-muted">
          问一问当前彩种的冷热、遗漏、奇偶/大小分布等统计结论。
        </div>
        <div v-for="(m, i) in llm.messages" :key="i" class="msg" :class="m.role">
          <div class="bubble" :class="{ 'is-error': m.isError }">
            <div v-if="m.kind === 'report'" class="report-tag">📄 解读报告</div>
            <div class="bubble-text">
              <template v-if="m.content">{{ m.content }}</template>
              <template v-else-if="m.streaming">思考中…</template>
              <span v-if="m.streaming" class="cursor">▍</span>
            </div>
            <div v-if="m.model || m.provider" class="bubble-meta xc-muted">{{ [m.provider, m.model].filter(Boolean).join(' · ') }}</div>
            <div v-if="m.role === 'assistant' && !m.isError" class="bubble-actions">
              <n-button size="tiny" quaternary @click="onCopy(m.content)">复制</n-button>
              <n-button v-if="m.kind === 'report'" size="tiny" quaternary @click="onExportReport(m.content)">导出 TXT</n-button>
            </div>
          </div>
        </div>
      </div>

      <!-- 输入区 -->
      <div class="composer">
        <n-input
          v-model:value="input"
          type="textarea"
          :autosize="{ minRows: 2, maxRows: 5 }"
          placeholder="输入关于当前统计的问题…"
          @keydown.enter.exact.prevent="onSend"
        />
        <n-button type="primary" :loading="llm.loading" @click="onSend">发送</n-button>
      </div>
      <div class="composer-extra">
        <n-button
          size="small"
          :type="recording ? 'error' : 'default'"
          :loading="recognizing"
          :disabled="!voiceSupported || llm.loading"
          @click="toggleRecord"
        >{{ recording ? '⏹ 停止并转写' : '🎤 语音输入' }}</n-button>
        <span v-if="!voiceSupported" class="xc-muted">当前系统不支持本地语音识别（仅 Windows）</span>
        <n-button size="small" quaternary @click="toggleSpeak">
          {{ speakOn ? '🔊 自动朗读：开' : '🔈 自动朗读：关' }}
        </n-button>
        <n-button
          size="small"
          quaternary
          :disabled="!typeKey || llm.loading"
          @click="onReport"
        >📄 生成解读报告</n-button>
        <span v-if="!typeKey" class="xc-muted">（需在某一彩种分析页生成）</span>
      </div>
      <div v-if="llm.error" class="cfg-err xc-muted">{{ llm.error }}</div>
    </n-drawer-content>
  </n-drawer>
</template>

<script setup>
import { ref, computed, nextTick, watch, onMounted } from 'vue'
import {
  NDrawer,
  NDrawerContent,
  NSelect,
  NInput,
  NButton,
  NInputNumber,
  NAlert,
  useMessage
} from 'naive-ui'
import { useLlmStore } from '@/stores/llm'
import { llmApi, voiceApi } from '@/api/client'
import { exportTxt } from '@/utils/exporter'

const props = defineProps({
  open: { type: Boolean, default: false },
  typeKey: { type: String, default: '' },
  window: { type: Number, default: 0 }
})
const emit = defineEmits(['update:open'])

const llm = useLlmStore()
const message = useMessage()

const show = computed({
  get: () => props.open,
  set: (v) => emit('update:open', v)
})

const drawerWidth = 440
const input = ref('')
const cfgOpen = ref(false)
const testMsg = ref('')
const testOk = ref(false)
const listingModels = ref(false)
const modelOptions = ref([])

const typeOptions = [
  { label: 'OpenAI 兼容', value: 'openai' },
  { label: 'Ollama 本机', value: 'ollama' }
]

const emptyDraft = () => ({
  key: '',
  name: '',
  type: 'openai',
  baseURL: '',
  apiKey: '',
  model: '',
  temperature: 0.6,
  priority: 10,
  enabled: true
})
const draft = ref(emptyDraft())

/* ---------- 平台预设：一键填好地址与模型，只需贴 Key ---------- */
const presets = ref([])
const presetPick = ref(null)
const presetOptions = computed(() =>
  presets.value.map((p) => ({
    label: `${p.name}（${p.model || '自定义'}）`,
    value: p.key
  }))
)

onMounted(async () => {
  try {
    const res = await llmApi.presets()
    presets.value = res.presets || []
  } catch {
    presets.value = []
  }
  try {
    const info = await voiceApi.info()
    voiceSupported.value = !!info?.supported
  } catch {
    voiceSupported.value = false
  }
})

function onPickPreset(key) {
  presetPick.value = null
  const p = presets.value.find((x) => x.key === key)
  if (!p) return
  const existing = llm.providers.find((x) => x.key === p.key)
  draft.value = {
    key: p.key,
    name: p.name,
    type: p.type,
    baseURL: p.baseURL,
    apiKey: '',
    hasApiKey: !!existing?.hasApiKey,
    model: p.model,
    temperature: p.temperature ?? 0.6,
    priority: p.priority ?? 10,
    // 云端模板没有 Key 保持 disabled；本机 Ollama 无鉴权可自动启用
    enabled: existing ? existing.enabled : p.type === 'ollama'
  }
  modelOptions.value = p.model ? [{ label: p.model, value: p.model }] : []
  cfgOpen.value = true
  testOk.value = false
  testMsg.value =
    p.type === 'ollama'
      ? '本机模式：确认已运行 ollama serve，Key 可留空'
      : '已填好平台地址与模型，粘贴 API Key 后点「保存」'
}

/* ---------- 语音输入（离线识别） ---------- */
const voiceSupported = ref(false)
const recording = ref(false)
const recognizing = ref(false)
const speakOn = ref(localStorage.getItem('ll_tts') === '1')
let mediaRecorder = null
let mediaChunks = []
let recordTimer = null

async function toggleRecord() {
  if (!voiceSupported.value) return
  if (recording.value) {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop()
    return
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    message.error('当前环境不支持录音')
    return
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true }
    })
    mediaChunks = []
    mediaRecorder = new MediaRecorder(stream)
    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size) mediaChunks.push(e.data)
    }
    mediaRecorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop())
      recording.value = false
      clearTimeout(recordTimer)
      const blob = new Blob(mediaChunks, { type: mediaChunks[0]?.type || 'audio/webm' })
      mediaChunks = []
      await handleAudio(blob)
    }
    mediaRecorder.start()
    recording.value = true
    recordTimer = setTimeout(() => {
      if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop()
    }, 30000)
  } catch (err) {
    recording.value = false
    message.error(`无法访问麦克风：${err.message}`)
  }
}

async function handleAudio(blob) {
  if (!blob.size) return
  recognizing.value = true
  try {
    const wav = await blobToWav16k(blob)
    const b64 = arrayBufferToBase64(wav)
    const res = await voiceApi.asr(b64)
    const text = String(res?.text || '').trim()
    if (!text) {
      message.warning('没听清，再说一次试试')
      return
    }
    input.value = input.value ? `${input.value} ${text}` : text
    message.success('已转成文字，可直接修改后发送')
  } catch (err) {
    message.error(`语音识别失败：${err.message}`)
  } finally {
    recognizing.value = false
  }
}

async function blobToWav16k(blob) {
  const buf = await blob.arrayBuffer()
  const AC = window.AudioContext || window.webkitAudioContext
  const ctx = new AC()
  const decoded = await ctx.decodeAudioData(buf)
  await ctx.close()
  const rate = 16000
  const frames = Math.max(1, Math.ceil(decoded.duration * rate))
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext
  const off = new OAC(1, frames, rate)
  const src = off.createBufferSource()
  src.buffer = decoded
  src.connect(off.destination)
  src.start()
  const rendered = await off.startRendering()
  return encodeWav(rendered.getChannelData(0), rate)
}

function encodeWav(samples, sampleRate) {
  const len = samples.length
  const buffer = new ArrayBuffer(44 + len * 2)
  const view = new DataView(buffer)
  const writeStr = (off, s) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(off + i, s.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + len * 2, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, len * 2, true)
  let o = 44
  for (let i = 0; i < len; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true)
    o += 2
  }
  return buffer
}

function arrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf)
  let bin = ''
  const step = 0x8000
  for (let i = 0; i < bytes.length; i += step) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + step))
  }
  return btoa(bin)
}

/* ---------- 朗读 ---------- */
function toggleSpeak() {
  speakOn.value = !speakOn.value
  localStorage.setItem('ll_tts', speakOn.value ? '1' : '0')
  if (!speakOn.value && window.speechSynthesis) window.speechSynthesis.cancel()
  message.info(speakOn.value ? '已开启：回答完成后自动朗读' : '已关闭自动朗读')
}

function speak(text) {
  if (!speakOn.value || !text) return
  if (!window.speechSynthesis) return
  try {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(String(text).slice(0, 800))
    u.lang = 'zh-CN'
    u.rate = 1.05
    window.speechSynthesis.speak(u)
  } catch {
    /* 朗读失败不影响主流程 */
  }
}

const providerOptions = computed(() =>
  llm.providers.map((p) => ({ label: `${p.name}（${p.model}）`, value: p.key }))
)
const editOptions = computed(() => [
  { label: '＋ 新增空白配置', value: '__new__' },
  ...llm.providers.map((p) => ({ label: p.name, value: p.key }))
])

watch(
  () => props.open,
  async (v) => {
    if (v && !llm.loaded) await llm.loadProviders()
  }
)

function onSelectProvider(key) {
  llm.setDefault(key).catch(() => {})
}

function onPickEdit(value) {
  if (value === '__new__') {
    draft.value = emptyDraft()
    modelOptions.value = []
    return
  }
  const p = llm.providers.find((x) => x.key === value)
  if (p) {
    // 服务端不回显明文 Key，编辑时留空表示不修改
    draft.value = { ...p, apiKey: '' }
    modelOptions.value = p.model ? [{ label: p.model, value: p.model }] : []
  }
}

function fillFromProvider(p) {
  draft.value = { ...p }
}

async function onListModels() {
  if (!draft.value.key) {
    message.warning('请先保存当前配置，再拉取模型列表')
    return
  }
  listingModels.value = true
  try {
    const res = await llmApi.models(draft.value.key)
    const models = res.models || []
    modelOptions.value = models.map((m) => ({ label: m, value: m }))
    if (models.length && !draft.value.model) draft.value.model = models[0]
    if (!models.length) message.info('远端未返回模型列表，可直接手填模型名')
  } catch (err) {
    message.error(err.message)
  } finally {
    listingModels.value = false
  }
}

function onSave() {
  const payload = { ...draft.value }
  // 云端填入新 Key 即视为启用；留空且未保存过 Key 时服务端也会强制 disabled
  if (payload.type !== 'ollama' && payload.apiKey) payload.enabled = true
  delete payload.hasApiKey
  llm
    .upsertProvider(payload)
    .then(() => {
      const saved = llm.providers.find((x) => x.key === payload.key)
      if (saved) draft.value = { ...saved, apiKey: '' }
      testMsg.value = '已保存'
      testOk.value = true
      message.success('模型配置已保存')
    })
    .catch((err) => message.error(err.message))
}

function onSetDefault() {
  llm
    .setDefault(draft.value.key)
    .then(() => message.success('已设为默认模型'))
    .catch((err) => message.error(err.message))
}

async function onTest() {
  testMsg.value = ''
  try {
    const payload = draft.value.key
      ? { provider: draft.value.key }
      : { providerConfig: draft.value }
    const res = await llm.testProvider(payload)
    testOk.value = true
    const models = res.models || []
    modelOptions.value = models.map((m) => ({ label: m, value: m }))
    testMsg.value = `连通成功${models.length ? `，可用模型：${models.slice(0, 5).join('、')}${models.length > 5 ? ' 等' : ''}` : ''}`
  } catch (err) {
    testOk.value = false
    testMsg.value = `连通失败：${err.message}`
  }
}

function onRemove() {
  if (!draft.value.key) return
  llm
    .removeProvider(draft.value.key)
    .then(() => {
      draft.value = emptyDraft()
      modelOptions.value = []
      testMsg.value = '已删除'
      testOk.value = true
    })
    .catch((err) => message.error(err.message))
}

async function onSend() {
  const text = input.value.trim()
  if (!text || llm.loading) return
  input.value = ''
  await llm.send(text, { typeKey: props.typeKey, window: props.window })
  await nextTick(scrollBottom)
  const last = llm.messages[llm.messages.length - 1]
  if (last && last.role === 'assistant' && !last.isError) speak(last.content)
}

async function onReport() {
  if (!props.typeKey || llm.loading) return
  await llm.generateReport({ typeKey: props.typeKey, window: props.window })
  await nextTick(scrollBottom)
  const last = llm.messages[llm.messages.length - 1]
  if (last && last.role === 'assistant' && !last.isError) speak(last.content)
}

async function onCopy(content) {
  try {
    await navigator.clipboard.writeText(content)
    message.success('已复制到剪贴板')
  } catch {
    message.error('复制失败，请手动选择复制')
  }
}

function onExportReport(content) {
  const stamp = new Date().toISOString().slice(0, 10)
  const title = `LotteryLab · ${props.typeKey || '通用'} 历史统计解读报告（${stamp}）`
  exportTxt([title, '', content, '', '说明：本报告仅基于本机历史开奖统计，不预测开奖结果，不构成购彩建议。'], title)
}

function onReset() {
  llm.reset()
}

const msgBox = ref(null)
function scrollBottom() {
  if (msgBox.value) msgBox.value.scrollTop = msgBox.value.scrollHeight
}
watch(() => llm.messages.length, async () => {
  await nextTick(scrollBottom)
})
// 流式增量：监听各消息文本长度，追加内容时自动滚动到底部
watch(
  () => llm.messages.map((m) => m.content.length).join(','),
  async () => {
    await nextTick(scrollBottom)
  }
)

// 预留：外部回填表单
defineExpose({ fillFromProvider })
</script>

<style scoped>
.llm-drawer :deep(.n-drawer-body) { display: flex; flex-direction: column; }
.provider-bar { display: flex; gap: 8px; align-items: center; margin-bottom: 12px; }
.cfg { padding: 12px; margin-bottom: 12px; display: flex; flex-direction: column; }
.cfg-row { display: flex; gap: 8px; align-items: center; }
.cfg-row > :first-child { white-space: nowrap; }
.cfg-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
.test-msg { margin-top: 8px; font-size: 12px; }
.test-msg.is-on { color: var(--xc-cyan); }
.test-msg.is-off { color: var(--xc-red); }
.cfg-err { margin-top: 8px; font-size: 12px; color: var(--xc-red); }
.msg-box { flex: 1; min-height: 260px; max-height: 46vh; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding: 4px 0; }
.empty { text-align: center; padding: 30px 10px; font-size: 13px; }
.msg { display: flex; }
.msg.user { justify-content: flex-end; }
.bubble { max-width: 82%; padding: 10px 12px; border-radius: 12px; font-size: 13px; line-height: 1.7; white-space: pre-wrap; word-break: break-word; }
.msg.assistant .bubble { background: var(--xc-bg-soft); border: 1px solid var(--xc-border); }
.msg.user .bubble { background: var(--xc-gold); color: #fff; }
.bubble.is-error { color: var(--xc-red); }
.bubble-actions { display: flex; gap: 6px; margin-top: 8px; }
.bubble-meta { margin-top: 6px; font-size: 11px; }
.report-tag { font-size: 12px; color: var(--xc-gold); margin-bottom: 4px; }
.cursor { display: inline-block; margin-left: 2px; color: var(--xc-gold); animation: xc-blink 1s steps(2) infinite; }
@keyframes xc-blink { 50% { opacity: 0; } }
.composer { display: flex; gap: 8px; align-items: flex-end; margin-top: 12px; }
.composer .n-button { height: 34px; }
.composer-extra { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
</style>
