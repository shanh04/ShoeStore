/**
 * Bộ test KIỂM THỬ TÍCH HỢP + KIỂM THỬ HỆ THỐNG cho ShoeStore.
 * Ghi kết quả ra FILE MỚI (không ghi đè Testcase_ShoeStore.xlsx), dùng mẫu Template_Testcase_v0.1.xlsx + cột "Actual Result".
 *
 *   cd test/automation && node run-it-st.js
 *
 * Yêu cầu: XAMPP (Apache + MySQL) đang chạy, frontend "npm run dev" ở http://localhost:5173, có Google Chrome.
 * CSDL hiện tại được SAO LƯU trước khi chạy và PHỤC HỒI nguyên trạng sau khi chạy (không mất dữ liệu).
 */
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')
const L = require('./lib')
const { writeWorkbook } = require('./excel-v01')

const TEMPLATE = path.join(__dirname, '..', 'Template_Testcase_v0.1.xlsx')
const TESTER = 'Claude Code (kiểm thử tự động)'
const DUMP = process.env.MYSQLDUMP_BIN || 'C:/xampp/mysql/bin/mysqldump.exe'
const MYSQL = process.env.MYSQL_BIN || 'C:/xampp/mysql/bin/mysql.exe'
const BACKUP = path.join(__dirname, 'db-backup-before-it-st.sql')

// Không ghi đè file cũ: nếu tên đã tồn tại thì thêm hậu tố _2, _3…
function outputPath() {
  const base = path.join(__dirname, '..', 'Testcase_ShoeStore_TheoTrang')
  let p = base + '.xlsx'; let i = 2
  while (fs.existsSync(p)) p = `${base}_${i++}.xlsx`
  return p
}

const SHEETS = {
  TC_IT: ['TichHop', 'Kiểm thử tích hợp: phối hợp API ↔ CSDL ↔ email ↔ trang quản trị (đăng ký, giỏ hàng, đơn hàng, tồn kho, sản phẩm, danh mục, người dùng, báo cáo)', 'XAMPP + Vite đang chạy; CSDL có ~350 sản phẩm; tài khoản mẫu customer/staff/admin@shoestore.vn (mật khẩu: password)'],
  TC_ST: ['HeThong', 'Kiểm thử hệ thống (E2E trên Chrome): luồng mua hàng hoàn chỉnh, tài khoản, quản trị, giao diện mobile, hiệu năng', 'Như trên + Google Chrome; thao tác trên giao diện http://localhost:5173 như người dùng thật'],
}
const PLAN = {
  TC_IT: [3, 'Đăng ký/xác thực, giỏ hàng, đơn hàng, tồn kho, email, quản trị sản phẩm/danh mục/người dùng, báo cáo'],
  TC_ST: [3, 'Toàn bộ giao diện khách hàng & quản trị, luồng mua hàng E2E, responsive, hiệu năng'],
}

;(async () => {
  for (const [name, fn] of [['API', async () => (await L.get('/health')).status === 200], ['Frontend', async () => (await fetch(L.WEB)).status === 200]]) {
    if (!(await fn().catch(() => false))) throw new Error(`${name} chưa chạy – hãy bật XAMPP (Apache, MySQL) và "npm run dev" trong frontend`)
  }
  console.log('Sao lưu CSDL hiện tại…')
  fs.writeFileSync(BACKUP, execFileSync(DUMP, ['-u', 'root', '--default-character-set=utf8mb4', '--databases', 'shoestore'], { maxBuffer: 1 << 30 }))

  const modules = require('./cases-pages').map((m) => ({ ...m, prefix: m.sheetName, sheet: m.sheetName, requirement: `${m.name} (${m.url})`, precondition: m.pre }))
  const t0 = Date.now()
  try {
    for (const m of modules) {
      console.log(`\n=== ${m.sheet} (${m.cases.length} test case)`)
      for (const [i, c] of m.cases.entries()) {
        L.sql('DELETE FROM rate_limits')
        const s = performance.now(); let ok = false; let actual = ''
        try { [ok, actual] = await c.run(); ok = !!ok } catch (e) { actual = 'Lỗi khi chạy test: ' + e.message.split('\n')[0] }
        c.result = { ok, actual, ms: Math.round(performance.now() - s) }
        console.log(`${ok ? 'PASS' : 'FAIL'}  ${m.prefix}_${i + 1}  ${c.title}\n      ${actual}`)
      }
      const fails = m.cases.map((c, i) => [c, i]).filter(([c]) => !c.result.ok)
      m.est = PLAN[m.prefix]?.[0]; m.impact = PLAN[m.prefix]?.[1]
      m.reportNote = (fails.length ? `Lỗi: ${fails.map(([, i]) => `${m.prefix}_${i + 1}`).join(', ')}. ` : 'Không phát sinh lỗi. ') + 'Đã chạy Lần 1 trên Chrome (tự động).'
    }
  } finally {
    await L.closeBrowser()
    console.log('\nPhục hồi CSDL về trạng thái trước khi chạy…')
    execFileSync(MYSQL, ['-u', 'root', '--default-character-set=utf8mb4'], { input: fs.readFileSync(BACKUP) })
    fs.unlinkSync(BACKUP)
  }
  const durationMin = Math.max(1, Math.round((Date.now() - t0) / 60000))
  const out = outputPath()
  fs.writeFileSync(path.join(__dirname, 'results-it-st.json'), JSON.stringify(modules.map((m) => ({ sheet: m.sheet, prefix: m.prefix, cases: m.cases.map((c) => ({ title: c.title, steps: c.steps, ...c.result })) })), null, 2))
  const tot = await writeWorkbook(TEMPLATE, out, modules, {
    tester: TESTER, reviewer: '', date: new Date(), durationMin, version: 'v1.0',
    project: 'ShoeStore – Website bán giày', code: 'SS', docCode: 'SS_TestCase_TichHop_HeThong_v1.0',
    changeNote: 'Tạo mới bộ test case kiểm thử tích hợp & hệ thống (ưu tiên happy case), chạy tự động',
    environment: [
      '• Máy chủ (máy dev): Windows 10 Pro 64-bit',
      '  o XAMPP 8.2.12: Apache 2.4.58, PHP 8.2.12, MariaDB 10.4.32',
      '  o Backend: http://localhost/shoestore/backend/public/api',
      '• Client: Node.js 24, Vite dev server http://localhost:5173',
      '  o Trình duyệt: Google Chrome (Playwright, headless), 1366×800 và 375×812 (mobile)',
      '• Dữ liệu: CSDL hiện tại (~350 sản phẩm thực tế, ảnh Wikimedia Commons) – sao lưu trước và phục hồi sau khi chạy',
      '• Phạm vi: Kiểm thử tích hợp (API ↔ CSDL ↔ email ↔ quản trị) và Kiểm thử hệ thống (E2E trên trình duyệt), ưu tiên happy case',
    ].join('\n'),
  })
  console.log(`\nTỔNG: ${tot.pass}/${tot.total} Pass, ${tot.fail} Fail – ${durationMin} phút`)
  console.log('Đã ghi kết quả: ' + out)
})().catch(async (e) => { console.error('LỖI:', e.message); await L.closeBrowser(); process.exit(1) })
