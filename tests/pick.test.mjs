/**
 * 冷热加权选号纯函数单测（Node 原生运行，不发起网络请求）
 * 运行：node tests/pick.test.mjs
 */
import assert from 'node:assert'
import { REGISTRY_MAP } from '../shared/registry.mjs'
import {
  PICK_MODES,
  numberWeight,
  numberScore,
  buildContext,
  digitPattern,
  PATTERN_LABEL,
  weightedPick,
  buildTicket,
  buildBatch
} from '../shared/pick.mjs'

let pass = 0
let fail = 0
function ok(cond, name, extra = '') {
  if (cond) {
    pass++
    console.log(`  ✓ ${name}`)
  } else {
    fail++
    console.log(`  ✗ ${name} ${extra}`)
  }
}

// 确定性伪随机，便于重复验证
function seededRng(seed = 42) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

console.log('\n1. 权重口径')
{
  ok(PICK_MODES.length === 3, '提供热号/混合/冷号三种模式')
  const hotHigh = numberWeight({ appearances: 10, missing: 1 }, 'hot')
  const hotLow = numberWeight({ appearances: 2, missing: 8 }, 'hot')
  ok(hotHigh > hotLow, '热号模式频次越高权重越大')

  const coldHigh = numberWeight({ appearances: 2, missing: 8 }, 'cold')
  const coldLow = numberWeight({ appearances: 10, missing: 1 }, 'cold')
  ok(coldHigh > coldLow, '冷号模式遗漏越大权重越大')

  const mixed = numberWeight({ appearances: 5, missing: 3 }, 'mixed')
  ok(mixed > 1, '混合模式权重高于等权基准')
  ok(numberWeight(null, 'hot') === 1, '无统计时回落等权基准')
}

console.log('\n2. 加权抽样')
{
  const pool = Array.from({ length: 10 }, (_, i) => ({
    raw: i,
    val: String(i),
    stat: { appearances: i, missing: 10 - i }
  }))
  const unique = weightedPick(pool, 4, { unique: true, mode: 'hot', rng: seededRng() })
  ok(unique.length === 4, '不重复抽样数量正确')
  ok(new Set(unique.map((p) => p.raw)).size === 4, '不重复抽样无重复号码')
  ok(unique.every((p) => p.raw >= 0 && p.raw <= 9), '号码落在区间内')

  const repeat = weightedPick(pool, 3, { unique: false, mode: 'cold', rng: seededRng(7) })
  ok(repeat.length === 3, '可重复抽样数量正确')
}

console.log('\n3. 生成一注/多注号码')
{
  const ssq = REGISTRY_MAP.ssq
  const stats = {
    groups: [
      { numbers: Array.from({ length: 33 }, (_, i) => ({ raw: i + 1, appearances: (i * 7) % 9, missing: (i * 3) % 10 })) },
      { numbers: Array.from({ length: 16 }, (_, i) => ({ raw: i + 1, appearances: (i * 5) % 6, missing: (i * 2) % 8 })) }
    ]
  }
  const ticket = buildTicket(ssq, stats, 'mixed', seededRng())
  const red = ticket.groups[0].numbers
  const blue = ticket.groups[1].numbers
  ok(red.length === 6, '红球 6 个')
  ok(new Set(red.map((n) => n.raw)).size === 6, '红球不重复')
  ok(red.every((n) => n.raw >= 1 && n.raw <= 33), '红球在 1-33')
  ok(blue.length === 1 && blue[0].raw >= 1 && blue[0].raw <= 16, '蓝球 1 个且在 1-16')
  ok(ticket.groups[0].numbers.every((n, i, arr) => i === 0 || n.raw >= arr[i - 1].raw), '红球升序排列')
  ok(typeof ticket.text === 'string' && ticket.text.includes('+'), '号码文本可拼接')

  const pls = REGISTRY_MAP.pls
  const digit = buildTicket(pls, null, 'hot', seededRng(3))
  ok(digit.groups[0].numbers.length === 3, '数字三位型出 3 位')
  ok(digit.groups[0].numbers.every((n) => n.raw >= 0 && n.raw <= 9), '每位在 0-9')

  const batch = buildBatch(ssq, stats, 'cold', 5, seededRng(11))
  ok(batch.length === 5, '批量生成 5 注')
  ok(batch.every((t) => t.groups[0].numbers.length === 6), '批量每注红球完整')
}

console.log('\n4. 综合评分与统计上下文')
{
  const rule = REGISTRY_MAP.ssq.groups[0]
  const ctx = buildContext(rule, null)
  ok(Math.abs(ctx.tailRatio(7) - 0.1) < 1e-9, '无尾数样本时尾数热度回落均值 1/10')
  ok(Math.abs(ctx.zoneRatioAt(20) - 1 / 3) < 1e-9, '无区间样本时区间热度回落均值 1/3')
  ok(Math.abs(ctx.oddRatio - 0.5) < 1e-9, '无奇偶样本时比例回落 0.5')

  ok(numberScore(null, ctx, 'hot') === 1, '无统计号码综合评分回落等权基准')

  const hotStat = { raw: 3, appearances: 10, missing: 1, tier: 'hot', deviation: 0.03 }
  const coldStat = { raw: 2, appearances: 1, missing: 9, tier: 'cold', deviation: -0.03 }
  ok(numberScore(hotStat, ctx, 'hot') > numberScore(coldStat, ctx, 'hot'), '热号模式下高分号综合评分更高')
  ok(numberScore(coldStat, ctx, 'cold') > numberScore(hotStat, ctx, 'cold'), '冷号模式下遗漏号综合评分更高')

  // 尾数热度加成：尾数 3 在样本中出现更多
  const ctxTail = buildContext(rule, {
    tails: [{ tail: 3, count: 20 }, { tail: 2, count: 2 }],
    zones: [{ ratio: 0.4 }, { ratio: 0.3 }, { ratio: 0.3 }]
  })
  const a = numberScore({ raw: 13, appearances: 3, missing: 2, tier: 'warm' }, ctxTail, 'mixed')
  const b = numberScore({ raw: 12, appearances: 3, missing: 2, tier: 'warm' }, ctxTail, 'mixed')
  ok(a > b, '同基础分下热尾数号码评分更高')
}

console.log('\n5. 形态结构与历史对照输出')
{
  const ssq = REGISTRY_MAP.ssq
  const stats = {
    sampleSize: 50,
    groups: [
      {
        parity: { oddRatio: 0.5 },
        size: { bigRatio: 0.5 },
        zones: [{ ratio: 0.34 }, { ratio: 0.33 }, { ratio: 0.33 }],
        numbers: Array.from({ length: 33 }, (_, i) => ({ raw: i + 1, appearances: (i * 7) % 9, missing: (i * 3) % 10, tier: 'warm', deviation: 0 }))
      },
      { numbers: Array.from({ length: 16 }, (_, i) => ({ raw: i + 1, appearances: (i * 5) % 6, missing: (i * 2) % 8, tier: 'warm', deviation: 0 })) }
    ]
  }
  const ticket = buildTicket(ssq, stats, 'mixed', seededRng())
  ok(ticket.sampleSize === 50, '回写样本期数')
  const red = ticket.groups[0]
  ok(red.shape && typeof red.shape.odd === 'number' && red.shape.zones.length === 3, '主组形态结构完整')
  ok(red.shapeRef && typeof red.shapeRef.oddRatio === 'number', '形态历史对照结构完整')
  ok(red.numbers[0].meta && typeof red.numbers[0].meta.appearances === 'number', '号码携带依据 meta')

  const offline = buildTicket(ssq, null, 'hot', seededRng(5))
  ok(offline.groups[0].numbers[0].meta === null, '离线无统计时 meta 为空')
  ok(offline.groups[0].shape.odd >= 0, '离线仍可计算形态字段')
}

console.log('\n6. 形态软引导倾向（历史全奇 / 全小）')
{
  const rule = REGISTRY_MAP.ssq.groups[0]
  // 历史样本几乎全奇、全大；所有号码基础频次一致，排除频次干扰
  const stats = {
    sampleSize: 50,
    groups: [
      {
        parity: { oddRatio: 1 },
        size: { bigRatio: 0 },
        zones: [{ ratio: 0.34 }, { ratio: 0.33 }, { ratio: 0.33 }],
        numbers: Array.from({ length: 33 }, (_, i) => ({ raw: i + 1, appearances: 4, missing: 2, tier: 'warm', deviation: 0 }))
      },
      { numbers: Array.from({ length: 16 }, (_, i) => ({ raw: i + 1, appearances: 4, missing: 2, tier: 'warm', deviation: 0 })) }
    ]
  }
  let oddSum = 0
  let smallSum = 0
  const N = 20
  for (let k = 0; k < N; k++) {
    const t = buildTicket(REGISTRY_MAP.ssq, stats, 'mixed', seededRng(100 + k))
    oddSum += t.groups[0].shape.odd
    smallSum += t.groups[0].shape.small
  }
  const avgOdd = oddSum / N
  const avgSmall = smallSum / N
  ok(avgOdd > 3, `历史全奇引导下平均奇数个数偏高（${avgOdd.toFixed(2)}）`)
  ok(avgSmall > 3, `历史全小引导下平均小号个数偏高（${avgSmall.toFixed(2)}）`)

  // 三位型（可重复）不做形态引导，仍出满 3 位且不报错
  const digit = buildTicket(REGISTRY_MAP.pls, null, 'cold', seededRng(9))
  ok(digit.groups[0].numbers.length === 3, '三位型形态引导跳过且出号完整')
}

console.log('\n7. 三位型位型与重号/连号依据')
{
  ok(digitPattern([5, 5, 5]) === 'baozi', '豹子判定')
  ok(digitPattern([5, 5, 8]) === 'zu3', '组三判定')
  ok(digitPattern([5, 7, 8]) === 'zu6', '组六判定')
  ok(PATTERN_LABEL.baozi === '豹子' && PATTERN_LABEL.zu6 === '组六', '位型中文标签齐全')

  const pls = REGISTRY_MAP.pls
  const stats = {
    sampleSize: 30,
    lastDraw: [[3, 5, 7]],
    groups: [
      {
        repeat: { avgPerDraw: 0.6 },
        consecutive: { avgPerDraw: 0.4 },
        patterns: [
          { key: 'baozi', label: '豹子', count: 1, ratio: 0.0333 },
          { key: 'zu3', label: '组三', count: 9, ratio: 0.3 },
          { key: 'zu6', label: '组六', count: 20, ratio: 0.6667 }
        ],
        numbers: Array.from({ length: 10 }, (_, i) => ({ raw: i, appearances: 3, missing: 2, tier: 'warm', deviation: 0 }))
      }
    ]
  }
  const t = buildTicket(pls, stats, 'mixed', seededRng(21))
  const g = t.groups[0]
  ok(['baozi', 'zu3', 'zu6'].includes(g.shape.pattern), '本注判定出位型')
  ok(g.shape.patternLabel === PATTERN_LABEL[g.shape.pattern], '位型标签与判定一致')
  ok(g.shapeRef.patterns.length === 3, '历史位型分布透传')
  ok(g.shapeRef.repeatAvg === 0.6 && g.shapeRef.consecAvg === 0.4, '重号/连号均值透传')

  // 多注抽样：重号个数落在合理区间（对照历史均值 0.6，不做硬性概率承诺）
  let repeatSum = 0
  const N = 20
  for (let k = 0; k < N; k++) {
    const bt = buildTicket(pls, stats, 'mixed', seededRng(300 + k))
    const last = new Set([3, 5, 7])
    repeatSum += bt.groups[0].numbers.filter((n) => last.has(n.raw)).length
  }
  const avgRepeat = repeatSum / N
  ok(avgRepeat >= 0 && avgRepeat <= 2, `平均重号个数在合理区间（${avgRepeat.toFixed(2)}）`)

  const offline = buildTicket(pls, null, 'hot', seededRng(4))
  ok(offline.groups[0].numbers.length === 3, '无统计三位型仍出满 3 位')
}

console.log('\n8. 全注册表离线出号完整性')
{
  for (const reg of Object.values(REGISTRY_MAP)) {
    const ticket = buildTicket(reg, null, 'mixed', seededRng(reg.key.length * 7 + 3))
    let okTicket = true
    reg.groups.forEach((rule, gi) => {
      const nums = ticket.groups[gi].numbers
      if (nums.length !== rule.count) okTicket = false
      for (const n of nums) {
        if (!Number.isInteger(n.raw) || n.raw < rule.min || n.raw > rule.max) okTicket = false
      }
    })
    ok(okTicket, `${reg.name} 离线出号注数完整且号码在域内`)
  }
}

console.log(`\n──────────────────────────────────────────────`)
console.log(`结果：${pass} 通过 / ${fail} 失败`)
process.exit(fail ? 1 : 0)
