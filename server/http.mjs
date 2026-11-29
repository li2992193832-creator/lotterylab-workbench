/** 带超时与浏览器 UA 的 GET JSON 工具（基于全局 fetch，零依赖） */

const DEFAULT_TIMEOUT = 12000

export async function httpGetJson(url, headers = {}, timeout = DEFAULT_TIMEOUT) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  try {
    const resp = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        Accept: 'application/json, text/plain, */*',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
        ...headers
      }
    })
    if (!resp.ok) throw new Error(`HTTP ${resp.status} ${resp.statusText}`)
    const text = await resp.text()
    return JSON.parse(text)
  } finally {
    clearTimeout(timer)
  }
}
