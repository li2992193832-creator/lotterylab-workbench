import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// 统一读取 .env* 中的 VITE_PUBLIC_PATH（GitHub Pages 子目录部署用）
function readPublicPath() {
  for (const f of ['.env.production.local', '.env.production', '.env.local', '.env']) {
    const p = path.resolve(__dirname, f)
    if (fs.existsSync(p)) {
      const m = fs.readFileSync(p, 'utf8').match(/^\s*VITE_PUBLIC_PATH\s*=\s*(.+)\s*$/m)
      if (m) return m[1].trim().replace(/^["']|["']$/g, '')
    }
  }
  return '/'
}

// 构建收尾：清除 dist 内残留的历史备份副本（*.bak / *.bak2 / *.bak3），不进产物
function stripBackupAssets() {
  return {
    name: 'strip-backup-assets',
    closeBundle() {
      const dir = path.resolve(__dirname, 'dist')
      if (!fs.existsSync(dir)) return
      const walk = (d) => {
        for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
          const p = path.join(d, entry.name)
          if (entry.isDirectory()) walk(p)
          else if (/\.bak2?$|\.bak3$/.test(entry.name)) fs.rmSync(p, { force: true })
        }
      }
      walk(dir)
    }
  }
}

export default defineConfig(() => {
  const base = process.env.VITE_PUBLIC_PATH || readPublicPath() || '/'
  return {
    base,
    // PWA 不依赖构建插件：manifest 与 Service Worker 都是 public/ 下的静态文件
    // （public/manifest.webmanifest、public/sw.js），由 src/main.js 在生产环境注册。
    // 省掉 vite-plugin-pwa 这条依赖链，也免去 hashed 文件名的预缓存维护成本。
    plugins: [vue(), stripBackupAssets()],
    resolve: {
      alias: { '@': path.resolve(__dirname, 'src') }
    },
    css: {
      preprocessorOptions: {
        less: { javascriptEnabled: true }
      }
    },
    server: {
      port: 3000,
      host: true,
      open: false,
      proxy: {
        '/api': {
          target: process.env.XC_API_TARGET || 'http://127.0.0.1:3001',
          changeOrigin: true
        }
      }
    },
    preview: { port: 4173, host: true },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      chunkSizeWarningLimit: 1200,
      // 关闭 sourcemap，减小产物体积
      sourcemap: false,
      rollupOptions: {
        output: {
          // 注意：不要把 jspdf / html2canvas 写进 manualChunks。
          // 显式声明会让它从 async chunk 变成 initial chunk，被首页 modulepreload，白白多下 560KB。
          // 这两个库在 exporter.js 里用 import() 动态加载，交给 Rollup 自动切分即可。
          manualChunks: {
            vendor: ['vue', 'vue-router', 'pinia'],
            ui: ['naive-ui']
          }
        }
      }
    }
  }
})
