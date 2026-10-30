// Ghi test case + kết quả vào bản sao của Template_testcase.xlsx (giữ nguyên định dạng template).
const ExcelJS = require('exceljs')

const SECTIONS = {
  '1.1': '1.1. Kiểm tra chức năng (Function Test)',
  '1.2': '1.2. Kiểm tra xác thực (Validation Test)',
  '1.3': '1.3. Kiểm tra giao diện (GUI Test)',
  '1.4': '1.4. Kiểm tra bảo mật (Security Test)',
  '1.5': '1.5. Kiểm tra hiệu năng (Performance Test)',
  '1.6': '1.6. Kiểm tra dữ liệu (Data Test)',
}
const COLS = 'ABCDEFGHIJKLMNOP'.split('')
const clone = (o) => JSON.parse(JSON.stringify(o || {}))

/** Nhân bản sheet (đã dọn sạch phần dữ liệu) bằng cách sao chép model. */
function cloneSheet(wb, src, name) {
  const ws = wb.addWorksheet(name)
  const model = clone(src.model)
  model.name = name
  model.id = ws.id
  ws.model = model
  return ws
}

/** Xóa toàn bộ dòng từ `from` trở đi (giá trị + định dạng). */
function clearFrom(ws, from) {
  for (let r = from; r <= Math.max(ws.rowCount, from + 50); r++) {
    const row = ws.getRow(r)
    row.eachCell({ includeEmpty: true }, (c) => { c.value = null; c.style = {} })
    row.height = undefined
  }
}

function captureRow(ws, r) {
  const row = ws.getRow(r)
  return { height: row.height, styles: COLS.map((c) => clone(ws.getCell(`${c}${r}`).style)) }
}
function applyRow(ws, r, cap) {
  COLS.forEach((c, i) => { ws.getCell(`${c}${r}`).style = clone(cap.styles[i]) })
}

/**
 * modules: [{ sheet, name, prefix, cases:[{sec,title,input,steps,expected, result:{ok,actual,ms}}] }]
 * meta: { tester, date, durationMin, environment }
 */
async function writeWorkbook(templatePath, outPath, modules, meta) {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(templatePath)
  const base = wb.getWorksheet('1. <TÊN TC 1>')
  const extra = wb.getWorksheet('2. <TÊN TC 2>')

  // Lấy định dạng mẫu: dòng nhóm (14), dòng test case (15), dòng "Thêm mới trước dòng này" (40)
  const capSection = captureRow(base, 14)
  const capCase = captureRow(base, 15)
  const capEnd = captureRow(base, 40)
  for (const cap of [capCase]) cap.styles.forEach((s) => { s.alignment = { ...(s.alignment || {}), wrapText: true, vertical: 'top' } })

  clearFrom(base, 14)
  if (extra) wb.removeWorksheet(extra.id)

  const sheets = modules.map((m, i) => (i === 0 ? Object.assign(base, { name: m.sheet }) : cloneSheet(wb, base, m.sheet)))

  modules.forEach((m, mi) => {
    const ws = sheets[mi]
    ws.name = m.sheet
    ws.getCell('D2').value = m.name
    ws.getCell('D3').value = m.prefix
    ws.getCell('D4').value = meta.tester
    ws.getCell('D5').value = ''

    let r = 14
    let n = 0
    const counts = { pass: 0, fail: 0 }
    for (const sec of Object.keys(SECTIONS)) {
      const list = m.cases.filter((c) => c.sec === sec)
      if (!list.length) continue
      applyRow(ws, r, capSection)
      ws.getCell(`A${r}`).value = SECTIONS[sec]
      r++
      for (const c of list) {
        n++
        applyRow(ws, r, capCase)
        const res = c.result
        const status = res.ok ? 'Pass' : 'Fail'
        res.ok ? counts.pass++ : counts.fail++
        ws.getCell(`A${r}`).value = { formula: `IF(AND(E${r}="",E${r}=""),"",$D$3&"_"&ROW()-12-COUNTBLANK($E$12:E${r}))`, result: `${m.prefix}_${n}` }
        ws.getCell(`B${r}`).value = c.title
        ws.getCell(`C${r}`).value = c.input
        ws.getCell(`D${r}`).value = c.steps
        ws.getCell(`E${r}`).value = c.expected
        ws.getCell(`F${r}`).value = status // Chrome – Lần 1 (chạy tự động)
        ws.getCell(`L${r}`).value = { formula: `IF(COUNTA(F${r}:K${r})=0,"",IF(COUNTIF(F${r}:K${r},"Fail")>0,"Fail",IF(COUNTIF(F${r}:K${r},"PE")>0,"PE","Pass")))`, result: status }
        ws.getCell(`M${r}`).value = res.ok ? '' : `BUG-${m.prefix}-${n}`
        ws.getCell(`N${r}`).value = `Thực tế: ${res.actual}${res.ms != null ? ` (${res.ms} ms)` : ''}`
        ws.getCell(`O${r}`).value = { formula: `IF(COUNTA(F${r}:K${r})=0,"",COUNTIF(F${r}:K${r},"Fail"))`, result: res.ok ? 0 : 1 }
        ws.getCell(`P${r}`).value = { formula: `IF(COUNTA(F${r}:K${r})=0,"",COUNTIF(F${r}:K${r},"PE"))`, result: 0 }
        const lines = Math.max(...[c.input, c.steps, c.expected, ws.getCell(`N${r}`).value].map((t) => Math.ceil(String(t).length / 38) + String(t).split('\n').length - 1))
        ws.getRow(r).height = Math.min(220, Math.max(30, lines * 15))
        r++
      }
    }
    applyRow(ws, r, capEnd)
    ws.getCell(`A${r}`).value = 'Thêm mới trước dòng này'

    // Giá trị tính sẵn cho phần tổng hợp đầu sheet (Excel sẽ tự tính lại khi mở)
    ws.getCell('D6').value = { formula: 'COUNTIF($L$14:$L$583,"Pass")', result: counts.pass }
    ws.getCell('D7').value = { formula: 'COUNTIF($L$14:$L$583,"Fail")', result: counts.fail }
    ws.getCell('D8').value = { formula: 'COUNTIF($L$14:$L$583,"PE")', result: 0 }
    ws.getCell('D9').value = { formula: 'D10-D6-D7-D8', result: 0 }
    ws.getCell('D10').value = { formula: 'COUNTA($E$14:$E$583)', result: n }
    m.counts = { ...counts, total: n }
  })

  // ---------- A. Test Plan ----------
  const plan = wb.getWorksheet('A. Test Plan')
  plan.getCell('E8').value = meta.environment
  const scope = [...modules]
  const capScope = captureRow(plan, 12)
  // Chèn thêm dòng cho đủ số module (template có sẵn 3 dòng 12–14)
  const add = Math.max(0, scope.length - 3)
  if (add) {
    plan.spliceRows(15, 0, ...Array.from({ length: add }, () => []))
    for (let i = 0; i < add; i++) applyRow(plan, 15 + i, capScope)
  }
  scope.forEach((m, i) => {
    const r = 12 + i
    plan.getCell(`C${r}`).value = i + 1
    plan.getCell(`D${r}`).value = m.prefix
    plan.getCell(`E${r}`).value = m.name
    plan.getCell(`F${r}`).value = m.est
    plan.getCell(`G${r}`).value = m.impact
  })
  const totalRow = 16 + add
  plan.getCell(`E${totalRow}`).value = { formula: `COUNTA(E12:E${totalRow - 1})`, result: scope.length }
  plan.getCell(`F${totalRow}`).value = { formula: `SUM(F12:F${totalRow - 1})`, result: scope.reduce((a, m) => a + (m.est || 0), 0) }
  const staffRow = 21 + add
  plan.getCell(`D${staffRow}`).value = meta.tester
  plan.getCell(`E${staffRow}`).value = scope.reduce((a, m) => a + (m.est || 0), 0)
  plan.getCell(`D${25 + add}`).value = { formula: `COUNTA(D${21 + add}:D${24 + add})`, result: 1 }
  plan.getCell(`E${25 + add}`).value = { formula: `SUM(E${21 + add}:E${24 + add})`, result: scope.reduce((a, m) => a + (m.est || 0), 0) }

  // ---------- B. Test Report ----------
  const rep = wb.getWorksheet('B. Test Report')
  const capRep = captureRow(rep, 10)
  rep.getCell('G5').value = meta.tester
  rep.getCell('G6').value = meta.date
  modules.forEach((m, i) => {
    const r = 10 + i
    applyRow(rep, r, capRep)
    const s = `'${m.sheet}'`
    const c = m.counts
    rep.getCell(`C${r}`).value = i + 1
    rep.getCell(`D${r}`).value = m.sheet
    rep.getCell(`E${r}`).value = { formula: `${s}!D6`, result: c.pass }
    rep.getCell(`F${r}`).value = { formula: `${s}!D7`, result: c.fail }
    rep.getCell(`G${r}`).value = { formula: `${s}!D9`, result: 0 }
    rep.getCell(`H${r}`).value = { formula: `${s}!D10`, result: c.total }
    rep.getCell(`I${r}`).value = { formula: `E${r}/H${r}`, result: c.total ? c.pass / c.total : 0 }
    rep.getCell(`J${r}`).value = { formula: `IF(AND(G${r}=0,F${r}=0),"Pass","Fail")`, result: c.fail ? 'Fail' : 'Pass' }
    rep.getCell(`K${r}`).value = m.reportNote
    rep.getCell(`L${r}`).value = ''
  })
  const tot = modules.reduce((a, m) => ({ pass: a.pass + m.counts.pass, fail: a.fail + m.counts.fail, total: a.total + m.counts.total }), { pass: 0, fail: 0, total: 0 })
  rep.getCell('E22').value = { formula: 'SUM(E10:E21)', result: tot.pass }
  rep.getCell('F22').value = { formula: 'SUM(F10:F21)', result: tot.fail }
  rep.getCell('G22').value = { formula: 'SUM(G10:G21)', result: 0 }
  rep.getCell('H22').value = { formula: 'SUM(H10:H21)', result: tot.total }
  rep.getCell('I22').value = { formula: 'SUM(I10:I21)/COUNT(I10:I21)', result: modules.reduce((a, m) => a + m.counts.pass / m.counts.total, 0) / modules.length }
  rep.getCell('G27').value = `${meta.durationMin} phút (chạy tự động)`

  // Thứ tự sheet: Hướng dẫn, Test Plan, Test Report, rồi các sheet test case
  const order = ['Hướng dẫn chung', 'A. Test Plan', 'B. Test Report', ...modules.map((m) => m.sheet)]
  order.forEach((name, i) => { wb.getWorksheet(name).orderNo = i })
  wb.calcProperties.fullCalcOnLoad = true
  await wb.xlsx.writeFile(outPath)
  return tot
}

module.exports = { writeWorkbook }
