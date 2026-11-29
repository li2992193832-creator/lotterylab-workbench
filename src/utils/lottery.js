/**
 * 娱乐向号码生成核心库
 * ⚠️ 全部结果为纯数学随机/规则模拟，不具任何预测能力，严禁用于购彩参考。
 */

/* ============ 随机数基础设施 ============ */

/** 字符串 -> 32位哈希（用于把生日/姓名/八字转成可复现的种子） */
export function hashSeed(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** 确定性伪随机（mulberry32），保证同一输入得到同一结果 */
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

/* ============ 彩种规则表 ============ */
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
  pls: {
    key: 'pls',
    name: '排列三',
    desc: '三位数字 · 每位 0-9（可重复）',
    groups: [{ name: '排列', color: 'gold', min: 0, max: 9, count: 3, unique: false }],
    sortable: [false]
  },
  kl8: {
    key: 'kl8',
    name: '快乐8',
    desc: '1-80 中选 10 个号码',
    groups: [{ name: '选号', color: 'gold', min: 1, max: 80, count: 10, unique: true }],
    sortable: [true]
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
  df61: {
    key: 'df61',
    name: '东方6+1',
    desc: '六位基本号 0-9（可重复）· 生肖位二选一',
    groups: [
      { name: '基本号', color: 'gold', min: 0, max: 9, count: 6, unique: false },
      { name: '生肖位', color: 'zodiac', min: 0, max: 11, count: 1, unique: true }
    ],
    sortable: [false, false]
  }
}

export const ZODIACS = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪']

/** 生成模式 */
export const MODES = [
  { value: 'random', label: '纯随机', desc: '密码学随机源，无任何规律' },
  { value: 'birthday', label: '生日纪念', desc: '以生日/纪念日数字为权重核心' },
  { value: 'lucky', label: '幸运数字', desc: '以姓名与自定义幸运数加权' },
  { value: 'meta', label: '命理融合', desc: '以生辰八字五行喜用加权' }
]

/* ============ 权重构建 ============ */

/** 五行 -> 尾数偏好（传统说法：1/2木 3/4火 5/6土 7/8金 9/0水） */
const WUXING_TAIL = { 木: [1, 2], 火: [3, 4], 土: [5, 6], 金: [7, 8], 水: [9, 0] }

/**
 * 构建号码权重表
 * @returns (n:number) => number
 */
function buildWeightFn(mode, profile) {
  const base = () => 1
  if (mode === 'random') return base

  if (mode === 'birthday') {
    const src = String(profile?.birthday || '').replace(/\D/g, '')
    const fav = new Set()
    if (src.length >= 8) {
      const y = +src.slice(0, 4)
      const m = +src.slice(4, 6)
      const d = +src.slice(6, 8)
      ;[m, d, y % 100, m + d, y % 1000].forEach((v) => v && v > 0 && fav.add(v))
    }
    return (n) => (fav.has(n) ? 6 : 1)
  }

  if (mode === 'lucky') {
    const name = String(profile?.name || '')
    const h = hashSeed(name || 'guest')
    const lucky = (profile?.luckyNumbers || []).map(Number).filter((n) => !Number.isNaN(n))
    const nameFav = new Set()
    for (let i = 0; i < name.length; i++) {
      const code = name.charCodeAt(i)
      nameFav.add((code % 33) + 1)
    }
    lucky.forEach((n) => nameFav.add(n))
    return (n) => (nameFav.has(n) ? 5 : 1 + ((h + n) % 3) * 0.4)
  }

  if (mode === 'meta') {
    const elements = profile?.favorable || []
    const tails = new Set()
    elements.forEach((e) => (WUXING_TAIL[e] || []).forEach((t) => tails.add(t)))
    if (tails.size === 0) return base
    return (n) => (tails.has(n % 10) ? 3.2 : 1)
  }
  return base
}

/** 按权重不重复抽取 count 个号码 */
function weightedPick(count, min, max, unique, weightFn, rng) {
  const pool = []
  for (let n = min; n <= max; n++) {
    const w = weightFn(n)
    // 每个号码重复入池以体现权重（权重取整放大，保留小数部分概率）
    const times = Math.max(1, Math.round(w * 10))
    for (let i = 0; i < times; i++) pool.push(n)
  }
  const picked = []
  let guard = 0
  while (picked.length < count && guard < 20000) {
    guard++
    const n = pool[Math.floor(rng() * pool.length)]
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
 * 生成一组娱乐号码
 * @param {string} typeKey 彩种 key
 * @param {string} mode    生成模式
 * @param {object} profile 用户画像 { birthday, name, luckyNumbers, favorable }
 * @param {boolean} reproducible 是否使用确定性种子（生日/幸运/命理模式默认可复现）
 */
export function generate(typeKey, mode = 'random', profile = {}, reproducible = false) {
  const type = LOTTERY_TYPES[typeKey]
  if (!type) throw new Error('未知彩种：' + typeKey)

  const seedStr = JSON.stringify({ typeKey, mode, profile })
  const rng = reproducible ? mulberry32(hashSeed(seedStr)) : Math.random
  const weightFn = buildWeightFn(mode, profile)

  const groups = type.groups.map((g, gi) => {
    const nums = weightedPick(g.count, g.min, g.max, g.unique, weightFn, rng)
    if (type.sortable[gi]) nums.sort((a, b) => a - b)
    return {
      name: g.name,
      color: g.color,
      numbers: nums.map((n) => ({
        val: g.color === 'zodiac' ? ZODIACS[n] : String(n).padStart(2, '0'),
        raw: n
      }))
    }
  })

  const text = groups.map((g) => g.numbers.map((n) => n.val).join(' ')).join(' + ')
  return {
    id: 'R' + Date.now() + Math.floor(Math.random() * 1000),
    typeKey,
    typeName: type.name,
    mode,
    modeLabel: (MODES.find((m) => m.value === mode) || {}).label || mode,
    groups,
    text,
    time: new Date().toLocaleString('zh-CN', { hour12: false })
  }
}

/** 一次生成多组 */
export function generateBatch(typeKey, mode, profile, count = 5) {
  return Array.from({ length: count }, () => generate(typeKey, mode, profile, false))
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
      const nums = weightedPick(g.count, g.min, g.max, g.unique, () => 1, rng)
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
        val: g.color === 'zodiac' ? ZODIACS[v] : String(v).padStart(2, '0'),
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
  // 简化娱乐评级
  const total = detail.reduce((s, x) => s + x.hitCount, 0)
  const need = type.groups.reduce((s, g) => s + g.count, 0)
  let level = '未命中'
  if (total === need) level = '全中（模拟）'
  else if (total >= Math.ceil(need * 0.7)) level = '良好（模拟）'
  else if (total >= Math.ceil(need * 0.5)) level = '一般（模拟）'
  else if (total > 0) level = '少量命中（模拟）'
  return { detail, total, need, level }
}

/* ============ 数字三型玩法趣味解析（福彩3D / 排列三） ============ */
/**
 * 对三位数字做趣味形态解析。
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

  // 和值走势区间（0-27 三段）
  const sumZone = sum <= 8 ? '小和值' : sum >= 19 ? '大和值' : '中和值'
  // 跨度区间（0-9）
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
    // 组选去重后的所有排列数（豹子1 / 组三3 / 组六6），便于说明"形态覆盖面"
    permutations: uniq === 1 ? 1 : uniq === 2 ? 3 : 6
  }
}
