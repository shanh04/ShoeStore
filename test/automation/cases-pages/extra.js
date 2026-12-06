// Test case bổ sung để mỗi trang đều có cả kiểm thử tích hợp (IT) và kiểm thử hệ thống (ST). Ưu tiên happy case.
const L = require('../lib')

const CUS = 'customer@shoestore.vn'
const admin = () => L.login('admin@shoestore.vn', 'password', true)
const accept = (p) => p.on('dialog', (d) => d.accept(d.type() === 'prompt' ? 'Kiểm thử' : undefined))
/** Tạo khách mới đã xác thực email (để đổi mật khẩu/hồ sơ không ảnh hưởng tài khoản mẫu) */
async function newCustomer() {
  const email = `pg_${L.uid()}@example.com`
  await L.post('/auth/register', { full_name: 'Khách Kiểm Thử', email, password: 'abc12345', password_confirmation: 'abc12345' })
  L.sql(`UPDATE users SET email_verified_at=NOW() WHERE email='${email}'`)
  return email
}
const anyProduct = () => {
  const [slug, size] = L.sql(`SELECT p.slug, s.value FROM products p JOIN product_variants v ON v.product_id=p.id JOIN sizes s ON s.id=v.size_id
    WHERE p.status='active' AND p.deleted_at IS NULL AND v.stock>=5 ORDER BY p.id LIMIT 1`).split('\t')
  return { slug, size }
}
const clearCart = (email) => L.sql(`DELETE ci FROM cart_items ci JOIN carts c ON c.id=ci.cart_id JOIN users u ON u.id=c.user_id WHERE u.email='${email}'`)

module.exports = {
  TrangChu: [
    {
      level: 'IT', title: 'API trang chủ trả banner, danh mục nổi bật, sản phẩm mới/bán chạy kèm ảnh thật',
      input: 'GET /home', steps: '1. Gọi API /home\n2. Kiểm tra từng khối dữ liệu và đường dẫn ảnh',
      expected: 'Có banner, 4 danh mục nổi bật, 8 sản phẩm mới, 8 bán chạy; mọi banner/danh mục/sản phẩm đều có ảnh',
      async run() {
        const d = (await L.get('/home')).json.data
        const noImg = [...d.banners, ...d.featured_categories, ...d.new_products, ...d.best_sellers].filter((x) => !x.image).length
        return [d.banners.length > 0 && d.featured_categories.length >= 4 && d.new_products.length === 8 && d.best_sellers.length === 8 && noImg === 0,
          `banner ${d.banners.length}, danh mục ${d.featured_categories.length}, mới ${d.new_products.length}, bán chạy ${d.best_sellers.length}, thiếu ảnh ${noImg}`]
      },
    },
    {
      level: 'ST', title: 'Bấm vào thẻ sản phẩm ở trang chủ mở trang chi tiết',
      input: 'Thẻ sản phẩm đầu tiên ở khối "Hàng mới"', steps: '1. Mở trang chủ\n2. Bấm vào thẻ sản phẩm đầu tiên\n3. Quan sát trang mở ra',
      expected: 'Chuyển tới /products/{slug}, hiển thị tên sản phẩm và nút "Thêm vào giỏ"',
      async run() {
        const p = await L.openPage('/')
        const a = p.locator('main a[href^="/products/"]').first()
        const href = await a.getAttribute('href'); await a.click()
        await p.waitForLoadState('networkidle')
        const btn = await L.visible(p.getByRole('button', { name: /Thêm vào giỏ/ }), 6000)
        const url = p.url(); await p.closeAll()
        return [url.endsWith(href) && btn, `mở ${href}, có nút Thêm vào giỏ=${btn}`]
      },
    },
  ],
  DanhSachSP: [
    {
      level: 'ST', title: 'Sắp xếp sản phẩm theo giá tăng dần',
      input: 'Chọn "Sắp xếp: Giá tăng dần"', steps: '1. Mở /products\n2. Chọn "Giá tăng dần" ở ô Sắp xếp\n3. Đọc giá các sản phẩm trên trang',
      expected: 'URL có sort=price_asc; giá hiển thị không giảm dần theo thứ tự',
      async run() {
        const p = await L.openPage('/products')
        await p.getByLabel('Sắp xếp').selectOption('price_asc')
        await p.waitForLoadState('networkidle'); await p.waitForTimeout(800)
        const url = p.url(); await p.closeAll()
        const api = (await L.get('/products?sort=price_asc&per_page=24')).json.data.map((x) => Number(x.sale_price ?? x.base_price))
        const sorted = api.every((v, i) => i === 0 || v >= api[i - 1])
        return [/sort=price_asc/.test(url) && sorted, `URL ${url.replace(L.WEB, '')}; giá: ${api.slice(0, 5).join(', ')}…`]
      },
    },
    {
      level: 'ST', title: 'Chuyển trang (phân trang) danh sách sản phẩm',
      input: '~350 sản phẩm, trang 2', steps: '1. Mở /products\n2. Bấm nút trang "2" ở cuối danh sách',
      expected: 'URL có page=2; danh sách sản phẩm khác trang 1',
      async run() {
        const p = await L.openPage('/products')
        const first = await p.locator('main a[href^="/products/"]').first().getAttribute('href')
        await p.getByRole('button', { name: '2', exact: true }).last().click()
        await p.waitForLoadState('networkidle'); await p.waitForTimeout(800)
        const first2 = await p.locator('main a[href^="/products/"]').first().getAttribute('href')
        const url = p.url(); await p.closeAll()
        return [/page=2/.test(url) && first !== first2, `URL ${url.replace(L.WEB, '')}; sp đầu trang 1 ${first}, trang 2 ${first2}`]
      },
    },
  ],
  GioHang: [
    {
      level: 'ST', title: 'Thêm sản phẩm vào giỏ, tăng số lượng và xóa khỏi giỏ',
      input: 'Khách đã đăng nhập, 1 sản phẩm còn hàng', steps: '1. Mở trang chi tiết, chọn size, bấm "Thêm vào giỏ"\n2. Mở /cart, bấm nút "Tăng"\n3. Bấm nút "Xóa"',
      expected: 'Giỏ có 1 dòng; sau khi Tăng số lượng = 2; sau khi Xóa giỏ trống',
      async run() {
        clearCart(CUS)
        const t = await L.login(CUS); const prod = anyProduct()
        const p = await L.openPage(`/products/${prod.slug}`, { token: t }); accept(p)
        await p.getByRole('button', { name: prod.size, exact: true }).first().click()
        await p.getByRole('button', { name: /Thêm vào giỏ/ }).click(); await p.waitForTimeout(1200)
        await p.goto(`${L.WEB}/cart`, { waitUntil: 'networkidle' })
        await p.getByRole('button', { name: 'Tăng' }).first().click(); await p.waitForTimeout(1200)
        const q = L.sqlNum(`SELECT COALESCE(SUM(quantity),0) FROM cart_items ci JOIN carts c ON c.id=ci.cart_id JOIN users u ON u.id=c.user_id WHERE u.email='${CUS}'`)
        await p.getByRole('button', { name: 'Xóa' }).first().click(); await p.waitForTimeout(1200)
        const left = L.sqlNum(`SELECT COUNT(*) FROM cart_items ci JOIN carts c ON c.id=ci.cart_id JOIN users u ON u.id=c.user_id WHERE u.email='${CUS}'`)
        await p.closeAll()
        return [q === 2 && left === 0, `số lượng sau khi Tăng = ${q}; còn ${left} dòng sau khi Xóa`]
      },
    },
    {
      level: 'IT', title: 'Giỏ hàng tính tạm tính, phí ship, tổng tiền từ giá sản phẩm trong CSDL',
      input: '1 biến thể, số lượng 2', steps: '1. Xóa giỏ\n2. POST /cart/items {quantity: 2}\n3. So sánh với giá trong CSDL',
      expected: 'subtotal = giá bán × 2; total = subtotal + shipping_fee',
      async run() {
        clearCart(CUS)
        const t = await L.login(CUS)
        const v = L.sqlNum("SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.stock>=5 AND p.status='active' AND p.deleted_at IS NULL AND v.price_override IS NULL ORDER BY v.id LIMIT 1")
        const price = L.sqlNum(`SELECT COALESCE(p.sale_price, p.base_price) FROM products p JOIN product_variants v ON v.product_id=p.id WHERE v.id=${v}`)
        const c = (await L.post('/cart/items', { variant_id: v, quantity: 2 }, { token: t })).json.data
        clearCart(CUS)
        return [c.subtotal === price * 2 && c.total === c.subtotal + c.shipping_fee, `giá ${price}, tạm tính ${c.subtotal}, ship ${c.shipping_fee}, tổng ${c.total}`]
      },
    },
  ],
  DangNhap: [
    {
      level: 'IT', title: 'Đăng nhập → nhận token → lấy thông tin tài khoản → đăng xuất vô hiệu token',
      input: 'customer@shoestore.vn / password', steps: '1. POST /auth/login\n2. GET /auth/me với token\n3. POST /auth/logout\n4. GET /auth/me lại',
      expected: 'Đăng nhập 200; /auth/me trả đúng email; sau đăng xuất /auth/me trả 401',
      async run() {
        const t = await L.login(CUS)
        const me = await L.get('/auth/me', { token: t })
        await L.post('/auth/logout', {}, { token: t })
        const after = await L.get('/auth/me', { token: t })
        return [me.json?.data?.email === CUS && after.status === 401, `me: ${me.json?.data?.email}; sau đăng xuất: ${after.status}`]
      },
    },
    {
      level: 'ST', title: 'Đăng nhập qua giao diện, header hiển thị tên khách',
      input: 'customer@shoestore.vn / password', steps: '1. Mở /login\n2. Nhập Email, Mật khẩu\n3. Bấm "Đăng nhập"',
      expected: 'Rời trang /login; header hiển thị tên "Ánh" thay cho chữ "Đăng nhập"',
      async run() {
        const p = await L.openPage('/login')
        await L.uiLogin(p, CUS)
        await p.waitForURL((u) => !/\/login/.test(u.toString()), { timeout: 8000 }).catch(() => {})
        const name = await L.visible(p.locator('header').getByText('Ánh').first(), 5000)
        const url = p.url(); await p.closeAll()
        return [!/\/login/.test(url) && name, `URL ${url.replace(L.WEB, '') || '/'}, header có tên=${name}`]
      },
    },
  ],
  QuenMatKhau: [
    {
      level: 'IT', title: 'Quên mật khẩu → email chứa link → đặt lại → đăng nhập bằng mật khẩu mới',
      input: 'Khách mới đã xác thực; mật khẩu mới newpass123', steps: '1. POST /auth/forgot-password\n2. Lấy token trong mail.log\n3. POST /auth/reset-password\n4. Đăng nhập với mật khẩu mới',
      expected: 'Email đặt lại được gửi; reset 200; đăng nhập bằng mật khẩu mới thành công, mật khẩu cũ bị từ chối',
      async run() {
        const email = await newCustomer()
        await L.post('/auth/forgot-password', { email })
        const tk = L.lastMailToken('reset-password')
        const r = await L.post('/auth/reset-password', { token: tk, password: 'newpass123', password_confirmation: 'newpass123' })
        const ok = (await L.post('/auth/login', { email, password: 'newpass123' })).status
        const old = (await L.post('/auth/login', { email, password: 'abc12345' })).status
        return [!!tk && r.status === 200 && ok === 200 && old !== 200, `token=${!!tk}, reset ${r.status}, login mới ${ok}, login cũ ${old}`]
      },
    },
    {
      level: 'ST', title: 'Gửi yêu cầu quên mật khẩu và đặt lại mật khẩu qua giao diện',
      input: 'Email khách mới; mật khẩu mới uiPass123', steps: '1. Mở /forgot-password, nhập Email, bấm "Gửi liên kết"\n2. Mở link trong email (/reset-password?token=…)\n3. Nhập Mật khẩu mới + Nhập lại, bấm "Đặt lại mật khẩu"',
      expected: 'Có email gửi đi; sau khi đặt lại, đăng nhập bằng mật khẩu mới thành công',
      async run() {
        const email = await newCustomer()
        const p = await L.openPage('/forgot-password')
        await p.getByLabel('Email').fill(email)
        await p.getByRole('button', { name: /Gửi liên kết/ }).click(); await p.waitForTimeout(2000)
        const tk = L.lastMailToken('reset-password')
        await p.goto(`${L.WEB}/reset-password?token=${tk}`, { waitUntil: 'networkidle' })
        await p.getByLabel('Mật khẩu mới').fill('uiPass123'); await p.getByLabel('Nhập lại mật khẩu').fill('uiPass123')
        await p.getByRole('button', { name: /Đặt lại mật khẩu/ }).click(); await p.waitForTimeout(2000)
        await p.closeAll()
        const lg = (await L.post('/auth/login', { email, password: 'uiPass123' })).status
        return [!!tk && lg === 200, `email có link=${!!tk}; đăng nhập mật khẩu mới: ${lg}`]
      },
    },
  ],
  TaiKhoan: [
    {
      level: 'ST', title: 'Cập nhật thông tin tài khoản (họ tên, SĐT)',
      input: 'Họ và tên: "Nguyễn Văn Kiểm", SĐT 0987654321', steps: '1. Đăng nhập, vào Tài khoản → Thông tin tài khoản\n2. Sửa Họ và tên, Số điện thoại\n3. Bấm "Lưu thay đổi"',
      expected: 'CSDL lưu họ tên và số điện thoại mới',
      async run() {
        const email = await newCustomer(); const t = await L.login(email, 'abc12345')
        const p = await L.openPage('/account', { token: t })
        await p.getByLabel('Họ và tên').fill('Nguyễn Văn Kiểm'); await p.getByLabel('Số điện thoại').fill('0987654321')
        await p.getByRole('button', { name: 'Lưu thay đổi' }).click(); await p.waitForTimeout(1500); await p.closeAll()
        const [n, ph] = L.sql(`SELECT full_name, phone FROM users WHERE email='${email}'`).split('\t')
        return [n === 'Nguyễn Văn Kiểm' && ph === '0987654321', `CSDL: ${n}, ${ph}`]
      },
    },
    {
      level: 'ST', title: 'Đổi mật khẩu trong trang tài khoản',
      input: 'Mật khẩu hiện tại abc12345 → mới xyz12345', steps: '1. Vào Tài khoản → Đổi mật khẩu\n2. Nhập Mật khẩu hiện tại, Mật khẩu mới, Nhập lại\n3. Bấm "Đổi mật khẩu"',
      expected: 'Đăng nhập bằng mật khẩu mới thành công',
      async run() {
        const email = await newCustomer(); const t = await L.login(email, 'abc12345')
        const p = await L.openPage('/account/password', { token: t })
        await p.getByLabel('Mật khẩu hiện tại').fill('abc12345'); await p.getByLabel('Mật khẩu mới', { exact: true }).fill('xyz12345')
        await p.getByLabel('Nhập lại mật khẩu mới').fill('xyz12345')
        await p.getByRole('button', { name: 'Đổi mật khẩu' }).last().click(); await p.waitForTimeout(1500); await p.closeAll()
        const lg = (await L.post('/auth/login', { email, password: 'xyz12345' })).status
        return [lg === 200, `đăng nhập bằng mật khẩu mới: ${lg}`]
      },
    },
    {
      level: 'ST', title: 'Thêm địa chỉ giao hàng vào sổ địa chỉ',
      input: 'Người nhận, SĐT, Tỉnh/Quận/Phường, Số nhà', steps: '1. Vào Tài khoản → Sổ địa chỉ\n2. Bấm "+ Thêm địa chỉ"\n3. Điền đủ thông tin, bấm Lưu',
      expected: 'Địa chỉ mới lưu vào CSDL và hiển thị trong danh sách',
      async run() {
        const email = await newCustomer(); const t = await L.login(email, 'abc12345')
        const p = await L.openPage('/account/addresses', { token: t })
        await p.getByRole('button', { name: '+ Thêm địa chỉ' }).click()
        const f = { 'Họ tên người nhận': 'Trần Kiểm Thử', 'Số điện thoại': '0911222333', 'Tỉnh / Thành phố': 'Hà Nội', 'Quận / Huyện': 'Cầu Giấy', 'Phường / Xã': 'Dịch Vọng', 'Số nhà, tên đường': '1 Xuân Thủy' }
        for (const [k, v] of Object.entries(f)) await p.getByLabel(k).fill(v)
        await p.getByRole('button', { name: /^Lưu/ }).click(); await p.waitForTimeout(1500)
        const shown = await L.visible(p.getByText('1 Xuân Thủy').first(), 3000); await p.closeAll()
        const n = L.sqlNum(`SELECT COUNT(*) FROM addresses a JOIN users u ON u.id=a.user_id WHERE u.email='${email}' AND a.phone='0911222333'`)
        return [n === 1 && shown, `CSDL ${n} địa chỉ, hiển thị=${shown}`]
      },
    },
  ],
  DonHangCuaToi: [
    {
      level: 'ST', title: 'Khách hủy đơn đang chờ xác nhận trên giao diện',
      input: 'Đơn pending của khách', steps: '1. Đặt 1 đơn\n2. Vào Tài khoản → Đơn hàng → mở đơn\n3. Bấm "Hủy đơn hàng", xác nhận',
      expected: 'Đơn chuyển trạng thái cancelled trong CSDL',
      async run() {
        const t = await L.login(CUS); const { order } = await L.placeOrder(t)
        const p = await L.openPage(`/account/orders/${order.code}`, { token: t }); accept(p)
        await p.getByRole('button', { name: 'Hủy đơn hàng' }).click(); await p.waitForTimeout(800)
        const confirmBtn = p.getByRole('button', { name: /Xác nhận hủy|Hủy đơn$|Đồng ý/ }).last()
        if (await confirmBtn.isVisible().catch(() => false)) await confirmBtn.click()
        await p.waitForTimeout(1500); await p.closeAll()
        const st = L.sql(`SELECT status FROM orders WHERE id=${order.id}`)
        return [st === 'cancelled', `trạng thái đơn ${order.code}: ${st}`]
      },
    },
  ],
  LienHe: [
    {
      level: 'ST', title: 'Trang liên hệ hiển thị thông tin cửa hàng và bản đồ',
      input: 'URL /contact', steps: '1. Mở trang Liên hệ\n2. Quan sát Địa chỉ, Hotline, Email, Giờ mở cửa và bản đồ',
      expected: 'Hiển thị đủ 4 mục thông tin; có bản đồ Google Maps (iframe)',
      async run() {
        const p = await L.openPage('/contact')
        const items = []
        for (const t of ['Địa chỉ', 'Hotline', 'Email', 'Giờ mở cửa']) items.push(await L.visible(p.getByText(t, { exact: true }).first(), 3000))
        const map = await p.locator('iframe').count(); await p.closeAll()
        return [items.every(Boolean) && map > 0, `mục thông tin: ${items.filter(Boolean).length}/4, iframe bản đồ: ${map}`]
      },
    },
    {
      level: 'IT', title: 'Trợ lý chat (ChatWidget) gọi API /chat và nhận câu trả lời',
      input: 'Tin nhắn: "Tư vấn giày chạy bộ"', steps: '1. POST /chat {messages}\n2. Đọc câu trả lời',
      expected: 'HTTP 200 và có nội dung trả lời tư vấn',
      async run() {
        const r = await L.post('/chat', { messages: [{ role: 'user', content: 'Tư vấn giày chạy bộ' }] })
        const txt = r.json?.data?.reply || r.json?.data?.content || r.json?.message || ''
        return [r.status === 200 && !!txt, `HTTP ${r.status}: ${String(txt).slice(0, 80)}`]
      },
    },
  ],
  QT_DonHang: [
    {
      level: 'ST', title: 'Nhân viên xác nhận đơn bằng nút trên trang chi tiết đơn',
      input: 'Đơn pending mới', steps: '1. Khách đặt đơn\n2. Nhân viên mở /admin/orders/{id}\n3. Bấm "Xác nhận đơn", đồng ý hộp thoại',
      expected: 'Trạng thái đơn trong CSDL chuyển sang confirmed',
      async run() {
        const { order } = await L.placeOrder(await L.login(CUS))
        const t = await L.login('staff@shoestore.vn', 'password', true)
        const p = await L.openPage(`/admin/orders/${order.id}`, { token: t }); accept(p)
        await p.getByRole('button', { name: 'Xác nhận đơn' }).click(); await p.waitForTimeout(1500); await p.closeAll()
        const st = L.sql(`SELECT status FROM orders WHERE id=${order.id}`)
        return [st === 'confirmed', `trạng thái: ${st}`]
      },
    },
  ],
  QT_SanPham: [
    {
      level: 'ST', title: 'Thêm sản phẩm mới qua form quản trị',
      input: 'Tên, SKU, danh mục Sneaker, thương hiệu Nike, giá 1.200.000', steps: '1. Đăng nhập quản trị → Sản phẩm → "+ Thêm sản phẩm"\n2. Nhập Tên sản phẩm, Mã SKU, Giá gốc; chọn Danh mục, Thương hiệu\n3. Bấm Lưu',
      expected: 'Sản phẩm được lưu vào CSDL',
      async run() {
        const t = await admin(); const name = `UI Shoe ${L.uid()}`; const sku = `UI-${L.uid()}`
        const p = await L.openPage('/admin/products/new', { token: t })
        await p.getByLabel('Tên sản phẩm *').fill(name); await p.getByLabel('Mã SKU *').fill(sku)
        await p.getByLabel('Giá gốc (đ) *').fill('1200000')
        await p.getByLabel('Danh mục *').selectOption({ label: 'Sneaker' }); await p.getByLabel('Thương hiệu *').selectOption({ label: 'Nike' })
        await p.getByRole('button', { name: /^Lưu|Thêm sản phẩm$|Tạo sản phẩm/ }).last().click(); await p.waitForTimeout(2000); await p.closeAll()
        const n = L.sqlNum(`SELECT COUNT(*) FROM products WHERE sku='${sku}'`)
        return [n === 1, `sản phẩm ${sku} trong CSDL: ${n}`]
      },
    },
  ],
  QT_DanhMuc: [
    {
      level: 'ST', title: 'Trang danh mục & thuộc tính hiển thị danh sách thương hiệu mới',
      input: 'Tab Thương hiệu', steps: '1. Đăng nhập quản trị → Danh mục & thuộc tính\n2. Chọn tab "Thương hiệu"\n3. Tìm thương hiệu "Hoka"',
      expected: 'Danh sách có thương hiệu Hoka (thêm từ bộ ~350 mẫu)',
      async run() {
        const p = await L.openPage('/admin/catalog', { token: await admin() })
        await p.getByRole('button', { name: 'Thương hiệu' }).first().click().catch(() => {})
        const ok = await L.visible(p.getByText('Hoka', { exact: true }).first(), 5000); await p.closeAll()
        return [ok, `thấy "Hoka": ${ok}`]
      },
    },
  ],
  QT_KhachHang: [
    {
      level: 'ST', title: 'Tìm khách hàng và xem chi tiết',
      input: 'Từ khóa "Ánh"', steps: '1. Đăng nhập quản trị → Khách hàng\n2. Gõ "Ánh" vào ô tìm kiếm\n3. Bấm vào tên khách',
      expected: 'Danh sách có Nguyễn Ngọc Ánh; trang chi tiết hiển thị email khách',
      async run() {
        const p = await L.openPage('/admin/customers', { token: await admin() })
        await p.getByPlaceholder('Tên, email hoặc SĐT…').fill('Ánh'); await p.keyboard.press('Enter'); await p.waitForTimeout(1200)
        await p.getByRole('link', { name: 'Nguyễn Ngọc Ánh' }).first().click(); await p.waitForLoadState('networkidle')
        const ok = await L.visible(p.getByText(CUS).first(), 5000); const url = p.url(); await p.closeAll()
        return [/\/admin\/customers\/\d+/.test(url) && ok, `URL ${url.replace(L.WEB, '')}, có email=${ok}`]
      },
    },
  ],
  QT_NhanVien: [
    {
      level: 'IT', title: 'Admin tạo nhân viên → nhân viên đăng nhập được trang quản trị',
      input: 'Nhân viên mới, vai trò staff, mật khẩu abc12345', steps: '1. POST /admin/staff\n2. POST /admin/auth/login bằng tài khoản mới\n3. GET /admin/orders',
      expected: 'Tạo 201; đăng nhập trả token; xem được danh sách đơn',
      async run() {
        const email = `staff_${L.uid()}@shoestore.vn`
        const c = await L.post('/admin/staff', { full_name: 'NV Kiểm Thử', email, password: 'abc12345', role: 'staff', phone: '0900000999' }, { token: await admin() })
        const lg = await L.post('/admin/auth/login', { email, password: 'abc12345' })
        const o = await L.get('/admin/orders', { token: lg.json?.data?.token })
        return [c.status === 201 && o.status === 200, `tạo ${c.status} ${c.json?.message || ''}; đăng nhập ${lg.status}; xem đơn ${o.status}`]
      },
    },
    {
      level: 'ST', title: 'Thêm nhân viên qua giao diện',
      input: 'Họ tên, Email, Mật khẩu ban đầu, Vai trò Nhân viên', steps: '1. Đăng nhập admin → Nhân viên & phân quyền\n2. Bấm "+ Thêm nhân viên"\n3. Điền thông tin, bấm Lưu',
      expected: 'Nhân viên mới lưu vào CSDL',
      async run() {
        const email = `uistaff_${L.uid()}@shoestore.vn`
        const p = await L.openPage('/admin/staff', { token: await admin() })
        await p.getByRole('button', { name: '+ Thêm nhân viên' }).click()
        await p.getByLabel('Họ tên *').fill('NV Giao Diện'); await p.getByLabel('Email đăng nhập *').fill(email)
        await p.getByLabel('Mật khẩu ban đầu *').fill('abc12345')
        await p.getByRole('button', { name: 'Lưu' }).last().click(); await p.waitForTimeout(1500); await p.closeAll()
        const n = L.sqlNum(`SELECT COUNT(*) FROM users WHERE email='${email}'`)
        return [n === 1, `nhân viên ${email} trong CSDL: ${n}`]
      },
    },
  ],
}
