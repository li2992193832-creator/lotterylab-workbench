/**
 * Electron 主进程（LotteryLab 彩研工作台）
 * - 生产态：进程内启动本地知识库后端，渲染层加载打包后的 dist 静态页
 * - 开发态：连接 Vite 开发服务器（npm run dev）
 * - 知识库 SQLite 与大模型配置写入用户目录（app.getPath('userData')），不写安装目录
 * - 自动更新：仅打包态通过 electron-updater 连接 GitHub Release，开发态静默跳过
 */
const { app, BrowserWindow, shell, ipcMain } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')

const isDev = !app.isPackaged && process.env.XC_LOAD_PROD !== '1'
const userDataDir = app.getPath('userData')
fs.mkdirSync(userDataDir, { recursive: true })

// 数据与配置落到用户目录；允许外部环境变量覆盖
process.env.XC_DB_PATH = process.env.XC_DB_PATH || path.join(userDataDir, 'knowledge.db')
process.env.XC_LLM_CONFIG_PATH = process.env.XC_LLM_CONFIG_PATH || path.join(userDataDir, 'llm-config.json')

let mainWindow = null
let serverInstance = null

async function startBackend() {
  const serverEntry = pathToFileURL(path.join(__dirname, '..', 'server', 'index.mjs')).href
  const serverModule = await import(serverEntry)
  serverInstance = await serverModule.startServer({ syncOnStart: true, intervalMin: 30 })
}

/* ============ 自动更新 ============ */
let autoUpdater = null

function initUpdater() {
  // 未打包（开发 / 本地解包）环境不连接更新源，避免无发布源时报错
  if (!app.isPackaged) return
  try {
    const { autoUpdater: updater } = require('electron-updater')
    autoUpdater = updater
    autoUpdater.autoDownload = true
    autoUpdater.autoInstallOnAppQuit = true

    const push = (status, payload = {}) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('updater:status', { status, ...payload })
      }
    }

    autoUpdater.on('checking-for-update', () => push('checking'))
    autoUpdater.on('update-available', (info) => push('available', { version: info?.version }))
    autoUpdater.on('update-not-available', () => push('not-available'))
    autoUpdater.on('download-progress', (p) =>
      push('downloading', { percent: Math.round(p.percent || 0) })
    )
    autoUpdater.on('update-downloaded', (info) => push('downloaded', { version: info?.version }))
    autoUpdater.on('error', (err) => push('error', { message: err?.message || '更新检查失败' }))
  } catch (err) {
    console.warn('[updater] 初始化失败：', err?.message)
  }
}

async function checkForUpdates() {
  if (!autoUpdater) return { status: 'disabled' }
  try {
    const res = await autoUpdater.checkForUpdates()
    return { status: 'checked', version: res?.updateInfo?.version }
  } catch (err) {
    return { status: 'error', message: err?.message || '更新检查失败' }
  }
}

ipcMain.handle('app:get-version', () => app.getVersion())
ipcMain.handle('app:check-update', () => checkForUpdates())

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'build', 'icon.png')
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#070b12',
    title: 'LotteryLab 彩研工作台',
    autoHideMenuBar: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  // 外部链接交给系统浏览器打开，不在客户端内嵌
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:3000')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(async () => {
  await startBackend()
  initUpdater()
  createWindow()

  // 打包态启动后静默检查一次更新
  if (app.isPackaged && autoUpdater) {
    autoUpdater.checkForUpdates().catch(() => {})
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (serverInstance) serverInstance.stop()
  if (process.platform !== 'darwin') app.quit()
})
