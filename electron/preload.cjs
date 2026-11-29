/**
 * 预加载脚本：通过 contextBridge 向渲染层暴露有限的只读信息与更新通道
 * 渲染层不直接访问 Node 能力（contextIsolation 开启）
 */
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('llApp', {
  isElectron: true,
  versions: {
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome
  },
  /** 读取应用版本号（来自 package.json） */
  getVersion: () => ipcRenderer.invoke('app:get-version'),
  /** 手动触发更新检查，返回 { status, version?, message? } */
  checkUpdate: () => ipcRenderer.invoke('app:check-update'),
  /** 订阅更新状态，返回取消订阅函数 */
  onUpdaterStatus: (cb) => {
    const handler = (_event, payload) => cb(payload)
    ipcRenderer.on('updater:status', handler)
    return () => ipcRenderer.removeListener('updater:status', handler)
  }
})
