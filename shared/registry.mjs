/**
 * 彩种规则与数据源注册表（前后端共享契约）
 *
 * 合规说明：本注册表仅描述公开开奖信息的玩法规则与统计口径。
 * 历史开奖为公开信息统计；每期开奖相互独立，历史频率不代表未来概率；
 * 本工具不销售、不代购彩票，不提供中奖承诺或购彩建议。
 */

/**
 * @typedef {Object} GroupRule
 * @property {string} name      分组名（如 红球 / 前区）
 * @property {string} color     前端球色 red/blue/gold/zodiac
 * @property {number} min       号码下限（含）
 * @property {number} max       号码上限（含）
 * @property {number} count     注数
 * @property {boolean} unique   是否不重复
 * @property {boolean} sortable 展示是否升序
 * @property {boolean} digit    是否为数字三位型（每位 0-9，可重复）
 */

/** @type {Array<{key:string,name:string,desc:string,source:{provider:string,ref:string},groups:GroupRule[]}>} */
export const REGISTRY = [
  {
    key: 'ssq',
    name: '双色球',
    desc: '红球 33 选 6 · 蓝球 16 选 1',
    source: { provider: 'cwl', ref: 'ssq' },
    groups: [
      { name: '红球', color: 'red', min: 1, max: 33, count: 6, unique: true, sortable: true },
      { name: '蓝球', color: 'blue', min: 1, max: 16, count: 1, unique: true, sortable: false }
    ]
  },
  {
    key: 'dlt',
    name: '大乐透',
    desc: '前区 35 选 5 · 后区 12 选 2',
    source: { provider: 'sporttery', ref: '85' },
    groups: [
      { name: '前区', color: 'red', min: 1, max: 35, count: 5, unique: true, sortable: true },
      { name: '后区', color: 'blue', min: 1, max: 12, count: 2, unique: true, sortable: true }
    ]
  },
  {
    key: 'fc3d',
    name: '福彩3D',
    desc: '百位 / 十位 / 个位 · 每位 0-9',
    source: { provider: 'cwl', ref: '3d' },
    groups: [
      { name: '号码', color: 'gold', min: 0, max: 9, count: 3, unique: false, sortable: false, digit: true }
    ]
  },
  {
    key: 'pls',
    name: '排列三',
    desc: '百位 / 十位 / 个位 · 每位 0-9',
    source: { provider: 'sporttery', ref: '35' },
    groups: [
      { name: '号码', color: 'gold', min: 0, max: 9, count: 3, unique: false, sortable: false, digit: true }
    ]
  },
  {
    key: 'qlc',
    name: '七乐彩',
    desc: '基本号 30 选 7 · 特别号 1 个',
    source: { provider: 'cwl', ref: 'qlc' },
    groups: [
      { name: '基本号', color: 'red', min: 1, max: 30, count: 7, unique: true, sortable: true },
      { name: '特别号', color: 'blue', min: 1, max: 30, count: 1, unique: true, sortable: false }
    ]
  },
  {
    key: 'qxc',
    name: '7星彩',
    desc: '前六位 0-9（可重复）· 特别号 0-14',
    source: { provider: 'sporttery', ref: '04' },
    groups: [
      { name: '前区', color: 'gold', min: 0, max: 9, count: 6, unique: false, sortable: false },
      { name: '特别号', color: 'blue', min: 0, max: 14, count: 1, unique: true, sortable: false }
    ]
  },
  {
    key: 'kl8',
    name: '快乐8',
    desc: '1-80 开出 20 个号码',
    source: { provider: 'cwl', ref: 'kl8' },
    groups: [
      { name: '号码', color: 'red', min: 1, max: 80, count: 20, unique: true, sortable: true }
    ]
  },
  {
    key: 'plw',
    name: '排列五',
    desc: '五位数字 · 每位 0-9（可重复）',
    source: { provider: 'sporttery-html', ref: 'plw' },
    groups: [
      { name: '号码', color: 'gold', min: 0, max: 9, count: 5, unique: false, sortable: false }
    ]
  }
]

export const REGISTRY_MAP = Object.fromEntries(REGISTRY.map((t) => [t.key, t]))

/** 数据源展示名 */
export const SOURCE_LABEL = {
  cwl: '中国福彩官网（cwl.gov.cn）',
  sporttery: '中国体彩网（sporttery.cn）',
  'sporttery-html': '省级体彩站历史开奖（第三方页面备选）'
}

/** 按 key 取注册表项，未知返回 null */
export function getType(key) {
  return REGISTRY_MAP[key] || null
}
