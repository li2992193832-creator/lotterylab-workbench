/**
 * 大模型配置 / 提示词 / 请求体构造单测（Node 原生运行，不发起真实网络请求）
 * 运行：node tests/llm.test.mjs
 */
import assert from 'node:assert'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xc-llm-test-'))
process.env.XC_LLM_CONFIG_PATH = path.join(tmpDir, 'llm-config.json')

const {
  loadConfig,
  upsertProvider,
  removeProvider,
  setDefaultProvider,
  resolveProvider,
  sanitizeProvider
} = await import('../server/llm/config.mjs')
const {
  buildOllamaRequest,
  buildOpenAiRequest,
  openAiChatUrl,
  openAiModelsUrl
} = await import('../server/llm/providers.mjs')
const { orderCandidates } = await import('../server/llm/router.mjs')
const { SYSTEM_PROMPT, buildContextSummary, buildMessages } = await import('../server/llm/prompt.mjs')

let pass = 0
let fail = 0
function ok(cond, name, extra = '') {
  if (cond) {
    pass++
    console.log(`  ✓ ${name}`)
  } else {
    fail++
    console.log(`  ✗ ${name} ${extra}`)
  }
}

console.log('\n1. Provider 配置读写与校验')
{
  const cfg0 = loadConfig()
  ok(cfg0.providers.length === 10, '默认内置本机 + 九个云端模板')
  ok(cfg0.defaultProvider === 'local-ollama', '默认指向本地 Ollama')
  const order = cfg0.providers.map((p) => `${p.key}:${p.priority}`).join(',')
  ok(order === 'local-ollama:0,moyu-gateway:10,minimax-cloud:20,deepseek-cloud:30,zhipu-glm:40,openai-cloud:50,qwen-dashscope:60,moonshot-kimi:70,siliconflow:80,gemini-openai:90', '内置模板按成本优先级编排')
  ok(cfg0.providers.filter((p) => p.key !== 'local-ollama').every((p) => p.enabled === false), '云端模板未填密钥前禁用')

  upsertProvider({
    key: 'custom-cloud',
    name: '自定义兼容',
    type: 'openai',
    baseURL: 'https://api.deepseek.com',
    apiKey: 'sk-test',
    model: 'deepseek-chat',
    temperature: 0.8
  })
  const cfg1 = loadConfig()
  ok(cfg1.providers.length === 11, '新增自定义 Provider 后数量为 11')
  const ds = cfg1.providers.find((p) => p.key === 'custom-cloud')
  ok(ds.model === 'deepseek-chat' && ds.apiKey === 'sk-test', '字段正确落盘')

  setDefaultProvider('custom-cloud')
  ok(loadConfig().defaultProvider === 'custom-cloud', '可切换默认 Provider')

  const resolved = resolveProvider('local-ollama')
  ok(resolved.key === 'local-ollama', '按指定 key 解析 Provider')

  removeProvider('custom-cloud')
  const cfg2 = loadConfig()
  ok(cfg2.providers.length === 10 && cfg2.defaultProvider === 'local-ollama', '删除自定义后回退默认')

  // 删除内置模板后记入 removedBuiltins，重启不回补；重新保存后解除记录
  removeProvider('minimax-cloud')
  const cfg3 = loadConfig()
  ok(!cfg3.providers.some((p) => p.key === 'minimax-cloud'), '内置模板可删除')
  ok(loadConfig().removedBuiltins.includes('minimax-cloud'), '删除记录落盘不再回补')
  upsertProvider({ key: 'minimax-cloud', name: 'MiniMax 云端', type: 'openai', baseURL: 'https://api.minimax.cn/v1', apiKey: 'k', model: 'MiniMax-M3' })
  ok(!loadConfig().removedBuiltins.includes('minimax-cloud'), '重新保存内置模板后解除删除记录')

  let threw = false
  try { sanitizeProvider({ key: 'bad', baseURL: 'ftp://x', model: '' }) } catch { threw = true }
  ok(threw, '非法 baseURL / 空模型名抛错')

  threw = false
  try { sanitizeProvider({ key: 'a b', baseURL: 'https://x.com', model: 'm' }) } catch { threw = true }
  ok(threw, '非法 key 字符抛错')
}

console.log('\n2. 提示词与上下文组装')
{
  ok(/不预测/.test(SYSTEM_PROMPT) && /不推荐投注/.test(SYSTEM_PROMPT), '系统提示词含合规约束')
  ok(/相互独立/.test(SYSTEM_PROMPT), '系统提示词说明随机性口径')

  const stats = {
    typeName: '双色球',
    sampleSize: 50,
    groups: [
      {
        name: '红球',
        numbers: [
          { val: '09', appearances: 8, missing: 2 },
          { val: '11', appearances: 6, missing: 5 }
        ],
        parity: { odd: 14, even: 16 },
        size: { big: 15, small: 15 },
        sum: { avg: 103.58 },
        span: { avg: 24.64 },
        consecutive: { avgPerDraw: 0.96 }
      }
    ]
  }
  const summary = buildContextSummary(stats, { name: '双色球', desc: '红球 33 选 6' })
  ok(summary.includes('样本期数：50'), '上下文含样本期数')
  ok(summary.includes('红球'), '上下文含分组名')
  ok(summary.includes('103.58'), '上下文含和值均值')

  const messages = buildMessages(
    [{ role: 'user', content: '最近冷热如何' }, { role: 'assistant', content: '说明如下' }],
    summary
  )
  ok(messages[0].role === 'system' && messages[0].content === SYSTEM_PROMPT, '首条为系统约束')
  ok(messages[1].role === 'system' && messages[1].content.includes('统计上下文'), '第二条为统计上下文')
  ok(messages[2].role === 'user' && messages[3].role === 'assistant', '历史对话顺序保留')

  const noCtx = buildMessages([{ role: 'user', content: '你好' }], '')
  ok(noCtx.length === 2, '无上下文时不插入空系统消息')
}

console.log('\n3. 请求体构造（不联网）')
{
  const ollama = { key: 'o', type: 'ollama', model: 'qwen3:8b', temperature: 0.6 }
  const oReq = buildOllamaRequest(ollama, [{ role: 'user', content: 'hi' }])
  ok(oReq.model === 'qwen3:8b' && oReq.stream === false, 'Ollama 请求体模型与非流式')
  ok(oReq.options.temperature === 0.6, 'Ollama 温度入 options')

  const openai = { key: 'c', type: 'openai', model: 'deepseek-chat', temperature: 0.4 }
  const cReq = buildOpenAiRequest(openai, [{ role: 'user', content: 'hi' }])
  ok(cReq.model === 'deepseek-chat' && cReq.temperature === 0.4, 'OpenAI 请求体字段正确')

  // 端点拼接：裸域名补 /v1；已带 /v1 不重复追加；完整端点短路；尾斜杠容错
  ok(openAiChatUrl('https://api.deepseek.com') === 'https://api.deepseek.com/v1/chat/completions', '裸域名补 /v1 对话端点')
  ok(openAiModelsUrl('https://api.deepseek.com') === 'https://api.deepseek.com/v1/models', '裸域名补 /v1 模型端点')
  ok(openAiChatUrl('https://api.minimax.cn/v1') === 'https://api.minimax.cn/v1/chat/completions', '已带 /v1 不重复追加')
  ok(openAiModelsUrl('https://api.minimax.cn/v1') === 'https://api.minimax.cn/v1/models', '已带 /v1 模型端点不双前缀')
  ok(openAiChatUrl('https://api.minimax.cn/v1/') === 'https://api.minimax.cn/v1/chat/completions', '尾斜杠容错不双 /v1')
  ok(openAiChatUrl('https://x.com/v1/chat/completions') === 'https://x.com/v1/chat/completions', '完整对话端点短路返回')
  ok(openAiModelsUrl('https://x.com/models') === 'https://x.com/models', '完整模型端点短路返回')
}

console.log('\n4. 多级降级候选顺序')
{
  const providers = [
    { key: 'cloud-a', name: '云端 A', type: 'openai', enabled: true },
    { key: 'local', name: '本机 Ollama', type: 'ollama', enabled: true },
    { key: 'cloud-b', name: '云端 B', type: 'openai', enabled: false }
  ]
  const byPreferred = orderCandidates(providers, 'cloud-a')
  ok(byPreferred.map((p) => p.key).join(',') === 'cloud-a,local', '指定 Provider 优先，其余本机在前')
  const byDefault = orderCandidates(providers, null)
  ok(byDefault[0].key === 'local', '无指定时本机 Ollama 排第一')
  ok(!byDefault.some((p) => p.key === 'cloud-b'), '禁用项不进入候选')
  ok(orderCandidates([], 'x').length === 0, '空配置返回空候选')

  const ranked = [
    { key: 'deepseek', type: 'openai', priority: 30, enabled: true },
    { key: 'minimax', type: 'openai', priority: 20, enabled: true },
    { key: 'moyu', type: 'openai', priority: 10, enabled: true },
    { key: 'local', type: 'ollama', priority: 0, enabled: true }
  ]
  ok(
    orderCandidates(ranked, null).map((p) => p.key).join(',') === 'local,moyu,minimax,deepseek',
    '按显式优先级升序编排成本顺序'
  )
  const override = [
    { key: 'cloud-first', type: 'openai', priority: 0, enabled: true },
    { key: 'local-later', type: 'ollama', priority: 5, enabled: true }
  ]
  ok(orderCandidates(override, null)[0].key === 'cloud-first', '显式优先级可覆盖类型默认顺序')
}

fs.rmSync(tmpDir, { recursive: true, force: true })

console.log(`\n──────────────────────────────────────────────`)
console.log(`结果：${pass} 通过 / ${fail} 失败`)
process.exit(fail ? 1 : 0)
