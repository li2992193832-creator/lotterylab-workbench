/** 福彩官网数据源（双色球 / 福彩3D / 七乐彩） */
import { httpGetJson } from '../http.mjs'

const BASE = 'https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice'

/**
 * 拉取福彩最近若干期开奖原始记录
 * @param {string} ref 注册表 source.ref（ssq / 3d / qlc）
 * @param {number} count 拉取期数
 */
export async function fetchCwl(ref, count = 50) {
  const url = `${BASE}?name=${encodeURIComponent(ref)}&issueCount=${count}`
  const data = await httpGetJson(url, {
    Referer: 'https://www.cwl.gov.cn/',
    Origin: 'https://www.cwl.gov.cn',
    'Accept-Language': 'zh-CN,zh;q=0.9'
  })
  if (data.state !== 0) throw new Error(`福彩接口状态异常：${data.message || '未知错误'}`)
  return (data.result || []).map((item) => {
    const date = String(item.date || '').replace(/\(.*\)\s*$/, '')
    const red = String(item.red || '')
      .split(/[,，\s]+/)
      .filter(Boolean)
      .map(Number)
    const blue = item.blue === '' || item.blue == null ? null : Number(item.blue)
    return {
      issue: String(item.code || ''),
      drawDate: date,
      red,
      blue,
      raw: item
    }
  })
}
