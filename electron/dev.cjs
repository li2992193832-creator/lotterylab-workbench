/**
 * 开发态启动器：先拉起 Vite 开发服务器，就绪后再启动 Electron 窗口
 * 用法：npm run electron:dev
 */
const { spawn } = require('node:child_process')
const path = require('node:path')

const root = path.join(__dirname, '..')
const electronBin = require('electron')

const vite = spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'dev'], {
  cwd: root,
  stdio: 'inherit',
  shell: true
})

async function waitForVite(timeoutMs = 60_000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const resp = await fetch('http://127.0.0.1:3000', { signal: AbortSignal.timeout(1500) })
      if (resp.status > 0) return true
    } catch {
      // 服务器尚未就绪，继续轮询
    }
    await new Promise((r) => setTimeout(r, 800))
  }
  return false
}

async function main() {
  const ready = await waitForVite()
  if (!ready) {
    console.error('[electron-dev] Vite 开发服务器启动超时')
    vite.kill()
    process.exit(1)
  }

  const electron = spawn(electronBin, ['.'], { cwd: root, stdio: 'inherit' })
  electron.on('exit', () => {
    vite.kill()
    process.exit(0)
  })
}

function shutdown() {
  vite.kill()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

main().catch((err) => {
  console.error('[electron-dev] 启动失败:', err)
  shutdown()
})
