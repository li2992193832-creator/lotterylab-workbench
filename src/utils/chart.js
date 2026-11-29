/**
 * ECharts 按需引入封装（显著减小打包体积）
 */
import * as echarts from 'echarts/core'
import { LineChart, BarChart, PieChart } from 'echarts/charts'
import {
  GridComponent, TooltipComponent, LegendComponent,
  TitleComponent, DataZoomComponent, MarkLineComponent
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([
  LineChart, BarChart, PieChart,
  GridComponent, TooltipComponent, LegendComponent,
  TitleComponent, DataZoomComponent, MarkLineComponent,
  CanvasRenderer
])

export default echarts

/** 依据当前明暗主题返回图表配色 */
export function chartPalette(isDark) {
  return {
    text: isDark ? '#eef2f8' : '#1b2333',
    sub: isDark ? '#9aa7bd' : '#5d6b85',
    line: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(27,35,51,0.08)',
    gold: '#2b6ef2',
    blue: '#2b6ef2',
    red: '#e5484d',
    green: '#22c55e'
  }
}
