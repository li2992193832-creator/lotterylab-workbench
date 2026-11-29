/**
 * 冷热加权选号纯函数（前后端共享，可独立单测）
 *
 * ⚠️ 合规口径：本模块仅做「历史样本权重 + 本地随机抽样」的娱乐演示。
 * 每期开奖相互独立，历史频次/遗漏/冷热/形态不代表未来概率；
 * 输出号码不预测开奖、不构成购彩建议，不保证任何结果。
 *
 * 大数据口径：权重融合本机历史样本的出现频次、当前遗漏、冷热分层、
 * 相对理论概率偏差、尾数热度、区间热度，并按历史高频奇偶/大小比例
 * 做软引导；全部为事后统计的抽样偏好，不改变随机事件的独立性。
 */

/** 三位型位型：豹子（全同）/ 组三（两同）/ 组六（互不相同） */
export const PATTERN_LABEL = { baozi: '豹子', zu3: '组三', zu6: '组六' }

export function digitPattern(nums) {
  const set = new Set(nums)
  if (set.size === 1) return 'baozi'
  if (set.size === 2) return 'zu3'
  return 'zu6'
}

export const PICK_MODES = [
  { value: 'hot', label: '热号偏重', desc: '历史出现频次越高，抽样权重越大（追近期活跃号）' },
  { value: 'mixed', label: '冷热混合', desc: '频次为主，兼顾温号与少量当前遗漏号，分布最均衡' },
  { value: 'cold', label: '冷号回补', desc: '当前遗漏越大权重越高，演示“久冷回补”心态，纯娱乐不代表必然开出' }
]

/**
 * 单个号码在某模式下的基础抽样权重（三模式原口径，保留兼容）
 * @param {object|null} stat 分析引擎号码统计 {appearances, missing, tier}
 * @param {string} mode hot | mixed | cold
 */
export function numberWeight(stat, mode) {
  const appearances = Number(stat?.appearances) || 0
  const missing = Number(stat?.missing) || 0
  switch (mode) {
    case 'hot':
      return 1 + appearances
    case 'cold':
      return 1 + missing
    case 'mixed':
      return 1 + 0.6 * appearances + 0.3 * missing
    default:
      return 1
  }
}

/**
 * 构建分组统计上下文：尾数热度、区间热度、奇偶/大小比例
 * @param {object} rule 注册表分组规则
 * @param {object|null} groupStats 分析引擎分组结果（stats.groups[gi]）
 */
export function buildContext(rule, groupStats) {
  const size = rule.max - rule.min + 1

  const tailMap = new Map()
  let tailTotal = 0
  for (const t of groupStats?.tails || []) {
    tailMap.set(Number(t.tail), Number(t.count) || 0)
    tailTotal += Number(t.count) || 0
  }

  const zoneRatio = (groupStats?.zones || []).map((z) => Number(z.ratio) || 0)

  function zoneIndex(v) {
    let zi = Math.floor((v - rule.min) / (size / 3))
    if (zi > 2) zi = 2
    if (zi < 0) zi = 0
    return zi
  }

  const oddRatio = Number(groupStats?.parity?.oddRatio)
  const bigRatio = Number(groupStats?.size?.bigRatio)
  return {
    size,
    oddRatio: Number.isFinite(oddRatio) ? oddRatio : 0.5,
    bigRatio: Number.isFinite(bigRatio) ? bigRatio : 0.5,
    zoneIndex,
    tailRatio(v) {
      const c = tailMap.get(v % 10) || 0
      return tailTotal > 0 ? c / tailTotal : 1 / 10
    },
    zoneRatioAt(v) {
      const r = zoneRatio[zoneIndex(v)]
      return r > 0 ? r : 1 / 3
    }
  }
}

/**
 * 逐号码综合评分：基础三模式权重 × 分层加成 × 偏差加成 × 尾数/区间热度
 * 所有系数均为温和调整，避免任何号码被排除出抽样池。
 * @param {object|null} stat 号码统计
 * @param {object} ctx buildContext 结果
 * @param {string} mode PICK_MODES value
 */
export function numberScore(stat, ctx, mode) {
  const base = Math.max(0.01, numberWeight(stat, mode))
  if (!stat || !ctx) return base

  const tier = stat.tier || 'warm'
  let tierBoost = 1
  if (mode === 'cold') {
    tierBoost = tier === 'cold' ? 1.12 : tier === 'hot' ? 0.9 : 1
  } else {
    tierBoost = tier === 'hot' ? 1.12 : tier === 'cold' ? 0.9 : 1
  }

  const dev = Number(stat.deviation) || 0
  const devBoost = 1 + Math.max(-0.05, Math.min(0.05, dev)) * 4

  const tailBoost = 1 + (ctx.tailRatio(stat.raw) - 0.1) * 0.6
  const zoneBoost = 1 + (ctx.zoneRatioAt(stat.raw) - 1 / 3) * 0.6

  return Math.max(0.01, base * tierBoost * devBoost * tailBoost * zoneBoost)
}

/** 号码依据摘要（供界面/导出展示，不参与决策承诺） */
function pickMeta(stat, ctx) {
  return {
    appearances: Number(stat.appearances) || 0,
    missing: Number(stat.missing) || 0,
    tier: stat.tier || 'warm',
    deviation: Number(stat.deviation) || 0,
    tail: stat.raw % 10,
    zone: ctx.zoneIndex(stat.raw) + 1
  }
}

/** 一注号码的形态汇总与历史对照 */
function summarizeShape(rule, numbers, ctx, groupStats, lastSet) {
  const vals = numbers.map((n) => n.raw)
  const mid = (rule.min + rule.max) / 2
  const odd = vals.filter((v) => v % 2 === 1).length
  const big = vals.filter((v) => v > mid).length
  const zones = [0, 0, 0]
  for (const v of vals) zones[ctx.zoneIndex(v)]++
  const sum = vals.reduce((s, v) => s + v, 0)
  const span = vals.length ? Math.max(...vals) - Math.min(...vals) : 0
  const repeat = lastSet ? vals.filter((v) => lastSet.has(v)).length : 0
  let consec = 0
  const sorted = [...vals].sort((a, b) => a - b)
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] - sorted[i - 1] === 1) consec++
  }

  const shape = {
    odd,
    even: rule.count - odd,
    big,
    small: rule.count - big,
    zones,
    sum,
    span,
    repeat,
    consec
  }
  if (rule.digit) {
    const pattern = digitPattern(vals)
    shape.pattern = pattern
    shape.patternLabel = PATTERN_LABEL[pattern]
  }
  const shapeRef = {
    oddRatio: +ctx.oddRatio.toFixed(2),
    bigRatio: +ctx.bigRatio.toFixed(2),
    zoneRatios: (groupStats?.zones || []).map((z) => +(Number(z.ratio) || 0).toFixed(2)),
    sumAvg: groupStats?.sum?.avg ?? null,
    consecAvg: groupStats?.consecutive?.avgPerDraw ?? null,
    repeatAvg: groupStats?.repeat?.avgPerDraw ?? null,
    patterns: groupStats?.patterns || null
  }
  return { shape, shapeRef }
}

/**
 * 单个分组内抽号（带历史高频形态、重号、连号软引导）
 * @param {object} lastNums 上一期该分组号码（重号对照用）
 * @returns {{numbers:Array, shape:object, shapeRef:object}}
 */
function pickGroup(rule, groupStats, mode, rng, lastNums = []) {
  const ctx = buildContext(rule, groupStats)
  const pool = groupStats?.numbers?.length
    ? groupStats.numbers.map((n) => ({ raw: n.raw, val: n.val, stat: n }))
    : Array.from({ length: rule.max - rule.min + 1 }, (_, i) => {
        const v = rule.min + i
        return { raw: v, val: String(v).padStart(2, '0'), stat: null }
      })

  const pOdd = ctx.oddRatio
  const pBig = ctx.bigRatio
  const useShape = !rule.digit && groupStats
  const mid = (rule.min + rule.max) / 2

  const lastSet = new Set((lastNums || []).map(Number))
  const targetRepeat = Number(groupStats?.repeat?.avgPerDraw) || 0
  const targetConsec = Number(groupStats?.consecutive?.avgPerDraw) || 0

  const picked = []
  const used = new Set()
  let guard = 0

  while (picked.length < rule.count && guard < 5000) {
    guard++
    const oddNow = picked.filter((p) => p.raw % 2 === 1).length
    const bigNow = picked.filter((p) => p.raw > mid).length
    const repeatNow = picked.filter((p) => lastSet.has(p.raw)).length
    const pickedVals = picked.map((p) => p.raw)
    let consecNow = 0
    for (let a = 0; a < pickedVals.length; a++) {
      for (let b = a + 1; b < pickedVals.length; b++) {
        if (Math.abs(pickedVals[a] - pickedVals[b]) === 1) consecNow++
      }
    }
    const k = picked.length

    // 按当前节奏与历史比例的偏差做双向软引导：落后方向补权，超前方向降权
    const biasOdd = k ? pOdd - oddNow / k : 0
    const biasBig = k ? pBig - bigNow / k : 0

    const active = pool.filter((p) => !rule.unique || !used.has(p.raw))
    if (!active.length) break

    const weights = active.map((p) => {
      let w = numberScore(p.stat, ctx, mode)
      if (useShape) {
        const oddBoost = Math.max(0.2, 1 + biasOdd * 0.8)
        const evenBoost = Math.max(0.2, 1 - biasOdd * 0.8)
        w *= p.raw % 2 === 1 ? oddBoost : evenBoost
        const bigBoost = Math.max(0.2, 1 + biasBig * 0.8)
        const smallBoost = Math.max(0.2, 1 - biasBig * 0.8)
        w *= p.raw > mid ? bigBoost : smallBoost

        // 重号引导：对照历史平均重号个数，超前降权、不足补权
        if (lastSet.has(p.raw)) {
          if (repeatNow >= Math.ceil(targetRepeat)) w *= 0.5
          else if (repeatNow < Math.floor(targetRepeat)) w *= 1.15
        }
        // 连号引导：对照历史平均连号对数，相邻候选超前降权、不足补权
        const adjacent = pickedVals.some((v) => Math.abs(v - p.raw) === 1)
        if (adjacent) {
          if (consecNow >= Math.ceil(targetConsec)) w *= 0.6
          else w *= 1.1
        }
      }
      return Math.max(0.01, w)
    })

    const total = weights.reduce((s, x) => s + x, 0)
    if (total <= 0) break
    let r = rng() * total
    let chosen = active[active.length - 1]
    for (let i = 0; i < active.length; i++) {
      r -= weights[i]
      if (r <= 0) {
        chosen = active[i]
        break
      }
    }
    if (rule.unique && used.has(chosen.raw)) continue
    used.add(chosen.raw)
    picked.push(chosen)
  }

  // 兜底：随机不足时顺序补齐，保证玩法注数完整
  if (picked.length < rule.count) {
    for (const p of pool) {
      if (picked.length >= rule.count) break
      if (!rule.unique || !used.has(p.raw)) {
        used.add(p.raw)
        picked.push(p)
      }
    }
  }

  let numbers = picked.map((p) => ({
    raw: p.raw,
    val: rule.digit ? String(p.raw) : p.val,
    meta: p.stat ? pickMeta(p.stat, ctx) : null
  }))
  if (rule.sortable) numbers = numbers.slice().sort((a, b) => a.raw - b.raw)

  const { shape, shapeRef } = summarizeShape(rule, numbers, ctx, groupStats, lastSet)
  return { numbers, shape, shapeRef }
}

/**
 * 加权不放回（unique）/ 可放回抽样（保留兼容导出，基础三模式口径）
 * @param {Array<{raw:number, val:string, stat:object|null}>} pool
 * @param {number} count 抽取个数
 * @param {{unique?:boolean, mode?:string, rng?:Function}} opts
 */
export function weightedPick(pool, count, { unique = false, mode = 'mixed', rng = Math.random } = {}) {
  if (!pool.length || count <= 0) return []
  const weights = pool.map((p) => Math.max(0.01, numberWeight(p.stat, mode)))
  const picked = []
  const used = new Set()
  let guard = 0

  while (picked.length < count && guard < 5000) {
    guard++
    const active = pool
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => !unique || !used.has(p.raw))
    const total = active.reduce((s, { i }) => s + weights[i], 0)
    if (total <= 0) break
    let r = rng() * total
    let chosen = active[active.length - 1]?.p
    for (const { p, i } of active) {
      r -= weights[i]
      if (r <= 0) {
        chosen = p
        break
      }
    }
    if (unique && used.has(chosen.raw)) continue
    used.add(chosen.raw)
    picked.push(chosen)
  }

  if (picked.length < count) {
    for (const p of pool) {
      if (picked.length >= count) break
      if (!unique || !used.has(p.raw)) {
        used.add(p.raw)
        picked.push(p)
      }
    }
  }
  return picked
}

/**
 * 基于注册表规则 + 本机统计，生成一注娱乐号码
 * @param {object} registry 注册表项（shared/registry.mjs）
 * @param {object|null} stats 分析引擎结果（/api/stats）
 * @param {string} mode PICK_MODES value
 * @param {Function} rng 随机源（可注入确定性随机用于测试）
 */
export function buildTicket(registry, stats, mode = 'mixed', rng = Math.random) {
  const groups = registry.groups.map((rule, gi) => {
    const sg = stats?.groups?.[gi]
    const lastNums = stats?.lastDraw?.[gi] || []
    const { numbers, shape, shapeRef } = pickGroup(rule, sg, mode, rng, lastNums)
    return { name: rule.name, color: rule.color, numbers, shape, shapeRef }
  })

  const text = groups.map((g) => g.numbers.map((n) => n.val).join(' ')).join(' + ')
  return { groups, text, sampleSize: stats?.sampleSize ?? null }
}

/** 一次生成多注 */
export function buildBatch(registry, stats, mode, count = 5, rng = Math.random) {
  return Array.from({ length: count }, () => buildTicket(registry, stats, mode, rng))
}
