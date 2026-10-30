/**
 * Chạy toàn bộ test case ShoeStore và điền kết quả vào test/Testcase_ShoeStore.xlsx
 *
 *   cd test/automation && npm install && npm test
 *
 * Yêu cầu: Apache + MySQL (XAMPP) đang chạy, frontend `npm run dev` ở http://localhost:5173, có Google Chrome.
 * LƯU Ý: script NẠP LẠI CSDL MẪU trước và sau khi chạy (mọi dữ liệu hiện tại bị xóa).
 */
const fs = require('fs')
const path = require('path')
const L = require('./lib')
const { writeWorkbook } = require('./excel')

const TEMPLATE = path.join(__dirname, '..', 'Template_testcase.xlsx')
const OUTPUT = path.join(__dirname, '..', 'Testcase_ShoeStore.xlsx')
const TESTER = 'Claude Code (kiểm thử tự động)'

// Ước lượng thời gian (giờ) & vùng ảnh hưởng cho sheet Test Plan
const PLAN = {
  TC_AUTH: [4, 'Đăng nhập, phân quyền, mọi API cần token'],
  TC_PROD: [4, 'Trang chủ, danh sách, chi tiết sản phẩm, hiệu năng tìm kiếm'],
  TC_ORDER: [6, 'Tồn kho, đơn hàng, email thông báo'],
  TC_ADPROD: [5, 'Trang khách hàng (hiển thị sản phẩm, tồn kho), upload file'],
  TC_ADORD: [4, 'Tồn kho (hoàn kho), thống kê doanh thu, email'],
  TC_ADSYS: [4, 'Phân quyền toàn hệ thống, dashboard'],
}

async function preflight() {
  const checks = [
    ['API', async () => (await L.get('/health')).status === 200],
    ['Frontend', async () => (await fetch(L.WEB)).status === 200],
  ]
  for (const [name, fn] of checks) {
    if (!(await fn().catch(() => false))) throw new Error(`${name} chưa chạy – hãy bật XAMPP (Apache, MySQL) và "npm run dev" trong frontend`)
  }
}

;(async () => {
  await preflight()
  const only = process.argv[2] // vd: node run-tests.js 03 -> chỉ chạy module 03
  const files = fs.readdirSync(path.join(__dirname, 'cases')).filter((f) => f.endsWith('.js') && (!only || f.startsWith(only))).sort()
  const modules = files.map((f) => require('./cases/' + f))

  console.log('Nạp lại CSDL mẫu…')
  L.resetDb()
  fs.writeFileSync(L.MAIL_LOG, '')
  const t0 = Date.now()

  for (const m of modules) {
    console.log(`\n=== ${m.sheet} (${m.cases.length} test case)`)
    for (const [i, c] of m.cases.entries()) {
      L.sql('DELETE FROM rate_limits') // mỗi test case độc lập với giới hạn số lần thử
      const s = performance.now()
      let ok = false
      let actual = ''
      try {
        ;[ok, actual] = await c.run()
        ok = !!ok
      } catch (e) {
        actual = 'Lỗi khi chạy test: ' + e.message.split('\n')[0]
      }
      c.result = { ok, actual, ms: Math.round(performance.now() - s) }
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${m.prefix}_${i + 1}  ${c.title}\n      ${actual}`)
    }
    const fails = m.cases.map((c, i) => [c, i]).filter(([c]) => !c.result.ok)
    m.est = PLAN[m.prefix]?.[0]
    m.impact = PLAN[m.prefix]?.[1]
    m.reportNote = (fails.length ? `Lỗi: ${fails.map(([c, i]) => `${m.prefix}_${i + 1}`).join(', ')}. ` : 'Không phát sinh lỗi. ')
      + 'Đã chạy Lần 1 trên Chrome (tự động). Lần 2, 3 (Tester) và IE chưa thực hiện.'
  }
  await L.closeBrowser()
  const durationMin = Math.max(1, Math.round((Date.now() - t0) / 60000))

  console.log('\nNạp lại CSDL mẫu sạch…')
  L.resetDb()
  fs.writeFileSync(L.MAIL_LOG, '')

  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(modules.map((m) => ({ sheet: m.sheet, prefix: m.prefix, cases: m.cases.map((c) => ({ title: c.title, sec: c.sec, ...c.result })) })), null, 2))
  const tot = await writeWorkbook(TEMPLATE, OUTPUT, modules, {
    tester: TESTER,
    date: new Date(),
    durationMin,
    environment: [
      '• Máy chủ (máy dev): Windows 10 Pro 64-bit',
      '  o XAMPP 8.2.12: Apache 2.4.58, PHP 8.2.12, MariaDB 10.4.32',
      '  o Backend: http://localhost/shoestore/backend/public/api',
      '• Client: Node.js 24, Vite dev server http://localhost:5173',
      '  o Trình duyệt: Google Chrome (Playwright, chế độ headless), độ phân giải 1366×800 và 375×812 (mobile)',
      '• Dữ liệu: database/seed.sql (32 sản phẩm, 615 biến thể, 6 tài khoản mẫu), nạp lại trước mỗi lần chạy',
      '• Công cụ: test/automation (Node.js + Playwright), kết quả ghi tự động vào file này',
    ].join('\n'),
  })
  console.log(`\nTỔNG: ${tot.pass}/${tot.total} Pass, ${tot.fail} Fail – ${durationMin} phút`)
  console.log('Đã ghi kết quả: ' + OUTPUT)
})().catch(async (e) => {
  console.error('LỖI:', e.message)
  await L.closeBrowser()
  process.exit(1)
})
