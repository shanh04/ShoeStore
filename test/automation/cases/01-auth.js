const L = require('../lib')

const reg = (email, extra = {}) => L.post('/auth/register', { full_name: 'Người Dùng Test', email, password: 'abc12345', ...extra })

module.exports = {
  sheet: '1. Xác thực & Tài khoản',
  name: 'Xác thực & Quản lý tài khoản (WBS 1.1, 1.2, 2.1, 2.2)',
  prefix: 'TC_AUTH',
  cases: [
    // ---------------- 1.1 Function ----------------
    {
      sec: '1.1', title: 'Đăng ký tài khoản khách hàng thành công',
      input: 'Họ tên: Người Dùng Test\nEmail: mới, hợp lệ\nMật khẩu: abc12345',
      steps: '1. Gửi POST /auth/register với thông tin hợp lệ\n2. Kiểm tra phản hồi và mail.log',
      expected: 'HTTP 201, trả về token + user vai trò customer, email chưa xác thực; email xác thực được gửi (ghi mail.log)',
      async run() {
        const email = `dk_${L.uid()}@example.com`
        const before = L.mailCount(`TO: ${email}`)
        const r = await reg(email)
        const u = r.json?.data?.user
        const ok = r.status === 201 && r.json.data.token?.length === 64 && u.role === 'customer' && u.email_verified_at === null && L.mailCount(`TO: ${email}`) === before + 1
        return [ok, `HTTP ${r.status}, role=${u?.role}, verified=${u?.email_verified_at}, email gửi=${L.mailCount(`TO: ${email}`) - before}`]
      },
    },
    {
      sec: '1.1', title: 'Đăng nhập khách hàng với thông tin đúng',
      input: 'customer@shoestore.vn / password',
      steps: '1. POST /auth/login\n2. Dùng token gọi GET /auth/me',
      expected: 'HTTP 200, nhận token; /auth/me trả đúng thông tin tài khoản',
      async run() {
        const r = await L.post('/auth/login', { email: 'customer@shoestore.vn', password: 'password' })
        const me = await L.get('/auth/me', { token: r.json?.data?.token })
        return [r.status === 200 && me.json?.data?.email === 'customer@shoestore.vn', `login ${r.status}, me ${me.status} ${me.json?.data?.email}`]
      },
    },
    {
      sec: '1.1', title: 'Đăng xuất thu hồi token',
      input: 'Token của customer@shoestore.vn',
      steps: '1. Đăng nhập\n2. POST /auth/logout\n3. Gọi lại GET /auth/me bằng token cũ',
      expected: 'Đăng xuất HTTP 200; token cũ không dùng được nữa (HTTP 401)',
      async run() {
        const t = await L.login('customer@shoestore.vn')
        const out = await L.post('/auth/logout', {}, { token: t })
        const me = await L.get('/auth/me', { token: t })
        return [out.status === 200 && me.status === 401, `logout ${out.status}, me sau logout ${me.status}`]
      },
    },
    {
      sec: '1.1', title: 'Xác thực email bằng liên kết',
      input: 'Tài khoản vừa đăng ký, token xác thực trong email',
      steps: '1. Đăng ký\n2. Lấy token trong mail.log\n3. POST /auth/verify-email',
      expected: 'HTTP 200 “Xác thực email thành công”; users.email_verified_at được ghi nhận',
      async run() {
        const email = `vf_${L.uid()}@example.com`
        await reg(email)
        const r = await L.post('/auth/verify-email', { token: L.lastMailToken('verify-email') })
        const v = L.sql(`SELECT email_verified_at IS NOT NULL FROM users WHERE email='${email}'`)
        return [r.status === 200 && v === '1', `HTTP ${r.status} "${r.json?.message}", verified=${v}`]
      },
    },
    {
      sec: '1.1', title: 'Quên mật khẩu và đặt lại mật khẩu',
      input: 'Email đã đăng ký; mật khẩu mới newpass123',
      steps: '1. POST /auth/forgot-password\n2. Lấy link trong mail.log\n3. POST /auth/reset-password\n4. Đăng nhập bằng mật khẩu mới và cũ',
      expected: 'Email chứa link được gửi; đặt lại thành công; mật khẩu mới đăng nhập được, mật khẩu cũ bị từ chối',
      async run() {
        const email = `fp_${L.uid()}@example.com`
        await reg(email)
        const f = await L.post('/auth/forgot-password', { email })
        const r = await L.post('/auth/reset-password', { token: L.lastMailToken('reset-password'), password: 'newpass123' })
        const ln = await L.post('/auth/login', { email, password: 'newpass123' })
        const lo = await L.post('/auth/login', { email, password: 'abc12345' })
        return [f.status === 200 && r.status === 200 && ln.status === 200 && lo.status === 401, `forgot ${f.status}, reset ${r.status}, login mới ${ln.status}, login cũ ${lo.status}`]
      },
    },
    {
      sec: '1.1', title: 'Cập nhật thông tin tài khoản (không sửa được quyền)',
      input: 'Họ tên mới, SĐT 0987654321; cố tình gửi kèm role=admin, employee_code=NV999, email khác',
      steps: '1. Đăng nhập khách hàng\n2. PUT /account/profile\n3. Kiểm tra CSDL',
      expected: 'Họ tên, SĐT được cập nhật; vai trò, mã NV, email KHÔNG thay đổi',
      async run() {
        const email = `pf_${L.uid()}@example.com`
        const t = (await reg(email)).json.data.token
        const r = await L.put('/account/profile', { full_name: 'Tên Đã Sửa', phone: '0987654321', role: 'admin', employee_code: 'NV999', email: 'hack@x.com' }, { token: t })
        const row = L.sql(`SELECT u.full_name, u.phone, r.code, IFNULL(u.employee_code,'NULL'), u.email FROM users u JOIN roles r ON r.id=u.role_id WHERE u.email='${email}'`)
        return [r.status === 200 && row === `Tên Đã Sửa\t0987654321\tcustomer\tNULL\t${email}`, `HTTP ${r.status}; CSDL: ${row.replace(/\t/g, ' | ')}`]
      },
    },
    {
      sec: '1.1', title: 'Đổi mật khẩu với mật khẩu cũ đúng',
      input: 'current_password=abc12345, new_password=newpass456; 2 phiên đăng nhập',
      steps: '1. Đăng nhập 2 lần (2 thiết bị)\n2. Phiên A gọi PUT /account/password\n3. Kiểm tra phiên A, phiên B',
      expected: 'Đổi thành công; phiên hiện tại (A) vẫn dùng được, phiên khác (B) bị đăng xuất',
      async run() {
        const email = `cp_${L.uid()}@example.com`
        await reg(email)
        const a = await L.login(email, 'abc12345'); const b = await L.login(email, 'abc12345')
        const r = await L.put('/account/password', { current_password: 'abc12345', new_password: 'newpass456' }, { token: a })
        const ma = await L.get('/auth/me', { token: a }); const mb = await L.get('/auth/me', { token: b })
        return [r.status === 200 && ma.status === 200 && mb.status === 401, `đổi MK ${r.status}; phiên A ${ma.status}; phiên B ${mb.status}`]
      },
    },
    {
      sec: '1.1', title: 'Quản lý sổ địa chỉ: thêm, sửa, đặt mặc định, xóa',
      input: '2 địa chỉ giao hàng hợp lệ',
      steps: '1. POST 2 địa chỉ\n2. PUT sửa địa chỉ 1\n3. PATCH đặt địa chỉ 2 mặc định\n4. DELETE địa chỉ 1',
      expected: 'Địa chỉ đầu tiên tự là mặc định; sửa/đặt mặc định/xóa đều thành công, chỉ có 1 địa chỉ mặc định',
      async run() {
        const t = (await reg(`ad_${L.uid()}@example.com`)).json.data.token
        const body = { recipient_name: 'Người Nhận', phone: '0912345678', province: 'Hà Nội', district: 'Cầu Giấy', ward: 'Dịch Vọng', street: '1 Xuân Thủy' }
        const a1 = (await L.post('/account/addresses', body, { token: t })).json.data
        const a2 = (await L.post('/account/addresses', { ...body, street: '2 Trần Thái Tông' }, { token: t })).json.data
        const up = await L.put(`/account/addresses/${a1.id}`, { ...body, street: '99 Xuân Thủy' }, { token: t })
        const df = await L.patch(`/account/addresses/${a2.id}/default`, {}, { token: t })
        const dl = await L.del(`/account/addresses/${a1.id}`, { token: t })
        const list = dl.json?.data || []
        const ok = a1.is_default === true && up.json?.data?.street === '99 Xuân Thủy' && df.status === 200 && list.length === 1 && list[0].id === a2.id && list[0].is_default
        return [ok, `địa chỉ đầu mặc định=${a1.is_default}; sửa=${up.status}; đặt MĐ=${df.status}; còn ${list.length} địa chỉ, mặc định=${list[0]?.is_default}`]
      },
    },
    {
      sec: '1.1', title: 'Đăng nhập trang quản trị bằng tài khoản nhân viên',
      input: 'staff@shoestore.vn / password',
      steps: '1. POST /admin/auth/login',
      expected: 'HTTP 200, user.role = staff, có mã nhân viên NV002',
      async run() {
        const r = await L.post('/admin/auth/login', { email: 'staff@shoestore.vn', password: 'password' })
        const u = r.json?.data?.user
        return [r.status === 200 && u.role === 'staff' && u.employee_code === 'NV002', `HTTP ${r.status}, role=${u?.role}, mã NV=${u?.employee_code}`]
      },
    },

    // ---------------- 1.2 Validation ----------------
    {
      sec: '1.2', title: 'Đăng ký với dữ liệu không hợp lệ',
      input: 'Họ tên: "x"; Email: "abc"; Mật khẩu: "123"; SĐT: "12ab"',
      steps: '1. POST /auth/register',
      expected: 'HTTP 422, báo lỗi theo từng trường: họ tên, email, mật khẩu, SĐT',
      async run() {
        const r = await L.post('/auth/register', { full_name: 'x', email: 'abc', password: '123', phone: '12ab' })
        const e = r.json?.errors || {}
        return [r.status === 422 && e.full_name && e.email && e.password && e.phone, `HTTP ${r.status}; lỗi: ${Object.entries(e).map(([k, v]) => `${k}: ${v[0]}`).join('; ')}`]
      },
    },
    {
      sec: '1.2', title: 'Đăng ký với email đã tồn tại',
      input: 'Email: customer@shoestore.vn',
      steps: '1. POST /auth/register',
      expected: 'HTTP 422, lỗi email “Email đã được sử dụng”',
      async run() {
        const r = await reg('customer@shoestore.vn')
        return [r.status === 422 && r.json?.errors?.email?.[0] === 'Email đã được sử dụng', `HTTP ${r.status}; ${r.json?.errors?.email?.[0]}`]
      },
    },
    {
      sec: '1.2', title: 'Đăng nhập sai mật khẩu',
      input: 'customer@shoestore.vn / saimatkhau',
      steps: '1. POST /auth/login',
      expected: 'HTTP 401, thông báo chung “Email hoặc mật khẩu không đúng”',
      async run() {
        const r = await L.post('/auth/login', { email: 'customer@shoestore.vn', password: 'saimatkhau' })
        return [r.status === 401 && r.json?.message === 'Email hoặc mật khẩu không đúng', `HTTP ${r.status}; "${r.json?.message}"`]
      },
    },
    {
      sec: '1.2', title: 'Đổi mật khẩu khi nhập sai mật khẩu hiện tại',
      input: 'current_password=sai12345, new_password=newpass789',
      steps: '1. Đăng nhập\n2. PUT /account/password',
      expected: 'HTTP 422, lỗi “Mật khẩu hiện tại không đúng”, mật khẩu không đổi',
      async run() {
        const t = await L.login('cuc@example.com')
        const r = await L.put('/account/password', { current_password: 'sai12345', new_password: 'newpass789' }, { token: t })
        const still = await L.post('/auth/login', { email: 'cuc@example.com', password: 'password' })
        return [r.status === 422 && r.json?.errors?.current_password && still.status === 200, `HTTP ${r.status}; "${r.json?.errors?.current_password?.[0]}"; MK cũ vẫn đăng nhập: ${still.status}`]
      },
    },
    {
      sec: '1.2', title: 'Mật khẩu mới trùng mật khẩu hiện tại',
      input: 'current_password=password, new_password=password',
      steps: '1. PUT /account/password',
      expected: 'HTTP 422, yêu cầu mật khẩu mới khác mật khẩu hiện tại (hoặc không đạt độ mạnh)',
      async run() {
        const t = await L.login('cuc@example.com')
        const r = await L.put('/account/password', { current_password: 'password', new_password: 'password' }, { token: t })
        return [r.status === 422, `HTTP ${r.status}; ${JSON.stringify(r.json?.errors)}`]
      },
    },
    {
      sec: '1.2', title: 'Dùng lại liên kết đặt lại mật khẩu lần 2',
      input: 'Token reset đã sử dụng',
      steps: '1. Quên mật khẩu, đặt lại thành công\n2. Dùng lại đúng token đó',
      expected: 'Lần 2 bị từ chối HTTP 400 “Liên kết … không hợp lệ hoặc đã hết hạn”',
      async run() {
        const email = `rr_${L.uid()}@example.com`
        await reg(email)
        await L.post('/auth/forgot-password', { email })
        const tk = L.lastMailToken('reset-password')
        const r1 = await L.post('/auth/reset-password', { token: tk, password: 'newpass123' })
        const r2 = await L.post('/auth/reset-password', { token: tk, password: 'other12345' })
        return [r1.status === 200 && r2.status === 400, `lần 1: ${r1.status}; lần 2: ${r2.status} "${r2.json?.message}"`]
      },
    },
    {
      sec: '1.2', title: 'Liên kết đặt lại mật khẩu đã hết hạn',
      input: 'Token reset có expires_at ở quá khứ',
      steps: '1. Quên mật khẩu\n2. Sửa expires_at về quá khứ (giả lập hết 60 phút)\n3. POST /auth/reset-password',
      expected: 'HTTP 400, không đổi được mật khẩu',
      async run() {
        const email = `ex_${L.uid()}@example.com`
        await reg(email)
        await L.post('/auth/forgot-password', { email })
        L.sql(`UPDATE password_resets pr JOIN users u ON u.id=pr.user_id SET pr.expires_at = NOW() - INTERVAL 1 MINUTE WHERE u.email='${email}'`)
        const r = await L.post('/auth/reset-password', { token: L.lastMailToken('reset-password'), password: 'newpass123' })
        return [r.status === 400, `HTTP ${r.status} "${r.json?.message}"`]
      },
    },
    {
      sec: '1.2', title: 'Thêm địa chỉ với SĐT sai và thiếu trường',
      input: 'phone=123, thiếu province/ward',
      steps: '1. POST /account/addresses',
      expected: 'HTTP 422, lỗi tại phone, province, ward',
      async run() {
        const t = await L.login('binh@example.com')
        const r = await L.post('/account/addresses', { recipient_name: 'A B', phone: '123', district: 'Q1', street: '1 Lê Lợi' }, { token: t })
        const e = r.json?.errors || {}
        return [r.status === 422 && e.phone && e.province && e.ward, `HTTP ${r.status}; trường lỗi: ${Object.keys(e).join(', ')}`]
      },
    },
    {
      sec: '1.2', title: 'Giới hạn tối đa 10 địa chỉ',
      input: '11 địa chỉ hợp lệ',
      steps: '1. Thêm lần lượt 11 địa chỉ',
      expected: '10 địa chỉ đầu thành công, địa chỉ thứ 11 bị từ chối HTTP 400',
      async run() {
        const t = (await reg(`mx_${L.uid()}@example.com`)).json.data.token
        const body = { recipient_name: 'Người Nhận', phone: '0912345678', province: 'HN', district: 'CG', ward: 'DV', street: 'Số 1' }
        const codes = []
        for (let i = 0; i < 11; i++) codes.push((await L.post('/account/addresses', body, { token: t })).status)
        return [codes.slice(0, 10).every((c) => c === 201) && codes[10] === 400, `mã trả về: ${codes.join(',')}`]
      },
    },

    // ---------------- 1.3 GUI ----------------
    {
      sec: '1.3', gui: true, title: 'Trang đăng nhập hiển thị lỗi khi sai mật khẩu',
      input: 'customer@shoestore.vn / sai',
      steps: '1. Mở /login trên Chrome\n2. Nhập email, mật khẩu sai\n3. Bấm Đăng nhập',
      expected: 'Hiển thị thông báo đỏ “Email hoặc mật khẩu không đúng”, vẫn ở trang đăng nhập',
      async run() {
        const p = await L.openPage('/login')
        await L.uiLogin(p, 'customer@shoestore.vn', 'saimatkhau')
        const ok = await L.visible(p.getByText('Email hoặc mật khẩu không đúng'), 5000)
        const url = p.url(); await p.closeAll()
        return [ok && url.endsWith('/login'), `thông báo hiển thị=${ok}, URL=${url}`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Đăng nhập thành công trên giao diện',
      input: 'customer@shoestore.vn / password',
      steps: '1. Mở /login\n2. Nhập đúng thông tin, bấm Đăng nhập',
      expected: 'Chuyển về trang chủ, header hiển thị “Xin chào, Ánh”',
      async run() {
        const p = await L.openPage('/login')
        await L.uiLogin(p, 'customer@shoestore.vn')
        const ok = await L.visible(p.getByText('Xin chào, Ánh'), 8000)
        const url = p.url(); await p.closeAll()
        return [ok, `header "Xin chào, Ánh" hiển thị=${ok}, URL=${url}`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Form đăng ký kiểm tra nhập lại mật khẩu',
      input: 'Mật khẩu abc12345, nhập lại abc99999',
      steps: '1. Mở /register\n2. Điền form, nhập lại mật khẩu khác\n3. Bấm Đăng ký',
      expected: 'Hiển thị “Mật khẩu nhập lại không khớp”, không gửi yêu cầu đăng ký',
      async run() {
        const p = await L.openPage('/register')
        await p.getByLabel('Họ và tên').fill('Test GUI')
        await p.getByLabel('Email').fill(`gui_${L.uid()}@example.com`)
        await p.getByLabel('Mật khẩu', { exact: true }).fill('abc12345')
        await p.getByLabel('Nhập lại mật khẩu').fill('abc99999')
        await p.getByRole('button', { name: 'Đăng ký' }).click()
        const ok = await L.visible(p.getByText('Mật khẩu nhập lại không khớp'), 5000)
        await p.closeAll()
        return [ok, `thông báo hiển thị=${ok}`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Khu tài khoản khách hàng hiển thị đủ các mục',
      input: 'Đã đăng nhập customer@shoestore.vn',
      steps: '1. Mở /account\n2. Kiểm tra menu và form thông tin',
      expected: 'Có các mục Thông tin tài khoản, Đơn hàng của tôi, Sổ địa chỉ, Đổi mật khẩu; email hiển thị ở chế độ chỉ đọc',
      async run() {
        const p = await L.openPage('/account', { token: await L.login('customer@shoestore.vn') })
        const tabs = []
        for (const t of ['Thông tin tài khoản', 'Đơn hàng của tôi', 'Sổ địa chỉ', 'Đổi mật khẩu']) tabs.push(await p.getByRole('link', { name: t }).isVisible().catch(() => false))
        const emailDisabled = await p.getByLabel('Email').isDisabled().catch(() => false)
        await p.closeAll()
        return [tabs.every(Boolean) && emailDisabled, `menu: ${tabs.join('/')}, email chỉ đọc=${emailDisabled}`]
      },
    },

    // ---------------- 1.4 Security ----------------
    {
      sec: '1.4', title: 'Mật khẩu được băm bằng password_hash (bcrypt)',
      input: 'Tài khoản vừa đăng ký với mật khẩu abc12345',
      steps: '1. Đăng ký\n2. Đọc users.password_hash trong CSDL',
      expected: 'Không lưu mật khẩu gốc; hash dạng bcrypt bắt đầu bằng $2y$',
      async run() {
        const email = `hs_${L.uid()}@example.com`
        await reg(email)
        const h = L.sql(`SELECT password_hash FROM users WHERE email='${email}'`)
        return [h.startsWith('$2y$') && !h.includes('abc12345'), `hash = ${h.slice(0, 12)}… (dài ${h.length})`]
      },
    },
    {
      sec: '1.4', title: 'Token đăng nhập chỉ lưu dạng SHA-256',
      input: 'Token nhận được khi đăng nhập',
      steps: '1. Đăng nhập\n2. Tìm token gốc và SHA-256 của token trong bảng api_tokens',
      expected: 'CSDL không chứa token gốc, chỉ chứa SHA-256 của token',
      async run() {
        const t = await L.login('binh@example.com')
        const plain = L.sqlNum(`SELECT COUNT(*) FROM api_tokens WHERE token_hash='${t}'`)
        const hashed = L.sqlNum(`SELECT COUNT(*) FROM api_tokens WHERE token_hash=SHA2('${t}',256)`)
        return [plain === 0 && hashed === 1, `bản ghi chứa token gốc=${plain}, chứa SHA-256=${hashed}`]
      },
    },
    {
      sec: '1.4', title: 'Khóa đăng nhập tạm thời sau 5 lần sai (chống dò mật khẩu)',
      input: 'binh@example.com, mật khẩu sai 6 lần, sau đó mật khẩu đúng',
      steps: '1. Đăng nhập sai 6 lần liên tiếp\n2. Đăng nhập bằng mật khẩu đúng',
      expected: 'Lần 1–5: 401; lần 6: 429 “nhập sai quá nhiều lần”; mật khẩu đúng cũng bị chặn trong 15 phút',
      keepRateLimit: true,
      async run() {
        const codes = []
        for (let i = 0; i < 6; i++) codes.push((await L.post('/auth/login', { email: 'binh@example.com', password: 'wrong' })).status)
        const right = await L.post('/auth/login', { email: 'binh@example.com', password: 'password' })
        return [codes.slice(0, 5).every((c) => c === 401) && codes[5] === 429 && right.status === 429, `mã trả về: ${codes.join(',')}; đúng MK: ${right.status}`]
      },
    },
    {
      sec: '1.4', title: 'Quên mật khẩu không tiết lộ email có tồn tại hay không',
      input: 'Email có thật và email không tồn tại',
      steps: '1. POST /auth/forgot-password với 2 email',
      expected: 'Cả hai trả HTTP 200 với cùng một thông báo; chỉ email có thật được gửi thư',
      async run() {
        const a = await L.post('/auth/forgot-password', { email: 'cuc@example.com' })
        const b = await L.post('/auth/forgot-password', { email: `khongco_${L.uid()}@example.com` })
        return [a.status === 200 && b.status === 200 && a.json.message === b.json.message, `${a.status}/${b.status}, cùng thông báo=${a.json?.message === b.json?.message}`]
      },
    },
    {
      sec: '1.4', title: 'Tài khoản khách hàng không vào được trang quản trị',
      input: 'customer@shoestore.vn / password',
      steps: '1. POST /admin/auth/login\n2. Dùng token khách gọi GET /admin/products',
      expected: 'Đăng nhập quản trị bị từ chối 403; API quản trị trả 403',
      async run() {
        const r = await L.post('/admin/auth/login', { email: 'customer@shoestore.vn', password: 'password' })
        const a = await L.get('/admin/products', { token: await L.login('customer@shoestore.vn') })
        return [r.status === 403 && a.status === 403, `admin login ${r.status}; /admin/products ${a.status}`]
      },
    },
    {
      sec: '1.4', title: 'Không sửa/xóa được địa chỉ của người khác',
      input: 'Địa chỉ id của customer@shoestore.vn; token của binh@example.com',
      steps: '1. Bình gọi PUT và DELETE /account/addresses/{id của Ánh}',
      expected: 'HTTP 404, địa chỉ của Ánh không bị thay đổi',
      async run() {
        const id = L.sqlNum("SELECT a.id FROM addresses a JOIN users u ON u.id=a.user_id WHERE u.email='customer@shoestore.vn' LIMIT 1")
        const t = await L.login('binh@example.com')
        const body = { recipient_name: 'Hacker', phone: '0912345678', province: 'x', district: 'x', ward: 'x', street: 'x' }
        const u = await L.put(`/account/addresses/${id}`, body, { token: t })
        const d = await L.del(`/account/addresses/${id}`, { token: t })
        const name = L.sql(`SELECT recipient_name FROM addresses WHERE id=${id}`)
        return [u.status === 404 && d.status === 404 && name !== 'Hacker', `PUT ${u.status}, DELETE ${d.status}, tên người nhận vẫn là "${name}"`]
      },
    },
    {
      sec: '1.4', title: 'Tài khoản bị khóa không đăng nhập được',
      input: 'Tài khoản status=locked',
      steps: '1. Khóa tài khoản trong CSDL\n2. Đăng nhập',
      expected: 'HTTP 403 “Tài khoản đã bị khóa…”',
      async run() {
        const email = `lk_${L.uid()}@example.com`
        await reg(email)
        L.sql(`UPDATE users SET status='locked' WHERE email='${email}'`)
        const r = await L.post('/auth/login', { email, password: 'abc12345' })
        return [r.status === 403, `HTTP ${r.status} "${r.json?.message}"`]
      },
    },
    {
      sec: '1.4', title: 'Gửi dữ liệu sai kiểu (mảng) không gây lỗi máy chủ',
      input: '{"email": ["a@b.c"], "password": {"x":1}}',
      steps: '1. POST /auth/login với email là mảng, password là object',
      expected: 'HTTP 422 “Giá trị không hợp lệ”, không phát sinh lỗi 500',
      async run() {
        const r = await L.post('/auth/login', { email: ['a@b.c'], password: { x: 1 } })
        return [r.status === 422, `HTTP ${r.status}; ${JSON.stringify(r.json?.errors)}`]
      },
    },

    // ---------------- 1.5 Performance ----------------
    {
      sec: '1.5', title: 'Thời gian phản hồi đăng nhập',
      input: '10 lần đăng nhập liên tiếp',
      steps: '1. Gọi POST /auth/login 10 lần, đo thời gian',
      expected: 'Thời gian trung bình < 1 giây',
      async run() {
        const ms = []
        for (let i = 0; i < 10; i++) ms.push((await L.post('/auth/login', { email: 'staff2@shoestore.vn', password: 'password' })).ms)
        const avg = Math.round(ms.reduce((a, b) => a + b) / ms.length)
        return [avg < 1000, `trung bình ${avg} ms, lớn nhất ${Math.max(...ms)} ms`]
      },
    },

    // ---------------- 1.6 Data ----------------
    {
      sec: '1.6', title: 'Lưu và hiển thị đúng tiếng Việt có dấu (utf8mb4)',
      input: 'Họ tên: “Đặng Thị Hồng Nhung – Ỹ Ữ”',
      steps: '1. Đăng ký với họ tên tiếng Việt\n2. Đọc lại qua /auth/me và trong CSDL',
      expected: 'Họ tên giữ nguyên dấu ở cả API và CSDL',
      async run() {
        const name = 'Đặng Thị Hồng Nhung – Ỹ Ữ'
        const email = `vn_${L.uid()}@example.com`
        const t = (await reg(email, { full_name: name })).json.data.token
        const me = await L.get('/auth/me', { token: t })
        const db = L.sql(`SELECT full_name FROM users WHERE email='${email}'`)
        return [me.json?.data?.full_name === name && db === name, `API: "${me.json?.data?.full_name}", CSDL: "${db}"`]
      },
    },
    {
      sec: '1.6', title: 'Xóa địa chỉ mặc định tự chọn địa chỉ khác làm mặc định',
      input: '2 địa chỉ, xóa địa chỉ đang mặc định',
      steps: '1. Thêm 2 địa chỉ (địa chỉ 1 mặc định)\n2. Xóa địa chỉ 1',
      expected: 'Địa chỉ còn lại tự động trở thành mặc định (luôn có đúng 1 địa chỉ mặc định)',
      async run() {
        const t = (await reg(`dd_${L.uid()}@example.com`)).json.data.token
        const body = { recipient_name: 'Người Nhận', phone: '0912345678', province: 'HN', district: 'CG', ward: 'DV', street: 'Số 1' }
        const a1 = (await L.post('/account/addresses', body, { token: t })).json.data
        await L.post('/account/addresses', body, { token: t })
        const list = (await L.del(`/account/addresses/${a1.id}`, { token: t })).json.data
        return [list.length === 1 && list[0].is_default === true, `còn ${list.length} địa chỉ, mặc định=${list[0]?.is_default}`]
      },
    },
  ],
}
