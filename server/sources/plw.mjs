/**
 * 排列五备选数据源：省级体彩站历史开奖 HTML 解析
 *
 * 背景：体彩官方 webapi 历史接口（getHistoryPageListV1）未提供排列五 gameNo，
 * 国内省级体彩站公开历史开奖表格可作备选。该源为第三方页面，结构若改版需调整解析；
 * 仅留存公开开奖信息做事后统计，不做预测。
 */

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'

/** 主站分页接口：每页 10 条，pageindex 从 1 起 */
const PRIMARY = 'https://www.js-lottery.com/Lottery/_ListData?itemType=p5'
/** 兜底镜像：首页表格 */
const FALLBACK = 'https://www.hljtycp.org.cn/rank35/historicalPl5'

const PAGE_SIZE = 10
const MAX_PAGES = 10

/** 从一行 HTML 单元格中取纯文本 */
function cellText(tdHtml) {
  return String(tdHtml || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim()
}

/** 解析单页 HTML 为开奖记录 */
export function parsePlwHtml(html) {
  const rows = String(html || '').match(/<tr[^>]*>([\s\S]*?)<\/tr>/gi) || []
  const out = []
  for (const row of rows) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => cellText(m[1]))
    if (cells.length < 3) continue
    const [date, issue, numText] = cells
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
    if (!/^\d{3,5}$/.test(issue)) continue
    const numbers = String(numText || '')
      .split(/[\s,，、]+/)
      .filter(Boolean)
      .map(Number)
    if (numbers.length !== 5 || numbers.some((n) => !Number.isInteger(n) || n < 0 || n > 9)) continue
    out.push({ issue, drawDate: date, numbers, raw: { source: 'plw-html', date, issue } })
  }
  return out
}

async function fetchText(url) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 12000)
  try {
    const resp = await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: 'text/html', 'User-Agent': UA, Referer: 'https://www.js-lottery.com/' }
    })
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
    return await resp.text()
  } finally {
    clearTimeout(timer)
  }
}

/** 翻页抓取主站，累积到期望期数 */
async function fetchPrimary(count) {
  const all = []
  const seen = new Set()
  for (let page = 1; page <= MAX_PAGES && all.length < count; page++) {
    const html = await fetchText(`${PRIMARY}&pageindex=${page}`)
    const rows = parsePlwHtml(html)
    if (!rows.length) break
    let added = 0
    for (const row of rows) {
      if (seen.has(row.issue)) continue
      seen.add(row.issue)
      all.push(row)
      added++
      if (all.length >= count) break
    }
    if (added === 0) break
  }
  return all
}

/** 兜底：另一省级站首页表格 */
async function fetchFallback() {
  const html = await fetchText(FALLBACK)
  return parsePlwHtml(html)
}

/**
 * 拉取排列五最近若干期（备选源）
 * @param {string} ref 注册表 source.ref（占位保留，未使用）
 * @param {number} count 期望期数
 */
export async function fetchPlwHtml(ref, count = 50) {
  try {
    const list = await fetchPrimary(count)
    if (list.length) return list.slice(0, count)
  } catch (err) {
    console.error('[plw-html] 主站分页抓取失败，转兜底源：', err instanceof Error ? err.message : err)
  }
  try {
    return (await fetchFallback()).slice(0, count)
  } catch (err) {
    throw err instanceof Error ? err : new Error(String(err))
  }
}
