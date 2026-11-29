/* eslint-disable no-restricted-globals */
/**
 * LotteryLab 彩研工作台 · Service Worker（手写，零第三方依赖）
 *
 * 策略说明：
 *  - 导航请求：网络优先，离线时回退到缓存的 index.html（保证深链接离线可开）
 *  - /assets/* ：构建产物带内容哈希，不可变，用「缓存优先」
 *  - 其他同源静态资源：Stale-While-Revalidate
 *  - 跨域请求：直接放行，不拦截、不缓存（避免 opaque response 撑爆配额）
 *
 * 升级方式：修改下面的 VERSION 即可让旧缓存整体失效。
 */

const VERSION = 'v1.0.1'
const SHELL_CACHE = 'xc-shell-' + VERSION
const ASSET_CACHE = 'xc-assets-' + VERSION
const RUNTIME_CACHE = 'xc-runtime-' + VERSION

// 用 scope 而不是硬编码 '/'，这样部署到 GitHub Pages 子目录时同样正确
const SCOPE = (self.registration && self.registration.scope) || new URL('./', self.location).href
const u = (p) => new URL(p, SCOPE).href

const INDEX_URL = u('./index.html')
const ROOT_URL = u('./')

// 应用外壳：安装阶段预缓存，保证第一次断网也能打开
const SHELL = [
  ROOT_URL,
  INDEX_URL,
  u('./manifest.webmanifest'),
  u('./favicon.svg'),
  u('./icons/pwa-192x192.png'),
  u('./icons/pwa-512x512.png'),
  u('./icons/maskable-icon-512x512.png'),
  u('./icons/apple-touch-icon-180x180.png')
]

/* ============ 安装 ============ */
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE)
      // 用 Promise.allSettled：单个资源 404 不该让整个安装失败
      await Promise.allSettled(
        SHELL.map((url) => cache.add(new Request(url, { cache: 'reload' })))
      )
      await self.skipWaiting()
    })()
  )
})

/* ============ 激活 ============ */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter((k) => k.startsWith('xc-') && k.indexOf(VERSION) === -1)
          .map((k) => caches.delete(k))
      )
      await trimCache(RUNTIME_CACHE, 80)
      await self.clients.claim()
    })()
  )
})

/* ============ 消息 ============ */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

/* ============ 拦截请求 ============ */
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  let url
  try {
    url = new URL(req.url)
  } catch (e) {
    return
  }
  // 只处理同源请求
  if (url.origin !== self.location.origin) return

  // 1) 导航请求：网络优先 + 离线回退 index.html
  if (req.mode === 'navigate') {
    event.respondWith(navigateHandler(req))
    return
  }

  // 2) 构建产物：内容哈希命名，永久缓存
  if (url.pathname.indexOf('/assets/') !== -1) {
    event.respondWith(cacheFirst(req, ASSET_CACHE))
    return
  }

  // 3) 其余同源资源：Stale-While-Revalidate
  event.respondWith(staleWhileRevalidate(req, RUNTIME_CACHE))
})

/* ============ 策略实现 ============ */

async function navigateHandler(req) {
  const cache = await caches.open(RUNTIME_CACHE)
  try {
    const res = await fetch(req)
    if (res && res.ok) cache.put(INDEX_URL, res.clone())
    return res
  } catch (err) {
    const cached =
      (await cache.match(INDEX_URL)) ||
      (await cache.match(ROOT_URL)) ||
      (await (await caches.open(SHELL_CACHE)).match(INDEX_URL))
    if (cached) return cached
    return new Response(
      '<!doctype html><meta charset="utf-8"><title>离线</title>' +
        '<div style="padding:48px;text-align:center;font-family:system-ui;color:#a99cc7">' +
        '当前处于离线状态，且本地还没有缓存。<br>联网后重新打开一次即可离线使用。</div>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    )
  }
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(req)
  if (hit) return hit
  try {
    const res = await fetch(req)
    if (res && res.ok && res.type === 'basic') cache.put(req, res.clone())
    return res
  } catch (err) {
    return new Response('', { status: 504, statusText: 'Offline' })
  }
}

async function staleWhileRevalidate(req, cacheName) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(req)

  const network = fetch(req)
    .then((res) => {
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone())
      return res
    })
    .catch(() => null)

  if (hit) {
    // 命中缓存就先返回，同时在后台把新版本写进去
    network.catch(() => {})
    return hit
  }

  const res = await network
  return res || new Response('', { status: 504, statusText: 'Offline' })
}

/** 把缓存裁剪到 max 条以内，防止无限膨胀 */
async function trimCache(cacheName, max) {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  if (keys.length <= max) return
  await Promise.all(keys.slice(0, keys.length - max).map((k) => cache.delete(k)))
}
