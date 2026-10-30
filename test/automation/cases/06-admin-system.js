const L = require('../lib')

const admin = () => L.login('admin@shoestore.vn', 'password', true)
const staff = () => L.login('staff@shoestore.vn', 'password', true)
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)
const newStaff = async (t, role = 'staff') => (await L.post('/admin/staff', { full_name: 'Nhân Viên Kiểm Thử', email: `nv_${L.uid()}@shoestore.vn`, password: 'abc12345', role }, { token: t })).json.data

module.exports = {
  sheet: '6. QT KH, NV & Báo cáo',
  name: 'Khách hàng, nhân viên & phân quyền, báo cáo doanh thu (WBS 1.5)',
  prefix: 'TC_ADSYS',
  cases: [
    // ---------------- 1.1 Function ----------------
    {
      sec: '1.1', title: 'Danh sách khách hàng kèm số đơn và tổng chi tiêu',
      input: 'GET /admin/customers?sort=spent',
      steps: '1. Gọi API (tài khoản nhân viên)\n2. Đối chiếu CSDL',
      expected: 'Chỉ có tài khoản vai trò khách hàng; tổng chi tiêu (đơn hoàn thành) khớp CSDL; sắp xếp giảm dần theo chi tiêu',
      async run() {
        const d = (await L.get('/admin/customers?sort=spent', { token: await staff() })).json.data
        const db = Object.fromEntries(L.sql("SELECT u.id, IFNULL((SELECT SUM(total) FROM orders o WHERE o.user_id=u.id AND o.status='completed'),0) FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code='customer'").split('\n').map((l) => l.split('\t').map(Number)))
        const okSum = d.every((c) => c.total_spent === db[c.id]); const sorted = d.every((c, i, a) => i === 0 || a[i - 1].total_spent >= c.total_spent)
        return [d.length === Object.keys(db).length && okSum && sorted, `${d.length} khách (CSDL ${Object.keys(db).length}); chi tiêu khớp=${okSum}; sắp xếp=${sorted}`]
      },
    },
    {
      sec: '1.1', title: 'Tìm khách hàng theo số điện thoại',
      input: 'q = 0912000003',
      steps: '1. GET /admin/customers?q=0912000003',
      expected: 'Trả đúng khách Lê Thị Cúc',
      async run() {
        const d = (await L.get('/admin/customers?q=0912000003', { token: await staff() })).json.data
        return [d.length === 1 && d[0].full_name === 'Lê Thị Cúc', d.map((c) => c.full_name).join(', ')]
      },
    },
    {
      sec: '1.1', title: 'Xem chi tiết khách hàng và lịch sử mua hàng',
      input: 'Khách customer@shoestore.vn',
      steps: '1. GET /admin/customers/{id}\n2. GET /admin/customers/{id}/orders',
      expected: 'Có thông tin liên hệ, địa chỉ; lịch sử liệt kê mọi đơn của khách kèm sản phẩm',
      async run() {
        const id = L.sqlNum("SELECT id FROM users WHERE email='customer@shoestore.vn'"); const t = await staff()
        const c = (await L.get(`/admin/customers/${id}`, { token: t })).json.data
        const o = (await L.get(`/admin/customers/${id}/orders?per_page=50`, { token: t })).json
        const n = L.sqlNum(`SELECT COUNT(*) FROM orders WHERE user_id=${id}`)
        return [c.email === 'customer@shoestore.vn' && c.addresses.length > 0 && o.meta.total === n && o.data.every((x) => x.items_text), `${c.full_name}, ${c.addresses.length} địa chỉ, ${o.meta.total} đơn (CSDL ${n})`]
      },
    },
    {
      sec: '1.1', title: 'Tạo tài khoản nhân viên (mã NV tự sinh)',
      input: 'Họ tên, email mới, mật khẩu abc12345, vai trò Nhân viên',
      steps: '1. POST /admin/staff (quản trị viên)\n2. Đăng nhập trang quản trị bằng tài khoản mới',
      expected: 'HTTP 201, mã NV kế tiếp (NV004…), đăng nhập quản trị được',
      async run() {
        const t = await admin(); const email = `nv_${L.uid()}@shoestore.vn`
        const maxNo = L.sqlNum("SELECT MAX(CAST(SUBSTRING(employee_code,3) AS UNSIGNED)) FROM users WHERE employee_code LIKE 'NV%'")
        const r = await L.post('/admin/staff', { full_name: 'Trần Nhân Viên', email, password: 'abc12345', role: 'staff' }, { token: t })
        const lg = await L.post('/admin/auth/login', { email, password: 'abc12345' })
        const expect = 'NV' + String(maxNo + 1).padStart(3, '0')
        return [r.status === 201 && r.json.data.employee_code === expect && lg.status === 200, `HTTP ${r.status}, mã ${r.json?.data?.employee_code} (mong đợi ${expect}), đăng nhập ${lg.status}`]
      },
    },
    {
      sec: '1.1', title: 'Phân quyền: nâng nhân viên lên quản trị viên',
      input: 'Nhân viên mới, đổi role = admin',
      steps: '1. Nhân viên đăng nhập (token cũ)\n2. Admin PUT /admin/staff/{id} role=admin\n3. Dùng token cũ; đăng nhập lại gọi API báo cáo',
      expected: 'Token cũ bị thu hồi (401); sau khi đăng nhập lại có quyền báo cáo (200)',
      async run() {
        const t = await admin(); const s = await newStaff(t)
        const old = await L.login(s.email, 'abc12345', true)
        const r = await L.put(`/admin/staff/${s.id}`, { full_name: s.full_name, role: 'admin' }, { token: t })
        const o = await L.get('/auth/me', { token: old })
        const rep = await L.get('/admin/reports/summary', { token: await L.login(s.email, 'abc12345', true) })
        return [r.status === 200 && r.json.data.role === 'admin' && o.status === 401 && rep.status === 200, `đổi quyền ${r.status} → ${r.json?.data?.role}; token cũ ${o.status}; báo cáo sau khi đăng nhập lại ${rep.status}`]
      },
    },
    {
      sec: '1.1', title: 'Đặt lại mật khẩu cho nhân viên',
      input: 'Mật khẩu mới reset123',
      steps: '1. POST /admin/staff/{id}/reset-password\n2. Đăng nhập bằng mật khẩu mới',
      expected: 'Đăng nhập bằng mật khẩu mới thành công, mật khẩu cũ thất bại',
      async run() {
        const t = await admin(); const s = await newStaff(t)
        const r = await L.post(`/admin/staff/${s.id}/reset-password`, { password: 'reset123' }, { token: t })
        const a = await L.post('/admin/auth/login', { email: s.email, password: 'reset123' }); const b = await L.post('/admin/auth/login', { email: s.email, password: 'abc12345' })
        return [r.status === 200 && a.status === 200 && b.status === 401, `reset ${r.status}; MK mới ${a.status}; MK cũ ${b.status}`]
      },
    },
    {
      sec: '1.1', title: 'Khóa và mở khóa tài khoản khách hàng',
      input: 'Khách cuc@example.com',
      steps: '1. Khách đăng nhập\n2. Admin PATCH /admin/users/{id}/status locked\n3. Khách dùng phiên cũ, đăng nhập lại\n4. Mở khóa, đăng nhập lại',
      expected: 'Khi khóa: phiên cũ mất hiệu lực, đăng nhập bị từ chối 403; mở khóa: đăng nhập lại được',
      async run() {
        const t = await admin(); const id = L.sqlNum("SELECT id FROM users WHERE email='cuc@example.com'")
        const ct = await L.login('cuc@example.com')
        await L.patch(`/admin/users/${id}/status`, { status: 'locked' }, { token: t })
        const a = await L.get('/auth/me', { token: ct }); const b = await L.post('/auth/login', { email: 'cuc@example.com', password: 'password' })
        await L.patch(`/admin/users/${id}/status`, { status: 'active' }, { token: t })
        const c = await L.post('/auth/login', { email: 'cuc@example.com', password: 'password' })
        return [a.status === 401 && b.status === 403 && c.status === 200, `phiên cũ ${a.status}; đăng nhập khi khóa ${b.status}; sau mở khóa ${c.status}`]
      },
    },
    {
      sec: '1.1', title: 'Báo cáo tổng quan (dashboard)',
      input: 'from = 60 ngày trước, to = hôm nay',
      steps: '1. GET /admin/reports/summary',
      expected: 'Có doanh thu, số đơn hoàn thành, đơn hủy, đang xử lý, khách mới, giá trị TB/đơn, đếm theo trạng thái',
      async run() {
        const s = (await L.get(`/admin/reports/summary?from=${day(60)}&to=${day(0)}`, { token: await admin() })).json.data
        const keys = ['revenue', 'completed_orders', 'cancelled_orders', 'processing_orders', 'new_customers', 'avg_order_value', 'by_status']
        return [keys.every((k) => k in s) && s.total_orders === s.completed_orders + s.cancelled_orders + s.processing_orders, `doanh thu ${s.revenue}, HT ${s.completed_orders}, hủy ${s.cancelled_orders}, đang xử lý ${s.processing_orders}, tổng ${s.total_orders}`]
      },
    },
    {
      sec: '1.1', title: 'Doanh thu theo ngày / tuần / tháng',
      input: 'group = day (30 ngày), week (12 tuần), month (12 tháng)',
      steps: '1. GET /admin/reports/revenue với 3 kiểu nhóm',
      expected: 'Đủ số kỳ liên tục (kỳ không có đơn = 0): 30 ngày, 12–13 tuần, 12–13 tháng',
      async run() {
        const t = await admin()
        const d = (await L.get(`/admin/reports/revenue?group=day&from=${day(29)}&to=${day(0)}`, { token: t })).json.data.series
        const w = (await L.get(`/admin/reports/revenue?group=week&from=${day(83)}&to=${day(0)}`, { token: t })).json.data.series
        const m = (await L.get(`/admin/reports/revenue?group=month&from=${day(364)}&to=${day(0)}`, { token: t })).json.data.series
        return [d.length === 30 && w.length >= 12 && w.length <= 13 && m.length >= 12 && m.length <= 13, `ngày: ${d.length} kỳ; tuần: ${w.length} kỳ; tháng: ${m.length} kỳ`]
      },
    },
    {
      sec: '1.1', title: 'Top sản phẩm bán chạy và hàng sắp hết',
      input: 'GET /admin/reports/top-products, /admin/reports/low-stock',
      steps: '1. Gọi 2 API',
      expected: 'Top sắp xếp giảm dần theo số lượng bán; danh sách sắp hết chỉ có biến thể tồn ≤ 3',
      async run() {
        const t = await admin()
        const top = (await L.get(`/admin/reports/top-products?from=${day(364)}`, { token: t })).json.data
        const low = (await L.get('/admin/reports/low-stock', { token: t })).json.data
        const sorted = top.every((x, i, a) => i === 0 || a[i - 1].quantity >= x.quantity)
        return [top.length > 0 && sorted && low.every((v) => v.stock <= 3), `top: ${top.slice(0, 3).map((x) => `${x.product_name} (${x.quantity})`).join(', ')}; sắp hết: ${low.length} biến thể`]
      },
    },

    // ---------------- 1.2 Validation ----------------
    {
      sec: '1.2', title: 'Tạo nhân viên với email trùng / mật khẩu yếu / vai trò lạ',
      input: 'email = staff@shoestore.vn; password = 123; role = superadmin',
      steps: '1. POST /admin/staff',
      expected: 'HTTP 422 với lỗi tương ứng',
      async run() {
        const t = await admin()
        const a = await L.post('/admin/staff', { full_name: 'Trùng', email: 'staff@shoestore.vn', password: 'abc12345', role: 'staff' }, { token: t })
        const b = await L.post('/admin/staff', { full_name: 'Yếu', email: `y_${L.uid()}@x.vn`, password: '123', role: 'superadmin' }, { token: t })
        return [a.status === 422 && b.status === 422 && b.json.errors.password && b.json.errors.role, `email trùng: ${a.status} ${a.json?.errors?.email}; MK yếu + vai trò lạ: ${b.status} (${Object.keys(b.json?.errors || {})})`]
      },
    },
    {
      sec: '1.2', title: 'Quản trị viên không tự hạ quyền / tự khóa chính mình',
      input: 'admin@shoestore.vn tự đổi role = staff, tự khóa',
      steps: '1. PUT /admin/staff/{id mình} role=staff\n2. PATCH /admin/users/{id mình}/status locked',
      expected: 'HTTP 403 cho cả hai, tài khoản không đổi',
      async run() {
        const t = await admin(); const id = L.sqlNum("SELECT id FROM users WHERE email='admin@shoestore.vn'")
        const a = await L.put(`/admin/staff/${id}`, { full_name: 'Admin', role: 'staff' }, { token: t })
        const b = await L.patch(`/admin/users/${id}/status`, { status: 'locked' }, { token: t })
        return [a.status === 403 && b.status === 403, `hạ quyền: ${a.status} "${a.json?.message}"; tự khóa: ${b.status}`]
      },
    },
    {
      sec: '1.2', title: 'Hạ quyền quản trị viên khác khi vẫn còn quản trị viên hoạt động',
      input: 'Admin A hạ quyền admin B (đang có 2 admin hoạt động)',
      steps: '1. Tạo admin B\n2. A gọi PUT /admin/staff/{B} role=staff\n3. B đăng nhập lại, gọi GET /admin/staff',
      expected: 'Hạ quyền thành công (200); B mất quyền quản trị viên (403); hệ thống vẫn còn ≥ 1 admin hoạt động',
      async run() {
        const t = await admin(); const b = await newStaff(t, 'admin')
        const r = await L.put(`/admin/staff/${b.id}`, { full_name: b.full_name, role: 'staff' }, { token: t })
        const x = await L.get('/admin/staff', { token: await L.login(b.email, 'abc12345', true) })
        const n = L.sqlNum("SELECT COUNT(*) FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code='admin' AND u.status='active'")
        return [r.status === 200 && x.status === 403 && n >= 1, `hạ quyền ${r.status}; B gọi /admin/staff ${x.status}; số admin hoạt động ${n}`]
      },
    },
    {
      sec: '1.2', title: 'Khoảng ngày báo cáo đảo ngược / sai định dạng',
      input: 'from > to; from = "abc"',
      steps: '1. GET /admin/reports/summary?from=<sau>&to=<trước>\n2. GET …?from=abc',
      expected: 'Không lỗi: tự hoán đổi khoảng ngày; ngày sai dùng mặc định 30 ngày',
      async run() {
        const t = await admin()
        const a = await L.get(`/admin/reports/summary?from=${day(0)}&to=${day(30)}`, { token: t }); const b = await L.get('/admin/reports/summary?from=abc', { token: t })
        return [a.status === 200 && a.json.data.from === day(30) && b.status === 200 && b.json.data.from === day(29), `đảo ngược → from=${a.json?.data?.from}, to=${a.json?.data?.to}; "abc" → from=${b.json?.data?.from}`]
      },
    },

    // ---------------- 1.3 GUI ----------------
    {
      sec: '1.3', gui: true, title: 'Dashboard hiển thị thẻ số liệu và biểu đồ doanh thu',
      input: 'Đăng nhập admin, mở /admin, chọn “12 tháng”',
      steps: '1. Mở /admin\n2. Bấm “12 tháng”\n3. Bấm “Xem dạng bảng”',
      expected: '4 thẻ số liệu, biểu đồ cột (SVG), top sản phẩm; chế độ bảng hiển thị 12–13 dòng',
      async run() {
        const p = await L.openPage('/admin', { token: await admin() })
        await p.getByRole('button', { name: '12 tháng' }).click(); await p.waitForTimeout(1500)
        const cards = await Promise.all(['Doanh thu (đơn hoàn thành)', 'Đơn hoàn thành', 'Đơn đã hủy', 'Khách hàng mới'].map((t) => p.getByText(t, { exact: true }).first().isVisible()))
        const bars = await p.locator('.recharts-bar-rectangle').count()
        const top = await p.getByRole('heading', { name: /Top sản phẩm bán chạy/ }).isVisible()
        await p.getByRole('button', { name: 'Xem dạng bảng' }).click()
        const rows = await p.locator('table tbody tr').count()
        const errs = p.jsErrors.length; await p.closeAll()
        return [cards.every(Boolean) && bars > 0 && top && rows >= 12 && rows <= 13 && errs === 0, `thẻ=${cards.join('/')}, cột biểu đồ=${bars}, top=${top}, dòng bảng=${rows}, lỗi JS=${errs}`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Nhân viên truy cập trang Nhân viên bị chuyển hướng',
      input: 'Đăng nhập staff, mở /admin/staff',
      steps: '1. Mở trực tiếp /admin/staff bằng tài khoản nhân viên',
      expected: 'Không hiển thị trang quản lý nhân viên (bị chuyển về trang chủ)',
      async run() {
        const p = await L.openPage('/admin/staff', { token: await staff() })
        await p.waitForTimeout(1000)
        const shown = await p.getByRole('heading', { name: 'Nhân viên & phân quyền' }).count()
        const url = p.url(); await p.closeAll()
        return [shown === 0 && !url.endsWith('/admin/staff'), `URL cuối: ${url.replace(L.WEB, '')}, trang NV hiển thị=${shown > 0}`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Trang Nhân viên & phân quyền của quản trị viên',
      input: 'Đăng nhập admin, mở /admin/staff',
      steps: '1. Mở trang\n2. Bấm “+ Thêm nhân viên”',
      expected: 'Bảng nhân viên có mã NV, vai trò, trạng thái; có Bảng phân quyền; form thêm có các trường Họ tên, Email, Mật khẩu, Vai trò',
      async run() {
        const p = await L.openPage('/admin/staff', { token: await admin() })
        const rows = await p.locator('table').first().locator('tbody tr').count()
        const perm = await p.getByRole('heading', { name: 'Bảng phân quyền' }).isVisible()
        await p.getByRole('button', { name: '+ Thêm nhân viên' }).click()
        const fields = await Promise.all(['Họ tên *', 'Email đăng nhập *', 'Mật khẩu ban đầu *'].map((l) => p.getByLabel(l).isVisible()))
        await p.closeAll()
        return [rows >= 3 && perm && fields.every(Boolean), `${rows} nhân viên, bảng phân quyền=${perm}, trường form=${fields.join('/')}`]
      },
    },

    // ---------------- 1.4 Security ----------------
    {
      sec: '1.4', title: 'Nhân viên không gọi được API dành riêng quản trị viên',
      input: 'Token staff@shoestore.vn',
      steps: '1. GET /admin/reports/summary\n2. GET /admin/staff\n3. POST /admin/staff\n4. PATCH /admin/users/{id}/status',
      expected: 'Tất cả HTTP 403',
      async run() {
        const t = await staff()
        const c = [(await L.get('/admin/reports/summary', { token: t })).status, (await L.get('/admin/staff', { token: t })).status,
          (await L.post('/admin/staff', { full_name: 'x', email: 'x@x.vn', password: 'abc12345', role: 'admin' }, { token: t })).status,
          (await L.patch('/admin/users/4/status', { status: 'locked' }, { token: t })).status]
        return [c.every((x) => x === 403), `mã: ${c.join(', ')}`]
      },
    },
    {
      sec: '1.4', title: 'Nhân viên không tự nâng quyền qua API tài khoản',
      input: 'Nhân viên PUT /account/profile kèm role=admin',
      steps: '1. Nhân viên cập nhật hồ sơ kèm role=admin, employee_code=NV999',
      expected: 'Vai trò và mã NV không đổi',
      async run() {
        const t = await staff()
        await L.put('/account/profile', { full_name: 'Phạm Minh Tuấn Anh', role: 'admin', employee_code: 'NV999' }, { token: t })
        const row = L.sql("SELECT r.code, u.employee_code FROM users u JOIN roles r ON r.id=u.role_id WHERE u.email='staff@shoestore.vn'")
        return [row === 'staff\tNV002', `vai trò / mã NV sau khi gửi: ${row.replace('\t', ' / ')}`]
      },
    },
    {
      sec: '1.4', title: 'Khóa nhân viên thu hồi phiên đăng nhập ngay',
      input: 'Nhân viên đang đăng nhập bị admin khóa',
      steps: '1. Nhân viên đăng nhập\n2. Admin khóa\n3. Nhân viên gọi /admin/products',
      expected: 'HTTP 401 ngay lập tức (token bị thu hồi)',
      async run() {
        const t = await admin(); const s = await newStaff(t); const st = await L.login(s.email, 'abc12345', true)
        await L.patch(`/admin/users/${s.id}/status`, { status: 'locked' }, { token: t })
        const r = await L.get('/admin/products', { token: st })
        return [r.status === 401, `HTTP ${r.status}`]
      },
    },

    // ---------------- 1.5 Performance ----------------
    {
      sec: '1.5', title: 'Thời gian tải dashboard',
      input: '4 API báo cáo cho khoảng 12 tháng, lặp 5 lần',
      steps: '1. Gọi đồng thời summary, revenue (month), top-products, low-stock',
      expected: 'Mỗi lượt tải đủ 4 API ≤ 3 giây',
      async run() {
        const t = await admin(); const q = `from=${day(364)}&to=${day(0)}`; const ms = []
        for (let i = 0; i < 5; i++) {
          const t0 = performance.now()
          await Promise.all([`/admin/reports/summary?${q}`, `/admin/reports/revenue?group=month&${q}`, `/admin/reports/top-products?${q}`, '/admin/reports/low-stock'].map((u) => L.get(u, { token: t })))
          ms.push(Math.round(performance.now() - t0))
        }
        return [Math.max(...ms) <= 3000, `các lượt: ${ms.join(', ')} ms`]
      },
    },

    // ---------------- 1.6 Data ----------------
    {
      sec: '1.6', title: 'Doanh thu báo cáo khớp với CSDL',
      input: 'Khoảng 12 tháng',
      steps: '1. Lấy summary.revenue\n2. Tính SUM(total) các đơn hoàn thành trong CSDL\n3. Cộng doanh thu các tháng trong revenue',
      expected: 'Ba giá trị bằng nhau',
      async run() {
        const t = await admin(); const q = `from=${day(364)}&to=${day(0)}`
        const s = (await L.get(`/admin/reports/summary?${q}`, { token: t })).json.data.revenue
        const m = (await L.get(`/admin/reports/revenue?group=month&${q}`, { token: t })).json.data.series.reduce((a, x) => a + x.revenue, 0)
        const db = L.sqlNum(`SELECT IFNULL(SUM(total),0) FROM orders WHERE status='completed' AND created_at BETWEEN '${day(364)} 00:00:00' AND '${day(0)} 23:59:59'`)
        return [s === db && m === db, `summary=${s}, Σ theo tháng=${m}, CSDL=${db}`]
      },
    },
    {
      sec: '1.6', title: 'Số đơn theo trạng thái trong báo cáo khớp CSDL',
      input: 'Khoảng 12 tháng',
      steps: '1. So sánh summary.by_status với GROUP BY status trong CSDL',
      expected: 'Số đơn mỗi trạng thái bằng nhau',
      async run() {
        const s = (await L.get(`/admin/reports/summary?from=${day(364)}&to=${day(0)}`, { token: await admin() })).json.data.by_status
        const db = Object.fromEntries(L.sql(`SELECT status, COUNT(*) FROM orders WHERE created_at BETWEEN '${day(364)} 00:00:00' AND '${day(0)} 23:59:59' GROUP BY status`).split('\n').map((l) => { const [k, v] = l.split('\t'); return [k, +v] }))
        const ok = Object.keys(db).every((k) => s[k] === db[k]) && Object.keys(s).length === Object.keys(db).length
        return [ok, `báo cáo ${JSON.stringify(s)}; CSDL ${JSON.stringify(db)}`]
      },
    },
  ],
}
