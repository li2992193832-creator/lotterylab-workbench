/**
 * 多维概率统计分析引擎（纯函数，可独立单测）
 *
 * 口径声明：
 *  - 所有指标均为对「历史开奖样本」的事后描述统计；
 *  - 理论概率按玩法规则的均匀分布口径计算，用于对照观测频率的偏差；
 *  - 每期开奖相互独立，历史频率/遗漏/冷热均不构成对未来开奖的预测。
 */

import { digitPattern, PATTERN_LABEL } from '../shared/pick.mjs'

/** 升序排序（按期号字符串兜底，再按日期） */
function sortAsc(draws) {
  return [...draws].sort((a, b) => {
    if (a.drawDate !== b.drawDate) return a.drawDate < b.drawDate ? -1 : 1
    return a.issue < b.issue ? -1 : 1
  })
}

/** 单分组逐号码统计 */
function analyzeGroup(rule, groupDraws, N) {
  const { min, max, count, unique } = rule
  const size = max - min + 1
  const theoreticalRate = unique ? count / size : 1 / 10

  /** 每个号码出现的期下标集合 */
  const appearIdx = new Map()
  for (let v = min; v <= max; v++) appearIdx.set(v, [])
  groupDraws.forEach((nums, i) => {
    for (const n of nums) {
      if (appearIdx.has(n)) appearIdx.get(n).push(i)
    }
  })

  const numbers = []
  for (let v = min; v <= max; v++) {
    const idxs = appearIdx.get(v)
    const appearances = idxs.length
    const rate = N > 0 ? appearances / N : 0
    const deviation = rate - theoreticalRate

    // 当前遗漏：距最近一次出现已过去的期数；从未出现记为 N
    let missing = N
    if (appearances > 0) {
      missing = N - 1 - idxs[idxs.length - 1]
    }

    // 历史最大遗漏与平均间隔
    let maxMissing = 0
    let avgGap = null
    if (appearances > 0) {
      const gaps = []
      let prev = -1
      for (const i of idxs) {
        gaps.push(i - prev - 1)
        prev = i
      }
      gaps.push(N - 1 - prev) //  trailing gap
      maxMissing = Math.max(...gaps)
      const internal = idxs.length > 1 ? idxs.slice(1).map((x, k) => x - idxs[k]) : []
      avgGap = internal.length ? internal.reduce((s, x) => s + x, 0) / internal.length : null
    }

    let tier = 'warm'
    if (N > 0) {
      if (rate >= theoreticalRate * 1.15) tier = 'hot'
      else if (rate <= theoreticalRate * 0.85) tier = 'cold'
    }

    numbers.push({
      raw: v,
      val: String(v).padStart(2, '0'),
      appearances,
      rate: +rate.toFixed(4),
      theoreticalRate: +theoreticalRate.toFixed(4),
      deviation: +deviation.toFixed(4),
      missing,
      maxMissing,
      avgGap: avgGap == null ? null : +avgGap.toFixed(2),
      tier
    })
  }

  // ---- 分组级形态统计 ----
  const allNums = groupDraws.flat()
  const odd = allNums.filter((n) => n % 2 === 1).length
  const even = allNums.length - odd
  const mid = (min + max) / 2
  const big = allNums.filter((n) => n > mid).length
  const small = allNums.length - big

  const sums = groupDraws.map((nums) => nums.reduce((s, n) => s + n, 0))
  const spans = groupDraws.map((nums) => (nums.length ? Math.max(...nums) - Math.min(...nums) : 0))

  // 三区间分布
  const zoneCount = [0, 0, 0]
  const zoneLen = size / 3
  for (const n of allNums) {
    let zi = Math.floor((n - min) / zoneLen)
    if (zi > 2) zi = 2
    zoneCount[zi]++
  }
  const zones = ['小号区', '中号区', '大号区'].map((label, i) => ({
    label,
    count: zoneCount[i],
    ratio: allNums.length ? +(zoneCount[i] / allNums.length).toFixed(4) : 0
  }))

  // 尾数分布
  const tailMap = new Map(Array.from({ length: 10 }, (_, t) => [t, 0]))
  for (const n of allNums) tailMap.set(n % 10, (tailMap.get(n % 10) || 0) + 1)
  const tails = [...tailMap.entries()].map(([tail, count]) => ({ tail, count }))

  // 与上一期重号、连号
  let repeatTotal = 0
  let drawsWithRepeat = 0
  let consecTotal = 0
  let drawsWithConsec = 0
  for (let i = 0; i < groupDraws.length; i++) {
    const cur = new Set(groupDraws[i])
    if (i > 0) {
      const prev = new Set(groupDraws[i - 1])
      const repeat = [...cur].filter((n) => prev.has(n)).length
      repeatTotal += repeat
      if (repeat > 0) drawsWithRepeat++
    }
    const sorted = [...cur].sort((a, b) => a - b)
    let consec = 0
    for (let k = 1; k < sorted.length; k++) {
      if (sorted[k] - sorted[k - 1] === 1) consec++
    }
    consecTotal += consec
    if (consec > 0) drawsWithConsec++
  }

  const sumBands = bandSums(sums, min * count, max * count)

  // ---- 三位型位型分布（豹子 / 组三 / 组六），仅可重复数字位型 ----
  let patterns = null
  if (rule.digit) {
    const patCount = { baozi: 0, zu3: 0, zu6: 0 }
    for (const nums of groupDraws) patCount[digitPattern(nums)]++
    const total = groupDraws.length || 1
    patterns = ['baozi', 'zu3', 'zu6'].map((k) => ({
      key: k,
      label: PATTERN_LABEL[k],
      count: patCount[k],
      ratio: +(patCount[k] / total).toFixed(4)
    }))
  }

  return {
    name: rule.name,
    color: rule.color,
    min,
    max,
    count: rule.count,
    numbers,
    parity: {
      odd,
      even,
      oddRatio: allNums.length ? +(odd / allNums.length).toFixed(4) : 0
    },
    size: {
      big,
      small,
      bigRatio: allNums.length ? +(big / allNums.length).toFixed(4) : 0
    },
    sum: {
      avg: sums.length ? +(sums.reduce((s, x) => s + x, 0) / sums.length).toFixed(2) : null,
      min: sums.length ? Math.min(...sums) : null,
      max: sums.length ? Math.max(...sums) : null,
      bands: sumBands
    },
    span: {
      avg: spans.length ? +(spans.reduce((s, x) => s + x, 0) / spans.length).toFixed(2) : null,
      min: spans.length ? Math.min(...spans) : null,
      max: spans.length ? Math.max(...spans) : null
    },
    zones,
    tails,
    repeat: {
      avgPerDraw: groupDraws.length > 1 ? +(repeatTotal / (groupDraws.length - 1)).toFixed(2) : null,
      drawsWithRepeat
    },
    consecutive: {
      avgPerDraw: groupDraws.length ? +(consecTotal / groupDraws.length).toFixed(2) : null,
      drawsWithConsecutive: drawsWithConsec
    },
    patterns
  }
}

/** 和值三段区间分布 */
function bandSums(sums, lo, hi) {
  if (!sums.length) return []
  const third = (hi - lo) / 3
  const bands = [
    { label: '低和值', lo, hi: lo + third, count: 0 },
    { label: '中和值', lo: lo + third, hi: lo + 2 * third, count: 0 },
    { label: '高和值', lo: lo + 2 * third, hi, count: 0 }
  ]
  for (const s of sums) {
    if (s <= bands[0].hi) bands[0].count++
    else if (s <= bands[1].hi) bands[1].count++
    else bands[2].count++
  }
  return bands.map((b) => ({ label: b.label, count: b.count }))
}

/**
 * 分析一个彩种的历史开奖
 * @param {object} registry 注册表项
 * @param {Array} draws 开奖记录 {issue, drawDate, groups:number[][]}
 */
export function analyzeType(registry, draws) {
  const asc = sortAsc(draws)
  const N = asc.length

  const groups = registry.groups.map((rule, gi) => {
    const groupDraws = asc.map((d) => (d.groups[gi] || []).map(Number))
    return analyzeGroup(rule, groupDraws, N)
  })

  const lastDraw = N ? (asc[N - 1].groups || []).map((g) => (g || []).map(Number)) : []

  return {
    typeKey: registry.key,
    typeName: registry.name,
    sampleSize: N,
    analyzedAt: new Date().toISOString(),
    groups,
    lastDraw,
    disclaimer: '历史频率为事后统计，每期开奖相互独立，不代表未来概率，不构成购彩建议。'
  }
}

/** 供前端/API 汇总用：取指定窗口（最近 N 期） */
export function windowDraws(draws, windowSize) {
  const asc = sortAsc(draws)
  if (!windowSize || windowSize >= asc.length) return asc
  return asc.slice(asc.length - windowSize)
}
