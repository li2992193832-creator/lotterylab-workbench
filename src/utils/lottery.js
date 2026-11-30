/**
 * 本地模拟与统计纯函数库
 *
 * ⚠️ 合规说明：全部结果为纯数学随机 / 规则模拟，仅用于公开数据学习与
 * 本地演示；不预测开奖、不构成购彩建议，不承诺任何结果。
 */

/* ============ 随机数基础设施 ============ */

/** 字符串 -> 32 位哈希（用于确定性可复现种子） */
export function hashSeed(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** 确定性伪随机（mulberry32），同一输入得到同一结果 */
function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 真随机整数 [min, max] */
export function randInt(min, max, rng = Math.random) {
  return Math.floor(rng() * (max - min + 1)) + min
}

/* ============ 彩种规则表（与 shared/registry.mjs 口径一致） ============ */
export const LOTTERY_TYPES = {
  ssq: {
    key: 'ssq',
    name: '双色球',
    desc: '红球 33 选 6 · 蓝球 16 选 1',
    groups: [
      { name: '红球', color: 'red', min: 1, max: 33, count: 6, unique: true },
      { name: '蓝球', color: 'blue', min: 1, max: 16, count: 1, unique: true }
    ],
    sortable: [true, false]
  },
  dlt: {
    key: 'dlt',
    name: '大乐透',
    desc: '前区 35 选 5 · 后区 12 选 2',
    groups: [
      { name: '前区', color: 'red', min: 1, max: 35, count: 5, unique: true },
      { name: '后区', color: 'blue', min: 1, max: 12, count: 2, unique: true }
    ],
    sortable: [true, true]
  },
  fc3d: {
    key: 'fc3d',
    name: '福彩3D',
    desc: '百位 / 十位 / 个位 · 每位 0-9（可重复）',
    groups: [
      { name: '百位', color: 'gold', min: 0, max: 9, count: 1, unique: false },
      { name: '十位', color: 'gold', min: 0, max: 9, count: 1, unique: false },
      { name: '个位', color: 'gold', min: 0, max: 9, count: 1, unique: false }
    ],
    sortable: [false, false, false]
  },
  pls: {
    key: 'pls',
    name: '排列三',
    desc: '百位 / 十位 / 个位 · 每位 0-9（可重复）',
    groups: [
      { name: '百位', color: 'gold', min: 0, max: 9, count: 1, unique: false },
      { name: '十位', color: 'gold', min: 0, max: 9, count: 1, unique: false },
      { name: '个位', color: 'gold', min: 0, max: 9, count: 1, unique: false }
    ],
    sortable: [false, false, false]
  },
  qlc: {
    key: 'qlc',
    name: '七乐彩',
    desc: '基本号 30 选 7 · 特别号 1 个',
    groups: [
      { name: '基本号', color: 'red', min: 1, max: 30, count: 7, unique: true },
      { name: '特别号', color: 'blue', min: 1, max: 30, count: 1, unique: true }
    ],
    sortable: [true, false]
  },
  qxc: {
    key: 'qxc',
    name: '7星彩',
    desc: '前六位 0-9（可重复）· 特别号 0-14',
    groups: [
      { name: '前区', color: 'gold', min: 0, max: 9, count: 6, unique: false },
      { name: '特别号', color: 'blue', min: 0, max: 14, count: 1, unique: true }
    ],
    sortable: [false, false]
  },
  kl8: {
    key: 'kl8',
    name: '快乐8',
    desc: '1-80 开出 20 个号码',
    groups: [{ name: '号码', color: 'red', min: 1, max: 80, count: 20, unique: true }],
    sortable: [true]
  },
  plw: {
    key: 'plw',
    name: '排列五',
    desc: '五位数字 · 每位 0-9（可重复）',
    groups: [{ name: '号码', color: 'gold', min: 0, max: 9, count: 5, unique: false }],
    sortable: [false]
  }
}

/* ============ 批量内唯一 ID 序列 ============ */
// 同一毫秒内连续生成多组时，纯随机尾号存在碰撞概率；用自增序列保证同进程内 ID 唯一。
let idSeq = 0

/* ============ 随机抽取 ============ */

/** 不重复 / 可重复抽取 count 个号码（纯均匀随机） */
function weightedPick(count, min, max, unique, rng) {
  const picked = []
  let guard = 0
  while (picked.length < count && guard < 20000) {
    guard++
    const n = Math.floor(rng() * (max - min + 1)) + min
    if (unique && picked.includes(n)) continue
    picked.push(n)
  }
  // 兜底：极端情况下顺序补齐
  if (picked.length < count) {
    for (let n = min; n <= max && picked.length < count; n++) {
      if (!unique || !picked.includes(n)) picked.push(n)
    }
  }
  return picked
}

/* ============ 主生成函数 ============ */
/**
 * 生成一组本地随机模拟号码
 * @param {string} typeKey 彩种 key
 * @param {boolean} reproducible 是否使用确定性种子（用于测试可复现）
 */
export function generate(typeKey, reproducible = false) {
  const type = LOTTERY_TYPES[typeKey]
  if (!type) throw new Error('未知彩种：' + typeKey)

  const seedStr = JSON.stringify({ typeKey, reproducible })
  const rng = reproducible ? mulberry32(hashSeed(seedStr)) : Math.random

  const groups = type.groups.map((g, gi) => {
    const nums = weightedPick(g.count, g.min, g.max, g.unique, rng)
    if (type.sortable[gi]) nums.sort((a, b) => a - b)
    return {
      name: g.name,
      color: g.color,
      numbers: nums.map((n) => ({
        val: String(n).padStart(2, '0'),
        raw: n
      }))
    }
  })

  const text = groups.map((g) => g.numbers.map((n) => n.val).join(' ')).join(' + ')
  return {
    id: 'R' + Date.now() + '-' + (++idSeq) + '-' + Math.floor(Math.random() * 100),
    typeKey,
    typeName: type.name,
    modeLabel: '随机模拟',
    groups,
    text,
    time: new Date().toLocaleString('zh-CN', { hour12: false })
  }
}

/** 一次生成多组 */
export function generateBatch(typeKey, count = 5) {
  return Array.from({ length: count }, () => generate(typeKey, false))
}

/* ============ 模拟历史 / 走势 / 遗漏 ============ */

/** 生成本地模拟历史开奖（明确区分于真实开奖数据） */
export function makeHistory(typeKey, n = 30) {
  const type = LOTTERY_TYPES[typeKey]
  if (!type) return []
  const rng = mulberry32(hashSeed(typeKey + '|history'))
  const list = []
  const start = new Date()
  for (let i = 0; i < n; i++) {
    const groups = type.groups.map((g, gi) => {
      const nums = weightedPick(g.count, g.min, g.max, g.unique, rng)
      if (type.sortable[gi]) nums.sort((a, b) => a - b)
      return nums
    })
    const d = new Date(start.getTime() - (n - i) * 3 * 86400000)
    list.push({
      issue: String(2026001 + i),
      date: d.toISOString().slice(0, 10),
      groups
    })
  }
  return list
}

/** 计算号码遗漏（基于本地模拟历史） */
export function calcMissing(typeKey, n = 60) {
  const type = LOTTERY_TYPES[typeKey]
  const history = makeHistory(typeKey, n)
  const result = type.groups.map((g, gi) => {
    const stat = []
    for (let v = g.min; v <= g.max; v++) {
      let lastSeen = -1
      for (let i = history.length - 1; i >= 0; i--) {
        if (history[i].groups[gi].includes(v)) {
          lastSeen = i
          break
        }
      }
      const appear = history.filter((h) => h.groups[gi].includes(v)).length
      stat.push({
        val: String(v).padStart(2, '0'),
        raw: v,
        missing: lastSeen === -1 ? history.length : history.length - 1 - lastSeen,
        appear,
        rate: ((appear / history.length) * 100).toFixed(1)
      })
    }
    return { name: g.name, color: g.color, stat }
  })
  return { history, result }
}

/* ============ 兑奖模拟（纯娱乐，无奖金） ============ */
export function simulatePrize(typeKey, userGroups, drawGroups) {
  const type = LOTTERY_TYPES[typeKey]
  if (!type) return null
  const detail = type.groups.map((g, gi) => {
    const u = (userGroups[gi] || []).slice().sort((a, b) => a - b)
    const d = (drawGroups[gi] || []).slice().sort((a, b) => a - b)
    const hit = u.filter((x) => d.includes(x))
    return { name: g.name, color: g.color, user: u, draw: d, hit, hitCount: hit.length }
  })
  const total = detail.reduce((s, x) => s + x.hitCount, 0)
  const need = type.groups.reduce((s, g) => s + g.count, 0)
  let level = '未命中'
  if (total === need) level = '全中（模拟）'
  else if (total >= Math.ceil(need * 0.7)) level = '良好（模拟）'
  else if (total >= Math.ceil(need * 0.5)) level = '一般（模拟）'
  else if (total > 0) level = '少量命中（模拟）'
  return { detail, total, need, level }
}

/* ============ 数字三型玩法形态解析（福彩3D / 排列三 / 排列五等三位段） ============ */
/**
 * 对三位数字做形态统计解析。
 * ⚠️ 仅为数学统计描述，不具任何预测意义。
 * @param {number[]} nums 长度 3 的数组，每位 0-9
 */
export function analyze3D(nums) {
  const [a, b, c] = nums.map((n) => Number(n))
  if ([a, b, c].some((n) => !Number.isInteger(n) || n < 0 || n > 9)) return null

  const sorted = [a, b, c].slice().sort((x, y) => x - y)
  const uniq = new Set([a, b, c]).size
  const sum = a + b + c
  const span = sorted[2] - sorted[0]

  let form, formDesc
  if (uniq === 1) {
    form = '豹子'
    formDesc = '三位全同，形态最稀有'
  } else if (uniq === 2) {
    form = '组三'
    formDesc = '两位相同，又称对子'
  } else {
    form = '组六'
    formDesc = '三位各不相同'
  }

  const oddCount = [a, b, c].filter((n) => n % 2 === 1).length
  const bigCount = [a, b, c].filter((n) => n >= 5).length
  const parityText = ['全偶', '两偶一奇', '两奇一偶', '全奇'][oddCount]
  const bigText = ['全小', '两小一大', '两大一小', '全大'][bigCount]

  const sumZone = sum <= 8 ? '小和值' : sum >= 19 ? '大和值' : '中和值'
  const spanZone = span <= 2 ? '窄跨度' : span >= 7 ? '宽跨度' : '中跨度'

  return {
    nums: [a, b, c],
    text: String(a) + String(b) + String(c),
    sortedText: sorted.join(''),
    uniq,
    sum,
    span,
    form,
    formDesc,
    oddCount,
    evenCount: 3 - oddCount,
    bigCount,
    smallCount: 3 - bigCount,
    parityText,
    bigText,
    sumZone,
    spanZone,
    permutations: uniq === 1 ? 1 : uniq === 2 ? 3 : 6
  }
}
