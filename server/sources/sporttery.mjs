/** 体彩官网数据源（大乐透 / 排列三） */
import { httpGetJson } from '../http.mjs'

const BASE = 'https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry'

/**
 * 拉取体彩最近若干期开奖原始记录
 * @param {string} gameNo 注册表 source.ref（85 大乐透 / 35 排列三）
 * @param {number} count 拉取期数
 */
export async function fetchSporttery(gameNo, count = 50) {
  const url = `${BASE}?gameNo=${gameNo}&provinceId=0&pageSize=${count}&isVerify=1&pageNo=1`
  const data = await httpGetJson(url, {
    Referer: 'https://www.sporttery.cn/',
    Origin: 'https://www.sporttery.cn',
    'Accept-Language': 'zh-CN,zh;q=0.9'
  })
  if (!data.success) throw new Error(`体彩接口状态异常：${data.errorMessage || '未知错误'}`)
  const list = data.value?.list || []
  return list.map((item) => {
    const numbers = String(item.lotteryDrawResult || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map(Number)
    return {
      issue: String(item.lotteryDrawNum || ''),
      drawDate: item.lotteryDrawTime || '',
      numbers,
      raw: item
    }
  })
}
