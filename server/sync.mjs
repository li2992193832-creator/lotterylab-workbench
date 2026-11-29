/**
 * 同步编排：拉取公开开奖 → 按玩法规则归一化校验 → 幂等入库 → 写日志
 * 数据源为公开开奖公告；本模块不做任何预测，只做历史信息的留存与统计。
 */
import { getType } from '../shared/registry.mjs'
import { fetchCwl } from './sources/cwl.mjs'
import { fetchSporttery } from './sources/sporttery.mjs'
import { fetchPlwHtml } from './sources/plw.mjs'
import { upsertDraw, insertSyncLog, listDraws } from './db.mjs'

/** 按注册表把原始号码切分到各分组，并做规则校验 */
function buildGroups(registry, item) {
  const groups = []
  let reasons = []

  if (registry.source.provider === 'cwl') {
    const red = item.red || []
    registry.groups.forEach((g, gi) => {
      if (gi === 0) groups.push(red.slice())
      else groups.push(item.blue != null ? [item.blue] : [])
    })
  } else {
    const flat = item.numbers || []
    let cursor = 0
    registry.groups.forEach((g) => {
      groups.push(flat.slice(cursor, cursor + g.count))
      cursor += g.count
    })
  }

  registry.groups.forEach((g, gi) => {
    const arr = groups[gi] || []
    if (arr.length !== g.count) {
      reasons.push(`${g.name}注数 ${arr.length}≠${g.count}`)
      return
    }
    for (const n of arr) {
      if (!Number.isInteger(n) || n < g.min || n > g.max) {
        reasons.push(`${g.name}号码 ${n} 越界[${g.min},${g.max}]`)
      }
    }
    if (g.unique && new Set(arr).size !== arr.length) {
      reasons.push(`${g.name}出现重复号码`)
    }
  })

  return { groups, reasons }
}

/** 同步单个彩种 */
export async function syncType(typeKey, { count = 50 } = {}) {
  const registry = getType(typeKey)
  if (!registry) throw new Error(`未知彩种：${typeKey}`)

  const startedAt = new Date().toISOString()
  const t0 = Date.now()
  let fetched = 0
  let inserted = 0
  let skipped = 0
  const skipReasons = []
  let status = 'ok'
  let message = ''

  try {
    const rawList =
      registry.source.provider === 'cwl'
        ? await fetchCwl(registry.source.ref, count)
        : registry.source.provider === 'sporttery'
          ? await fetchSporttery(registry.source.ref, count)
          : await fetchPlwHtml(registry.source.ref, count)

    fetched = rawList.length
    for (const item of rawList) {
      if (!item.issue) {
        skipped++
        skipReasons.push('缺期号')
        continue
      }
      const { groups, reasons } = buildGroups(registry, item)
      if (reasons.length > 0) {
        skipped++
        skipReasons.push(`${item.issue}: ${reasons.join('；')}`)
        continue
      }
      const { inserted: wasInserted } = upsertDraw({
        typeKey,
        issue: item.issue,
        drawDate: item.drawDate,
        groups,
        source: registry.source.provider,
        raw: item.raw
      })
      if (wasInserted) inserted++
      else skipped++
    }

    if (fetched === 0) {
      status = 'empty'
      message = '数据源返回空列表'
    } else {
      message = `拉取 ${fetched} 期，新增 ${inserted} 期，已存在/跳过 ${skipped} 期`
    }
  } catch (err) {
    status = 'error'
    message = err instanceof Error ? err.message : String(err)
  }

  const finishedAt = new Date().toISOString()
  insertSyncLog({
    typeKey,
    startedAt,
    finishedAt,
    status,
    fetched,
    inserted,
    skipped,
    message
  })

  const latest = listDraws(typeKey, { limit: 1 })[0]
  return {
    typeKey,
    typeName: registry.name,
    status,
    fetched,
    inserted,
    skipped,
    message,
    skipReasons: skipReasons.slice(0, 10),
    latestIssue: latest?.issue || null,
    latestDate: latest?.drawDate || null,
    durationMs: Date.now() - t0,
    startedAt,
    finishedAt
  }
}

/** 同步全部已接入彩种（顺序执行，避免对数据源造成并发压力） */
export async function syncAll({ count = 50 } = {}) {
  const { REGISTRY } = await import('../shared/registry.mjs')
  const reports = []
  for (const t of REGISTRY) {
    reports.push(await syncType(t.key, { count }))
  }
  const ok = reports.filter((r) => r.status === 'ok').length
  return {
    total: reports.length,
    ok,
    failed: reports.length - ok,
    reports
  }
}
