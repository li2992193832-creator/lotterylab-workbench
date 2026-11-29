/**
 * 将 DOM 导出为 PDF（图片方式，天然支持中文，无需嵌入字体）
 * jspdf + html2canvas 体积较大，改为点击时动态加载，避免拖慢首屏
 */
export async function exportPdf(dom, name = 'LotteryLab_报告') {
  if (!dom) throw new Error('导出目标不存在')
  const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
    import('jspdf'),
    import('html2canvas')
  ])
  const canvas = await html2canvas(dom, {
    scale: 2,
    useCORS: true,
    backgroundColor: getComputedStyle(document.body).backgroundColor || '#ffffff'
  })
  const img = canvas.toDataURL('image/png')
  const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' })
  const pageW = 210
  const pageH = 297
  const margin = 10
  const imgW = pageW - margin * 2
  const imgH = (canvas.height * imgW) / canvas.width

  if (imgH <= pageH - margin * 2) {
    pdf.addImage(img, 'PNG', margin, margin, imgW, imgH)
  } else {
    // 超高一页时按 A4 高度分页切片
    let rest = imgH
    let offset = 0
    while (rest > 0) {
      const sliceH = Math.min(rest, pageH - margin * 2)
      pdf.addImage(img, 'PNG', margin, margin - offset, imgW, imgH)
      rest -= sliceH
      offset += sliceH
      if (rest > 0) pdf.addPage()
    }
  }
  pdf.save(name + '.pdf')
}

/** 通用文本下载 */
function download(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export function exportTxt(lines, filename = 'LotteryLab_记录') {
  download(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }), filename + '.txt')
}

export function exportCsv(rows, filename = 'LotteryLab_记录') {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
  // BOM 让 Excel 正确识别 UTF-8
  download(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }), filename + '.csv')
}

export function exportJson(data, filename = 'LotteryLab_数据') {
  download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), filename + '.json')
}
