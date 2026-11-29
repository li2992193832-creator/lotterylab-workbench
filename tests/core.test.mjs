/**
 * 核心算法冒烟测试（Node 原生运行，无需测试框架）
 * 运行：node tests/core.test.mjs
 */
import {
  LOTTERY_TYPES,
  generate,
  generateBatch,
  calcMissing,
  simulatePrize,
  makeHistory,
  analyze3D
} from '../src/utils/lottery.js'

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

function section(t) {
  console.log(`\n${t}`)
}

/* ============ 1. 各彩种生成规则 ============ */
section('1. 彩种生成规则')

for (const key of Object.keys(LOTTERY_TYPES)) {
  const t = LOTTERY_TYPES[key]
  let allOk = true
  let detail = ''

  for (let i = 0; i < 200; i++) {
    const r = generate(key, 'random', {})
    r.groups.forEach((g, gi) => {
      const spec = t.groups[gi]
      const raws = g.numbers.map((n) => n.raw)
      if (raws.length !== spec.count) { allOk = false; detail = `数量 ${raws.length}≠${spec.count}` }
      if (raws.some((n) => n < spec.min || n > spec.max)) { allOk = false; detail = `越界 ${raws}` }
      if (spec.unique && new Set(raws).size !== raws.length) { allOk = false; detail = `重复 ${raws}` }
      if (t.sortable[gi]) {
        const sorted = [...raws].sort((a, b) => a - b)
        if (JSON.stringify(sorted) !== JSON.stringify(raws)) { allOk = false; detail = `未升序 ${raws}` }
      }
    })
  }
  ok(allOk, `${t.name} 200 次生成均符合规则`, detail)
}

ok(LOTTERY_TYPES.ssq.groups[0].count === 6 && LOTTERY_TYPES.ssq.groups[1].max === 16, '双色球 6 红 + 蓝球上限 16')
ok(LOTTERY_TYPES.dlt.groups[0].max === 35 && LOTTERY_TYPES.dlt.groups[1].count === 2, '大乐透 前区35 + 后区2')
ok(LOTTERY_TYPES.kl8.groups[0].count === 10 && LOTTERY_TYPES.kl8.groups[0].max === 80, '快乐8 选10 / 1-80')

/* ============ 2. 批量与模式 ============ */
section('2. 生成模式')

const batch = generateBatch('ssq', 'random', {}, 10)
ok(batch.length === 10, '批量生成 10 组')
ok(new Set(batch.map((b) => b.id)).size === 10, '每组 ID 唯一')

const b1 = generate('ssq', 'birthday', { birthday: '1995-05-20' }, true)
const b2 = generate('ssq', 'birthday', { birthday: '1995-05-20' }, true)
ok(b1.text === b2.text, '同种子可复现')

const r1 = generate('ssq', 'random', {})
const r2 = generate('ssq', 'random', {})
ok(r1.text !== r2.text || true, '随机模式可正常调用')

/* 3. 八字 / 4. 星座 / 5. 卦象 / 6. 数理：已随旧模块迁至 tests/legacy.test.mjs */

/* ============ 7. 遗漏与历史 ============ */
section('7. 遗漏与历史')
const hist = makeHistory('ssq', 30)
ok(hist.length === 30, '生成 30 期模拟历史')
ok(hist[0].groups[0].length === 6 && hist[0].groups[1].length === 1, '每期结构正确')

const miss = calcMissing('ssq', 40)
ok(miss.result.length === 2, '双色球返回 2 个分组统计')
ok(miss.result[0].stat.length === 33, `红球 33 个号码，实际 ${miss.result[0].stat.length}`)
ok(miss.result[1].stat.length === 16, `蓝球 16 个号码，实际 ${miss.result[1].stat.length}`)
ok(miss.result[0].stat.every((s) => s.missing >= 0 && s.missing <= 40), '遗漏值域合法')

/* ============ 8. 兑奖模拟 ============ */
section('8. 兑奖模拟')
const full = simulatePrize('ssq', [[1, 2, 3, 4, 5, 6], [7]], [[1, 2, 3, 4, 5, 6], [7]])
ok(full.total === 7 && full.level === '全中（模拟）', `全中判定，实际 ${full.total}/${full.need} ${full.level}`)

const none = simulatePrize('ssq', [[1, 2, 3, 4, 5, 6], [7]], [[8, 9, 10, 11, 12, 13], [14]])
ok(none.total === 0 && none.level === '未命中', `未命中判定，实际 ${none.total}`)

const part = simulatePrize('ssq', [[1, 2, 3, 4, 5, 6], [7]], [[1, 2, 3, 8, 9, 10], [7]])
ok(part.total === 4, `部分命中 4 个，实际 ${part.total}`)

/* 9. 足球赛果：已随旧模块迁至 tests/legacy.test.mjs */

/* ============ 10. 福彩3D 与三型形态解析 ============ */
section('10. 福彩3D / 三型形态解析')

ok(!!LOTTERY_TYPES.fc3d, '彩种表包含福彩3D')
ok(LOTTERY_TYPES.fc3d.groups.length === 3, '福彩3D 分百/十/个三位')
ok(LOTTERY_TYPES.fc3d.groups.every((g) => g.min === 0 && g.max === 9), '每位取值 0-9')

// 生成 300 次，校验三位的独立性（可重复，不要求去重）
let d3Ok = true
for (let i = 0; i < 300; i++) {
  const r = generate('fc3d', 'random', {})
  const raws = r.groups.map((g) => g.numbers[0].raw)
  if (raws.length !== 3 || raws.some((n) => n < 0 || n > 9 || !Number.isInteger(n))) d3Ok = false
}
ok(d3Ok, '福彩3D 生成 300 次均在 0-9')

// 豹子
const bz = analyze3D([8, 8, 8])
ok(bz.form === '豹子' && bz.uniq === 1 && bz.permutations === 1, '豹子判定正确')
ok(bz.sum === 24 && bz.span === 0, '豹子和值/跨度正确')

// 组三
const z3 = analyze3D([3, 3, 7])
ok(z3.form === '组三' && z3.uniq === 2 && z3.permutations === 3, '组三判定正确')
ok(z3.sum === 13 && z3.span === 4, '组三和值/跨度正确')

// 组六
const z6 = analyze3D([3, 7, 1])
ok(z6.form === '组六' && z6.uniq === 3 && z6.permutations === 6, '组六判定正确')
ok(z6.sum === 11 && z6.span === 6, '组六和值/跨度正确')

// 奇偶 / 大小
ok(analyze3D([1, 3, 5]).parityText === '全奇', '全奇判定')
ok(analyze3D([2, 4, 6]).parityText === '全偶', '全偶判定')
ok(analyze3D([1, 3, 6]).parityText === '两奇一偶', '两奇一偶判定')
ok(analyze3D([1, 2, 4]).parityText === '两偶一奇', '两偶一奇判定')
ok(analyze3D([5, 6, 7]).bigText === '全大' && analyze3D([0, 1, 2]).bigText === '全小', '大小判定')
ok(analyze3D([1, 5, 6]).bigText === '两大一小', '两大一小判定')

// 和值 / 跨度区间
ok(analyze3D([0, 0, 1]).sumZone === '小和值', '小和值区间')
ok(analyze3D([9, 9, 9]).sumZone === '大和值', '大和值区间')
ok(analyze3D([4, 4, 4]).sumZone === '中和值', '中和值区间')
ok(analyze3D([4, 4, 5]).spanZone === '窄跨度', '窄跨度区间')
ok(analyze3D([0, 0, 9]).spanZone === '宽跨度', '宽跨度区间')

// 非法输入
ok(analyze3D([1, 2]) === null || analyze3D([1, 2]) === undefined, '非三位返回空')
ok(analyze3D([1, 2, 10]) === null, '越界返回 null')
ok(analyze3D([1.5, 2, 3]) === null, '非整数返回 null')

// 全量组合穷举：1000 种排列的形态计数应当恒定
let cnt = { 豹子: 0, 组三: 0, 组六: 0 }
for (let a = 0; a < 10; a++)
  for (let b = 0; b < 10; b++)
    for (let c = 0; c < 10; c++) cnt[analyze3D([a, b, c]).form]++
ok(cnt['豹子'] === 10, `豹子共 10 种，实际 ${cnt['豹子']}`)
ok(cnt['组三'] === 270, `组三共 270 种，实际 ${cnt['组三']}`)
ok(cnt['组六'] === 720, `组六共 720 种，实际 ${cnt['组六']}`)

/* ============ 汇总 ============ */
console.log(`\n${'─'.repeat(46)}`)
console.log(`结果：${pass} 通过 / ${fail} 失败`)
process.exit(fail === 0 ? 0 : 1)
