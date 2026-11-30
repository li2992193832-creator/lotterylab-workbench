/**
 * 界面截图脚本（CDP，无第三方依赖）
 *
 * 用途：起本机 Chrome 无头实例，逐页导航前端开发服务，
 * 写入本地存储关闭首次免责弹窗与 PWA 安装引导卡，等待数据/图表渲染后截图。
 *
 * 运行前置：
 *   1) 后端：npm run server            （127.0.0.1:3001）
 *   2) 前端：npm run dev               （localhost:3000）
 *   3) node tools/shoot-screenshots.mjs
 *
 * 环境变量：
 *   SHOOT_BASE    前端地址，默认 http://localhost:3000
 *   SHOOT_OUT     截图输出目录，默认 design-shots/screenshots
 *   SHOOT_DELAY   每页渲染等待毫秒，默认 2500
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

const BASE = process.env.SHOOT_BASE || 'http://localhost:3000'
const OUT = process.env.SHOOT_OUT || path.join(process.cwd(), 'design-shots', 'screenshots')
const DELAY = Number(process.env.SHOOT_DELAY || 2500)
const PORT = 9333

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
]

const PAGES = [
  { route: '/dashboard', file: '01-dashboard.png', label: '数据看板' },
  { route: '/records', file: '02-records.png', label: '开奖记录' },
  { route: '/trend', file: '03-trend.png', label: '走势图表' },
  { route: '/heatmap', file: '04-heatmap.png', label: '热力统计' },
  { route: '/schemes', file: '05-schemes.png', label: '方案研究', action: 'generate' },
  { route: '/data', file: '06-data.png', label: '数据管理' },
  { route: '/settings', file: '07-settings.png', label: '系统设置' },
  { route: '/agreement', file: '08-agreement.png', label: '用户协议' },
  { route: '/privacy', file: '09-privacy.png', label: '隐私政策' }
]

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function findChrome() {
  for (const c of CHROME_CANDIDATES) if (fs.existsSync(c)) return c
  throw new Error('未找到 Chrome / Edge 可执行文件')
}

function cdpClient(wsUrl) {
  const ws = new WebSocket(wsUrl)
  let msgId = 0
  const pending = new Map()
  const listeners = []
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data)
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id)
      pending.delete(msg.id)
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result)
    } else if (msg.method) {
      listeners.forEach((fn) => fn(msg))
    }
  }
  return {
    open: () => new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej }),
    send(method, params = {}) {
      const id = ++msgId
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject })
        ws.send(JSON.stringify({ id, method, params }))
      })
    },
    on: (fn) => listeners.push(fn),
    close: () => ws.close()
  }
}

async function getPageTarget() {
  const res = await fetch(`http://127.0.0.1:${PORT}/json`)
  const list = await res.json()
  const page = list.find((t) => t.type === 'page' && t.url.startsWith('about:blank')) || list.find((t) => t.type === 'page')
  if (!page) throw new Error('CDP 未找到页面 target')
  return page
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true })
  const chrome = findChrome()
  const userData = path.join(os.tmpdir(), 'lotterylab-cdp-profile')
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${userData}`,
    '--window-size=1440,1024',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank'
  ]
  console.log('启动浏览器:', chrome)
  const child = spawn(chrome, args, { stdio: 'ignore' })

  let client
  try {
    // 等待调试端口就绪
    for (let i = 0; i < 30; i++) {
      try { await fetch(`http://127.0.0.1:${PORT}/json/version`); break }
      catch { await sleep(500) }
    }
    const target = await getPageTarget()
    client = cdpClient(target.webSocketDebuggerUrl)
    await client.open()
    await client.send('Page.enable')
    await client.send('Runtime.enable')
    await client.send('Page.setDeviceMetricsOverride', {
      width: 1440,
      height: 1024,
      deviceScaleFactor: 1,
      mobile: false
    })

    for (const p of PAGES) {
      const url = BASE + p.route
      process.stdout.write(`截图 ${p.label} (${p.route}) ... `)
      await client.send('Page.navigate', { url })
      await sleep(1200)
      // 写入本地存储：关闭免责弹窗 + 关闭 PWA 引导卡
      await client.send('Runtime.evaluate', {
        expression: `localStorage.setItem('ll_notice','true');localStorage.setItem('xc_pwa_tip_dismissed','1');'ok'`
      })
      await client.send('Page.reload')
      await sleep(DELAY)
      if (p.action === 'generate') {
        await client.send('Runtime.evaluate', {
          expression: `(() => { const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().includes('生成模拟方案')); if(b){b.click();return 'clicked'} return 'not-found' })()`,
          returnByValue: true
        })
        await sleep(1500)
      }
      const shot = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
      const file = path.join(OUT, p.file)
      fs.writeFileSync(file, Buffer.from(shot.data, 'base64'))
      const kb = Math.round(fs.statSync(file).size / 1024)
      console.log(`${p.file} ${kb} KB`)
    }
    console.log('全部完成 ->', OUT)
  } finally {
    try { client && client.close() } catch {}
    child.kill()
  }
}

main().catch((err) => { console.error(err); process.exitCode = 1 })
