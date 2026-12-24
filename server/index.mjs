/**
 * 知识库后端启动入口（既可 CLI 直接运行，也可被 Electron 主进程复用）
 *
 * 运行：node server/index.mjs
 * 环境变量：
 *   XC_PORT                  监听端口（默认 3001）
 *   XC_HOST                  监听地址（默认 127.0.0.1）
 *   XC_SYNC_ON_START         启动时是否先同步一次（默认 1）
 *   XC_SYNC_INTERVAL_MIN     定时同步间隔分钟，0 关闭（默认 30）
 *   XC_DB_PATH               知识库 SQLite 路径（默认 server/data/knowledge.db）
 *   XC_LLM_CONFIG_PATH       大模型 Provider 配置路径（默认 server/data/llm-config.json）
 */
import http from 'node:http'
import { pathToFileURL } from 'node:url'
import { handleRequest } from './api.mjs'
import { syncAll } from './sync.mjs'
import { lanAddresses } from './remote/auth.mjs'
import { startFeishu, stopFeishu } from './remote/feishu.mjs'
import { REGISTRY } from '../shared/registry.mjs'

const DEFAULT_PORT = Number(process.env.XC_PORT || 3001)
// 默认监听全部网卡：手机在同一 WiFi 下可直接访问；跨网访问靠访问令牌与飞书长连接。
const DEFAULT_HOST = process.env.XC_HOST || '0.0.0.0'

/**
 * 启动后端服务（Electron 主进程与 CLI 共用）
 * @param {object} [options]
 * @param {number} [options.port]
 * @param {string} [options.host]
 * @param {boolean} [options.syncOnStart]
 * @param {number} [options.intervalMin]
 * @param {number} [options.syncCount]
 */
export async function startServer(options = {}) {
  const port = options.port || DEFAULT_PORT
  const host = options.host || DEFAULT_HOST
  const syncOnStart = options.syncOnStart ?? process.env.XC_SYNC_ON_START !== '0'
  const intervalMin = options.intervalMin ?? Number(process.env.XC_SYNC_INTERVAL_MIN || 30)
  const syncCount = options.syncCount || 50

  const server = http.createServer((req, res) => handleRequest(req, res))
  let timer = null

  await new Promise((resolve) => server.listen(port, host, resolve))
  console.log(`[xc-kb] 知识库后端已启动: http://${host}:${port}`)
  const lan = lanAddresses()
  if (lan.length) {
    console.log(`[xc-kb] 手机访问入口: ${lan.map((a) => `http://${a.address}:${port}/m`).join('  ')}（需带访问令牌）`)
  }

  // 飞书长连接：未配置或未启用时只记录状态，不阻塞启动
  startFeishu()
    .then((st) => {
      if (st.status === 'connected') console.log('[feishu] 长连接已建立')
      else if (st.status === 'error') console.warn(`[feishu] ${st.message}`)
    })
    .catch((err) => console.warn('[feishu] 启动失败：', err instanceof Error ? err.message : err))
  console.log(`[xc-kb] 已接入彩种: ${REGISTRY.map((t) => t.name).join(' / ')}`)

  if (syncOnStart) {
    console.log('[xc-kb] 启动同步中…')
    try {
      const report = await syncAll({ count: syncCount })
      for (const r of report.reports) {
        console.log(`[xc-kb] ${r.typeName}: ${r.message}`)
      }
    } catch (err) {
      console.error('[xc-kb] 启动同步失败:', err instanceof Error ? err.message : err)
    }
  }

  if (intervalMin > 0) {
    timer = setInterval(async () => {
      console.log(`[xc-kb] 定时同步 ${new Date().toLocaleString('zh-CN')}`)
      try {
        await syncAll({ count: syncCount })
      } catch (err) {
        console.error('[xc-kb] 定时同步失败:', err instanceof Error ? err.message : err)
      }
    }, intervalMin * 60 * 1000)
  }

  const stop = () => {
    if (timer) clearInterval(timer)
    timer = null
    try {
      stopFeishu()
    } catch {
      /* 忽略 */
    }
    server.close()
  }

  return { server, stop, port, host }
}

// CLI 直接运行时启动服务
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  let app = null
  const shutdown = () => {
    app?.stop()
    setTimeout(() => process.exit(0), 500)
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
  startServer().then((instance) => {
    app = instance
  })
}
