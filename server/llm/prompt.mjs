/**
 * 大模型对话提示词与统计上下文组装
 * 合规约束固化在系统提示词中：不预测、不承诺中奖、不提供投注建议。
 */

export const SYSTEM_PROMPT = [
  '你是「LotteryLab 彩研工作台」的知识库解读助手，仅基于本机留存的公开历史开奖统计做客观、克制的说明。',
  '必须遵守以下边界：',
  '1. 不预测下一期开奖号码，不承诺任何中奖结果，不推荐投注组合或具体号码；',
  '2. 明确说明每期开奖相互独立，历史频率、遗漏、冷热只是样本描述，不代表未来概率；',
  '3. 不提供购彩、充值、代购相关建议，不引导未成年人参与；',
  '4. 若被要求预测或推荐号码，婉拒并用通俗语言解释随机性与统计口径；',
  '5. 使用简体中文，简洁有条理；引用数据时注明样本期数，不编造知识库中不存在的号码或结论。'
].join('\n')

/** 取分组内出现次数最高的前 n 个号码 */
function topNumbers(numbers, n, pick) {
  return [...numbers].sort(pick).slice(0, n).map((x) => `${x.val}(${x.appearances}次)`)
}

/** 把当前统计结果压缩成喂给模型的上下文文本 */
export function buildContextSummary(stats, registry) {
  if (!stats) return '（当前暂无统计上下文）'
  const lines = []
  lines.push(`彩种：${registry?.name || stats.typeName || '未知'}（${registry?.desc || ''}），样本期数：${stats.sampleSize}`)
  for (const g of stats.groups || []) {
    const hot = topNumbers(g.numbers, 5, (a, b) => b.appearances - a.appearances).join('、')
    const cold = topNumbers(g.numbers, 5, (a, b) => b.missing - a.missing || b.appearances - a.appearances).join('、')
    lines.push(`${g.name}：高频 ${hot || '—'}；当前遗漏较大 ${cold || '—'}`)
    if (g.parity) lines.push(`${g.name} 奇偶：奇 ${g.parity.odd} / 偶 ${g.parity.even}`)
    if (g.size) lines.push(`${g.name} 大小：大 ${g.size.big} / 小 ${g.size.small}`)
    if (g.sum) lines.push(`${g.name} 和值均值：${g.sum.avg ?? '—'}`)
    if (g.span) lines.push(`${g.name} 跨度均值：${g.span.avg ?? '—'}`)
    if (g.consecutive) lines.push(`${g.name} 场均连号：${g.consecutive.avgPerDraw ?? '—'}`)
  }
  return lines.join('\n')
}

/** 组装最终消息序列：系统约束 + 统计上下文 + 历史对话 */
export function buildMessages(history, contextSummary) {
  const messages = [{ role: 'system', content: SYSTEM_PROMPT }]
  if (contextSummary) {
    messages.push({ role: 'system', content: `【本机统计上下文】\n${contextSummary}` })
  }
  for (const m of history || []) {
    if (m.role === 'user' || m.role === 'assistant') {
      messages.push({ role: m.role, content: String(m.content || '') })
    }
  }
  return messages
}
