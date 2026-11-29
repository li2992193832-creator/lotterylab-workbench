/**
 * 分析引擎 + 知识库入库幂等性冒烟测试（Node 原生运行，无需测试框架）
 * 运行：node tests/analyzer.test.mjs
 */
import assert from 'node:assert'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { REGISTRY, getType } from '../shared/registry.mjs'
import { analyzeType, windowDraws } from '../server/analyzer.mjs'
import { digitPattern } from '../shared/pick.mjs'
import { parsePlwHtml } from '../server/sources/plw.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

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

/* ---------- 合成确定性开奖样本（日期随期号单调递增） ---------- */
function makeDraws(typeKey, N) {
  const reg = getType(typeKey)
  const draws = []
  for (let i = 0; i < N; i++) {
    const groups = reg.groups.map((g) => {
      const arr = []
      let k = 0
      while (arr.length < g.count && k < 500) {
        const v = (((i * (g.count + 3) + k * 7) % (g.max - g.min + 1)) + g.min)
        k++
        if (g.unique && arr.includes(v)) continue
        arr.push(v)
      }
      return g.sortable ? arr.sort((a, b) => a - b) : arr
    })
    const d = new Date(2026, 0, 1 + i)
    draws.push({
      issue: String(2026001 + i),
      drawDate: d.toISOString().slice(0, 10),
      groups
    })
  }
  return draws
}

console.log('\n1. 分析引擎样本口径')
for (const reg of REGISTRY) {
  const N = 30
  const draws = makeDraws(reg.key, N)
  const stats = analyzeType(reg, draws)

  ok(stats.sampleSize === N, `${reg.name} 样本数 = ${N}`)
  ok(stats.groups.length === reg.groups.length, `${reg.name} 分组数匹配`)

  stats.groups.forEach((g, gi) => {
    const rule = reg.groups[gi]
    ok(g.numbers.length === rule.max - rule.min + 1, `${reg.name}/${g.name} 号码域完整`)
    const totalAppear = g.numbers.reduce((s, n) => s + n.appearances, 0)
    ok(totalAppear === N * rule.count, `${reg.name}/${g.name} 出现次数合计 = 期数×注数`, `实际 ${totalAppear}`)
    const parityTotal = g.parity.odd + g.parity.even
    ok(parityTotal === totalAppear, `${reg.name}/${g.name} 奇偶合计闭合`)
    const zoneTotal = g.zones.reduce((s, z) => s + z.count, 0)
    ok(zoneTotal === totalAppear, `${reg.name}/${g.name} 区间合计闭合`)
    const expectedTheo = rule.unique ? rule.count / (rule.max - rule.min + 1) : 1 / 10
    ok(
      Math.abs(Number(g.numbers[0].theoreticalRate.toFixed(4)) - Number(expectedTheo.toFixed(4))) < 1e-9,
      `${reg.name}/${g.name} 理论概率口径正确`
    )
  })

  // 最新一期出现的号码当前遗漏应为 0
  const latest = draws[draws.length - 1]
  stats.groups.forEach((g, gi) => {
    for (const v of latest.groups[gi]) {
      const cell = g.numbers.find((n) => n.raw === v)
      ok(cell && cell.missing === 0, `${reg.name}/${g.name} 最新期号码 ${v} 遗漏为 0`)
    }
  })
}

console.log('\n2. 空样本与窗口截断')
const empty = analyzeType(getType('ssq'), [])
ok(empty.sampleSize === 0, '空样本不崩溃，sampleSize=0')
ok(empty.groups.every((g) => g.numbers.every((n) => n.appearances === 0)), '空样本频次全 0')

const draws = makeDraws('ssq', 50)
const win = windowDraws(draws, 20)
ok(win.length === 20, '窗口截断为最近 20 期')
ok(win[win.length - 1].issue === draws[draws.length - 1].issue, '窗口保留最新一期')

/* ---------- 入库幂等性（临时库） ---------- */
console.log('\n3. SQLite 入库幂等性')
const tmpDb = path.join(__dirname, 'tmp-kb-test.db')
fs.rmSync(tmpDb, { force: true })
process.env.XC_DB_PATH = tmpDb
const { upsertDraw, listAllDraws, clearType, closeDb } = await import('../server/db.mjs')

const rec = {
  typeKey: 'ssq',
  issue: '2026001',
  drawDate: '2026-11-26',
  groups: [[1, 5, 12, 20, 27, 33], [5]],
  source: 'test',
  raw: { foo: 1 }
}
const r1 = upsertDraw(rec)
const r2 = upsertDraw(rec)
ok(r1.inserted === true, '首次写入插入')
ok(r2.inserted === false, '重复写入被幂等跳过')
const all = listAllDraws('ssq')
ok(all.length === 1, '库内仅 1 期记录', `实际 ${all.length}`)
ok(all[0].groups[0].length === 6, '分组号码正确回读')
clearType('ssq')
closeDb()
for (const suffix of ['', '-wal', '-shm']) {
  fs.rmSync(tmpDb + suffix, { force: true })
}

console.log('\n4. 三位型位型分布与上期号码透出')
{
  ok(digitPattern([1, 1, 1]) === 'baozi', '全同判为豹子')
  ok(digitPattern([1, 1, 2]) === 'zu3', '两同判为组三')
  ok(digitPattern([1, 2, 3]) === 'zu6', '互不相同判为组六')

  const pls = getType('pls')
  const draws3 = [
    { issue: '1', drawDate: '2026-11-26', groups: [[1, 1, 1]] },
    { issue: '2', drawDate: '2026-11-27', groups: [[1, 1, 2]] },
    { issue: '3', drawDate: '2026-11-28', groups: [[1, 2, 3]] }
  ]
  const stats = analyzeType(pls, draws3)
  const pat = stats.groups[0].patterns
  ok(Array.isArray(pat) && pat.length === 3, '位型三类齐全')
  const byKey = Object.fromEntries(pat.map((p) => [p.key, p]))
  ok(byKey.baozi.count === 1 && byKey.zu3.count === 1 && byKey.zu6.count === 1, '三类各 1 期')
  ok(Math.abs(byKey.zu6.ratio - 1 / 3) < 1e-3, '组六占比约 1/3')
  ok(JSON.stringify(stats.lastDraw) === JSON.stringify([[1, 2, 3]]), '透出最近一期号码')

  const ssqStats = analyzeType(getType('ssq'), makeDraws('ssq', 20))
  ok(ssqStats.groups[0].patterns === null, '非三位型不输出位型分布')
}

console.log('\n5. 新增彩种规则与排列五 HTML 解析')
{
  const qxc = getType('qxc')
  ok(!!qxc && qxc.source.provider === 'sporttery' && qxc.source.ref === '04', '7星彩 注册体表彩 04')
  ok(qxc.groups.length === 2 && qxc.groups[0].count === 6 && qxc.groups[1].min === 0 && qxc.groups[1].max === 14, '7星彩 前区6位 + 特别号0-14')

  const kl8 = getType('kl8')
  ok(!!kl8 && kl8.source.provider === 'cwl' && kl8.source.ref === 'kl8', '快乐8 注册表福彩 kl8')
  ok(kl8.groups[0].min === 1 && kl8.groups[0].max === 80 && kl8.groups[0].count === 20 && kl8.groups[0].unique, '快乐8 1-80 选20 不重复')

  const plw = getType('plw')
  ok(!!plw && plw.source.provider === 'sporttery-html' && plw.groups[0].count === 5, '排列五 备选源 5 位数字')

  // 注册表全部彩种规则自洽：号码域、注数、分组结构合法
  for (const reg of REGISTRY) {
    let ruleOk = reg.groups.length > 0
    for (const g of reg.groups) {
      if (!(g.min <= g.max && g.count > 0 && g.max - g.min + 1 >= 1)) ruleOk = false
    }
    ok(ruleOk, `${reg.name} 规则域合法`)
  }

  const html = `
    <table>
      <tr><td>发布日期</td><td>期号</td><td>开奖号码</td><td>详细</td></tr>
      <tr><td>2026-11-28</td><td>26318</td><td>5 0 4 0 8</td><td>详细</td></tr>
      <tr><td>2026-11-27</td><td>26317</td><td>5 5 3 4 8</td><td>详细</td></tr>
      <tr><td>2026-11-26</td><td>26316</td><td>1 4 0 0 99</td><td>详细</td></tr>
    </table>`
  const rows = parsePlwHtml(html)
  ok(rows.length === 2, '表头与非法行被剔除，解析 2 期', `实际 ${rows.length}`)
  ok(rows[0].issue === '26318' && rows[0].drawDate === '2026-11-28' && rows[0].numbers.join(' ') === '5 0 4 0 8', '排列五首行字段解析正确')
  ok(rows[1].numbers.length === 5 && rows[1].numbers.every((n) => Number.isInteger(n) && n >= 0 && n <= 9), '排列五号码域 0-9')
}

console.log(`\n结果：${pass} 通过 / ${fail} 失败`)
process.exit(fail > 0 ? 1 : 0)
