// Ghi test case + kết quả theo mẫu test/Template_Testcase_v0.1.xlsx (Cover, Test case List, sheet chức năng, Test Report).
// Sheet chức năng: chèn thêm cột F "Actual Result" sau "Expected Output":
//   A ID | B Test Case Title | C PreCondition | D Test Case Description (các bước) | E Expected Output | F Actual Result | G Result | H Test date | I Note
const ExcelJS = require('exceljs')

const GROUPS = { IT: 'Kiểm thử tích hợp (Integration Test)', ST: 'Kiểm thử hệ thống (System Test)' }
const clone = (o) => JSON.parse(JSON.stringify(o || {}))
const LETTERS = 'ABCDEFGHIJ'.split('')

function cloneSheet(wb, src, name) {
  const ws = wb.addWorksheet(name)
  const model = clone(src.model)
  model.name = name
  model.id = ws.id
  ws.model = model
  return ws
}
const style = (ws, a) => clone(ws.getCell(a).style)
function rowStyles(ws, r) { return LETTERS.slice(0, 8).map((c) => style(ws, c + r)) }
/** Kiểu 8 cột A..H của template -> 9 cột A..I (cột F mới lấy kiểu cột E) */
const widen = (st) => [...st.slice(0, 5), clone(st[4]), ...st.slice(5)]
function paint(ws, r, styles, height) {
  styles.forEach((s, i) => { ws.getCell(LETTERS[i] + r).style = clone(s) })
  if (height) ws.getRow(r).height = height
}
function clearRows(ws, from, to) {
  for (let r = from; r <= to; r++) {
    const row = ws.getRow(r)
    row.eachCell({ includeEmpty: true }, (c) => { c.value = null; c.style = {} })
    row.height = undefined
  }
}

/**
 * modules: [{ sheet, name, prefix, sheetName, requirement, precondition, cases:[{sec,title,input,steps,expected,result:{ok,actual,ms}}] }]
 * meta: { project, code, docCode, tester, reviewer, date, version, environment, changeNote }
 */
async function writeWorkbook(templatePath, outPath, modules, meta) {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(templatePath)
  const tpl = wb.getWorksheet('Login')
  const dateStr = meta.date.toLocaleDateString('vi-VN')

  // ---------- Kiểu mẫu lấy từ sheet Login ----------
  const S = {
    header: widen(rowStyles(tpl, 8)),
    group: widen(rowStyles(tpl, 9)),
    sub: widen(rowStyles(tpl, 21)),
    tc: widen(rowStyles(tpl, 10)),
    legend: style(tpl, 'I2'),
  }
  S.tc.forEach((s) => { s.alignment = { ...(s.alignment || {}), wrapText: true, vertical: 'top' } })
  const merges = [...tpl.model.merges]
  const widths = tpl.columns.slice(0, 8).map((c) => c.width)

  // Dọn sheet mẫu
  clearRows(tpl, 8, Math.max(tpl.rowCount, 1014))
  for (let r = 2; r <= 6; r++) { tpl.getCell('I' + r).value = null; tpl.getCell('I' + r).style = {} }
  tpl.dataValidations.model = {}

  const sheets = modules.map((m, i) => {
    const ws = i === 0 ? tpl : cloneSheet(wb, tpl, m.sheetName)
    ws.name = m.sheetName
    if (i > 0) merges.forEach((rg) => { try { ws.mergeCells(rg) } catch { /* đã gộp */ } })
    return ws
  })

  modules.forEach((m, mi) => {
    const ws = sheets[mi]
    // Độ rộng cột: chèn F (Actual Result)
    const w = [widths[0], widths[1], widths[2], 42, 40, 40, 12, 13, 30, 10]
    w.forEach((x, i) => { ws.getColumn(i + 1).width = x })

    ws.getCell('B2').value = m.prefix
    ws.getCell('B3').value = m.requirement
    ws.getCell('B4').value = meta.tester
    // Danh sách giá trị Result (cột J, thay cho cột I của mẫu)
    ;['Passed', 'Failed', 'Untested', 'N/A'].forEach((v, i) => { const c = ws.getCell('J' + (2 + i)); c.value = v; c.style = clone(S.legend) })
    const R = (v) => `COUNTIF(G10:G1010,"${v}")`

    // Tiêu đề bảng
    const heads = ['ID', 'Test Case Title', 'PreCondition', 'Test Case Description', 'Expected Output', 'Actual Result', 'Result', 'Test date', 'Note']
    paint(ws, 8, S.header, 25)
    heads.forEach((h, i) => { ws.getCell(LETTERS[i] + 8).value = h })

    let r = 9; let n = 0; let pass = 0; let fail = 0
    for (const sec of Object.keys(GROUPS)) {
      const list = m.cases.filter((c) => c.level === sec)
      if (!list.length) continue
      paint(ws, r, S.group, 16); ws.getCell('B' + r).value = GROUPS[sec]; r++
      for (const c of list) {
        n++
        const ok = c.result.ok
        ok ? pass++ : fail++
        paint(ws, r, S.tc)
        const vals = [`[${m.prefix}-${n}]`, c.title, c.input, c.steps, c.expected, c.result.actual, ok ? 'Passed' : 'Failed', dateStr,
          `Chạy tự động trên Chrome – ${c.result.ms} ms` + (ok ? '' : ` – BUG-${m.prefix}-${n}`)]
        vals.forEach((v, i) => { ws.getCell(LETTERS[i] + r).value = v })
        const g = ws.getCell('G' + r)
        g.font = { ...(g.font || {}), bold: true, color: { argb: ok ? 'FF008000' : 'FFC00000' } }
        const lines = Math.max(...[c.title, c.input, c.steps, c.expected, c.result.actual].map((t) => String(t).split('\n').reduce((a, l) => a + Math.max(1, Math.ceil(l.length / 40)), 0)))
        ws.getRow(r).height = Math.min(300, Math.max(30, lines * 13.5))
        ws.dataValidations.add('G' + r, { type: 'list', allowBlank: true, formulae: ['$J$2:$J$5'], showErrorMessage: true })
        r++
      }
    }
    ws.getCell('A6').value = { formula: R('Passed'), result: pass }
    ws.getCell('B6').value = { formula: R('Failed'), result: fail }
    ws.getCell('C6').value = { formula: R('N/A'), result: 0 }
    ws.getCell('D6').value = { formula: R('Untested'), result: 0 }
    ws.getCell('F6').value = { formula: 'SUM(A6:D6)', result: n }
    m.counts = { pass, fail, total: n }
  })

  // ---------- Cover ----------
  const cv = wb.getWorksheet('Cover')
  cv.getCell('C4').value = meta.project
  cv.getCell('C5').value = meta.code
  cv.getCell('C6').value = meta.docCode
  cv.getCell('G4').value = meta.tester
  cv.getCell('G5').value = meta.reviewer
  cv.getCell('G6').value = dateStr
  cv.getCell('G7').value = meta.version
  cv.getCell('B12').value = dateStr
  cv.getCell('C12').value = meta.version
  cv.getCell('D12').value = 'Toàn bộ'
  cv.getCell('E12').value = 'A'
  cv.getCell('F12').value = meta.changeNote
  cv.getCell('G12').value = 'Template_Testcase_v0.1.xlsx; README.md'

  // ---------- Test case List ----------
  const tl = wb.getWorksheet('Test case List')
  tl.getCell('D3').value = meta.project
  tl.getCell('D4').value = meta.code
  tl.getCell('D5').value = meta.environment
  tl.getRow(5).height = Math.max(tl.getRow(5).height || 15, meta.environment.split('\n').length * 14)
  const tlStyle = ['B', 'C', 'D', 'E', 'F'].map((c) => style(tl, c + 9))
  modules.forEach((m, i) => {
    const r = 9 + i
    ;['B', 'C', 'D', 'E', 'F'].forEach((c, k) => { tl.getCell(c + r).style = clone(tlStyle[k]) })
    tl.getCell('B' + r).value = i + 1
    tl.getCell('C' + r).value = m.name
    tl.getCell('D' + r).value = { text: m.sheetName, hyperlink: `#'${m.sheetName}'!A1` }
    tl.getCell('E' + r).value = m.requirement
    tl.getCell('F' + r).value = m.precondition
    tl.getRow(r).height = 60
    ;['E', 'F'].forEach((c) => { tl.getCell(c + r).alignment = { wrapText: true, vertical: 'top' } })
  })

  // ---------- Test Report ----------
  const tr = wb.getWorksheet('Test Report')
  tr.getCell('C3').value = meta.project
  tr.getCell('C4').value = meta.code
  tr.getCell('C5').value = meta.docCode.replace('TestCase', 'TestReport')
  tr.getCell('H3').value = meta.tester
  tr.getCell('H4').value = meta.reviewer
  tr.getCell('H5').value = dateStr
  tr.getCell('C6').value = `Phạm vi: ${modules.map((m) => m.sheetName + ' – ' + m.name).join('; ')}. Thời gian chạy: ${meta.durationMin} phút (tự động).`
  const trStyle = ['B', 'C', 'D', 'E', 'F', 'G', 'H'].map((c) => style(tr, c + 11))
  const extra = Math.max(0, modules.length - 3)
  if (extra) tr.spliceRows(14, 0, ...Array.from({ length: extra }, () => []))
  const last = 13 + extra, sub = 14 + extra
  modules.forEach((m, i) => {
    const r = 11 + i; const s = `'${m.sheetName}'`
    ;['B', 'C', 'D', 'E', 'F', 'G', 'H'].forEach((c, k) => { tr.getCell(c + r).style = clone(trStyle[k]) })
    tr.getCell('B' + r).value = i + 1
    tr.getCell('C' + r).value = { formula: `${s}!B2`, result: m.prefix }
    tr.getCell('D' + r).value = { formula: `${s}!A6`, result: m.counts.pass }
    tr.getCell('E' + r).value = { formula: `${s}!B6`, result: m.counts.fail }
    tr.getCell('F' + r).value = { formula: `${s}!C6`, result: 0 }
    tr.getCell('G' + r).value = { formula: `${s}!D6`, result: 0 }
    tr.getCell('H' + r).value = { formula: `SUM(D${r}:G${r})`, result: m.counts.total }
  })
  const tot = modules.reduce((a, m) => ({ pass: a.pass + m.counts.pass, fail: a.fail + m.counts.fail, total: a.total + m.counts.total }), { pass: 0, fail: 0, total: 0 })
  tr.getCell('D' + sub).value = { formula: `SUM(D11:D${last})`, result: tot.pass }
  tr.getCell('E' + sub).value = { formula: `SUM(E11:E${last})`, result: tot.fail }
  tr.getCell('F' + sub).value = { formula: `SUM(F11:F${last})`, result: 0 }
  tr.getCell('G' + sub).value = { formula: `SUM(G11:G${last})`, result: 0 }
  tr.getCell('H' + sub).value = { formula: `SUM(H11:H${last})`, result: tot.total }
  tr.getCell('E' + (sub + 2)).value = { formula: `(D${sub}+E${sub})*100/(H${sub}-F${sub})`, result: 100 }
  tr.getCell('E' + (sub + 3)).value = { formula: `D${sub}*100/H${sub}`, result: tot.total ? (tot.pass * 100) / tot.total : 0 }

  const order = ['Cover', 'Test case List', ...modules.map((m) => m.sheetName), 'Test Report']
  order.forEach((name, i) => { wb.getWorksheet(name).orderNo = i })
  wb.calcProperties.fullCalcOnLoad = true
  await wb.xlsx.writeFile(outPath)
  return tot
}

module.exports = { writeWorkbook }
