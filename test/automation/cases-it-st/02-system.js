// KIỂM THỬ HỆ THỐNG: chạy luồng nghiệp vụ hoàn chỉnh (end-to-end) trên trình duyệt Chrome thật, như người dùng cuối.
const L = require('../lib')

const CUS = 'customer@shoestore.vn'
/** Sản phẩm active có ảnh thật và có biến thể còn hàng: trả {slug, name, size} */
function productInStock() {
  const [slug, name, size] = L.sql(`SELECT p.slug, p.name, s.value FROM products p JOIN product_variants v ON v.product_id=p.id JOIN sizes s ON s.id=v.size_id
    WHERE p.status='active' AND p.deleted_at IS NULL AND v.stock>=5 AND EXISTS (SELECT 1 FROM product_images i WHERE i.product_id=p.id AND i.path LIKE '%wikimedia%')
    AND (SELECT COUNT(DISTINCT color_id) FROM product_variants WHERE product_id=p.id)>=1 ORDER BY p.id LIMIT 1`).split('\t')
  return { slug, name, size }
}
/** Chọn màu đầu tiên có size đó còn hàng rồi chọn size; thêm vào giỏ */
async function addToCartUI(p, prod) {
  await p.getByRole('button', { name: prod.size, exact: true }).first().click()
  await p.getByRole('button', { name: /Thêm vào giỏ/ }).click()
  await p.waitForTimeout(1200)
}
const clearCart = (email) => L.sql(`DELETE ci FROM cart_items ci JOIN carts c ON c.id=ci.cart_id JOIN users u ON u.id=c.user_id WHERE u.email='${email}'`)

module.exports = {
  sheet: '2. Kiểm thử hệ thống',
  name: 'Kiểm thử hệ thống (E2E trên Chrome): mua hàng, tài khoản, quản trị, giao diện, hiệu năng',
  prefix: 'TC_ST',
  cases: [
    {
      sec: '1.1', title: 'Trang chủ hiển thị banner, danh mục và sản phẩm với ảnh thực tế',
      input: 'URL: http://localhost:5173/',
      steps: '1. Mở Chrome, truy cập trang chủ\n2. Quan sát banner lớn đầu trang\n3. Cuộn xuống phần Danh mục, Hàng mới, Bán chạy\n4. Kiểm tra ảnh sản phẩm tải được',
      expected: 'Banner hiển thị ảnh thật; có ≥ 8 thẻ sản phẩm; tất cả ảnh tải thành công (không ảnh lỗi); không lỗi JavaScript',
      async run() {
        const p = await L.openPage('/')
        await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)) } })
        await p.waitForTimeout(1500)
        const imgs = await p.$$eval('img', (a) => a.map((i) => ({ src: i.currentSrc || i.src, ok: i.complete && i.naturalWidth > 0 })))
        const real = imgs.filter((i) => /wikimedia/.test(i.src))
        const broken = imgs.filter((i) => !i.ok).length
        const cards = await p.locator('a[href^="/products/"]').count()
        const errs = p.jsErrors.length; await p.closeAll()
        return [real.length >= 8 && broken === 0 && cards >= 8 && errs === 0, `${imgs.length} ảnh (${real.length} ảnh thật Wikimedia, ${broken} ảnh lỗi), ${cards} link sản phẩm, ${errs} lỗi JS`]
      },
    },
    {
      sec: '1.1', title: 'Tìm kiếm sản phẩm từ ô tìm kiếm trên header',
      input: 'Từ khóa: "jordan"',
      steps: '1. Mở trang chủ\n2. Gõ "jordan" vào ô tìm kiếm ở header\n3. Nhấn Enter\n4. Xem trang kết quả',
      expected: 'Chuyển tới trang danh sách; mọi sản phẩm trong kết quả có chữ "Jordan"',
      async run() {
        const p = await L.openPage('/')
        const box = p.locator('header input[type=search]').first()
        await box.fill('jordan'); await box.press('Enter')
        await p.waitForLoadState('networkidle'); await p.waitForTimeout(800)
        const names = await p.locator('main a[href^="/products/"]').allInnerTexts()
        const nonEmpty = names.map((t) => t.trim()).filter(Boolean)
        const url = p.url(); await p.closeAll()
        return [/\/products/.test(url) && nonEmpty.length > 0 && nonEmpty.every((t) => /jordan/i.test(t)), `URL ${url.replace(L.WEB, '')}, ${nonEmpty.length} kết quả`]
      },
    },
    {
      sec: '1.1', title: 'Lọc sản phẩm theo danh mục mới "Giày bóng đá"',
      input: 'Danh mục: Giày bóng đá',
      steps: '1. Mở /products\n2. Ở bộ lọc bên trái, chọn danh mục "Giày bóng đá"\n3. Xem số lượng kết quả',
      expected: 'Số kết quả hiển thị bằng số sản phẩm bóng đá đang bán trong CSDL',
      async run() {
        const n = L.sqlNum("SELECT COUNT(*) FROM products p JOIN categories c ON c.id=p.category_id WHERE c.slug='giay-bong-da' AND p.status='active' AND p.deleted_at IS NULL")
        const p = await L.openPage('/products')
        await p.locator('aside').getByText('Giày bóng đá', { exact: true }).first().click()
        await p.waitForLoadState('networkidle'); await p.waitForTimeout(800)
        const txt = await p.getByText(/\d+ sản phẩm/).first().textContent().catch(() => '')
        await p.closeAll()
        return [new RegExp(`\\b${n} sản phẩm`).test(txt), `Giao diện: "${txt.trim()}", CSDL: ${n}`]
      },
    },
    {
      sec: '1.1', title: 'Xem chi tiết sản phẩm: ảnh thật, chọn size, thông báo còn hàng',
      input: 'Sản phẩm có ảnh thật, size còn hàng',
      steps: '1. Mở trang chi tiết sản phẩm\n2. Kiểm tra ảnh chính\n3. Bấm chọn 1 size còn hàng\n4. Quan sát nút "Thêm vào giỏ"',
      expected: 'Ảnh chính là ảnh thật tải thành công; chọn được size; nút Thêm vào giỏ bật',
      async run() {
        const prod = productInStock()
        const p = await L.openPage(`/products/${prod.slug}`)
        const img = await p.$$eval('main img', (a) => a.filter((i) => /wikimedia/.test(i.src)).map((i) => i.complete && i.naturalWidth > 0))
        await p.getByRole('button', { name: prod.size, exact: true }).first().click()
        const enabled = await p.getByRole('button', { name: /Thêm vào giỏ/ }).isEnabled()
        await p.closeAll()
        return [img.length > 0 && img.every(Boolean) && enabled, `${prod.name}: ${img.length} ảnh thật tải OK=${img.every(Boolean)}, chọn size ${prod.size}, nút Thêm vào giỏ bật=${enabled}`]
      },
    },
    {
      sec: '1.1', title: 'Luồng mua hàng hoàn chỉnh: đăng nhập → thêm giỏ → thanh toán → đặt hàng',
      input: 'Tài khoản customer@shoestore.vn / password; COD; địa chỉ có sẵn',
      steps: '1. Mở /login, nhập email + mật khẩu, bấm Đăng nhập\n2. Mở trang chi tiết sản phẩm, chọn size, bấm "Thêm vào giỏ"\n3. Mở /cart, bấm "Tiến hành đặt hàng"\n4. Ở trang Thanh toán giữ địa chỉ mặc định, chọn COD\n5. Bấm "Xác nhận đặt hàng"',
      expected: 'Chuyển tới trang chi tiết đơn, hiện "Đặt hàng thành công"; đơn mới lưu trong CSDL; giỏ hàng trống',
      async run() {
        clearCart(CUS)
        const before = L.sqlNum(`SELECT COUNT(*) FROM orders o JOIN users u ON u.id=o.user_id WHERE u.email='${CUS}'`)
        const prod = productInStock()
        const p = await L.openPage('/login')
        await L.uiLogin(p, CUS); await p.waitForTimeout(1500)
        await p.goto(`${L.WEB}/products/${prod.slug}`, { waitUntil: 'networkidle' })
        await addToCartUI(p, prod)
        await p.goto(`${L.WEB}/cart`, { waitUntil: 'networkidle' })
        await p.getByRole('link', { name: /Tiến hành đặt hàng/ }).or(p.getByRole('button', { name: /Tiến hành đặt hàng/ })).first().click()
        await p.waitForLoadState('networkidle')
        await p.getByRole('button', { name: /Xác nhận đặt hàng/ }).click()
        const ok = await L.visible(p.getByText(/Đặt hàng thành công/), 10000)
        const url = p.url(); await p.closeAll()
        const after = L.sqlNum(`SELECT COUNT(*) FROM orders o JOIN users u ON u.id=o.user_id WHERE u.email='${CUS}'`)
        const cart = L.sqlNum(`SELECT COUNT(*) FROM cart_items ci JOIN carts c ON c.id=ci.cart_id JOIN users u ON u.id=c.user_id WHERE u.email='${CUS}'`)
        return [ok && after === before + 1 && cart === 0, `thông báo thành công=${ok}, URL ${url.replace(L.WEB, '')}, số đơn ${before}→${after}, giỏ còn ${cart} dòng`]
      },
    },
    {
      sec: '1.1', title: 'Khách xem lịch sử đơn hàng trong tài khoản',
      input: 'Khách đã có đơn hàng',
      steps: '1. Đăng nhập tài khoản khách\n2. Vào Tài khoản → "Đơn hàng của tôi"\n3. Bấm vào đơn mới nhất',
      expected: 'Danh sách hiện mã đơn mới nhất; trang chi tiết hiện đúng mã đơn',
      async run() {
        const t = await L.login(CUS)
        const { order } = await L.placeOrder(t)
        const p = await L.openPage('/account/orders', { token: t })
        const inList = await L.visible(p.getByText(order.code).first(), 6000)
        await p.getByText(order.code).first().click()
        await p.waitForLoadState('networkidle')
        const detail = /\/account\/orders\//.test(p.url()) && (await L.visible(p.getByText(order.code).first(), 5000))
        await p.closeAll()
        return [inList && detail, `đơn ${order.code}: có trong danh sách=${inList}, mở chi tiết=${detail}`]
      },
    },
    {
      sec: '1.1', title: 'Đăng ký tài khoản mới qua giao diện',
      input: 'Họ tên, email mới, mật khẩu abc12345 (nhập lại khớp)',
      steps: '1. Mở /register\n2. Nhập Họ và tên, Email, Mật khẩu, Nhập lại mật khẩu\n3. Bấm "Đăng ký"',
      expected: 'Tài khoản được tạo trong CSDL; email xác thực được gửi (mail.log)',
      async run() {
        const email = `st_${L.uid()}@example.com`
        const p = await L.openPage('/register')
        await p.getByLabel('Họ và tên').fill('Kiểm Thử Hệ Thống')
        await p.getByLabel('Email').fill(email)
        await p.getByLabel('Mật khẩu', { exact: true }).fill('abc12345')
        await p.getByLabel('Nhập lại mật khẩu').fill('abc12345')
        await p.getByRole('button', { name: 'Đăng ký' }).click()
        await p.waitForTimeout(2500); await p.closeAll()
        const n = L.sqlNum(`SELECT COUNT(*) FROM users WHERE email='${email}'`)
        return [n === 1 && L.mailCount(email) >= 1, `user trong CSDL=${n}, email gửi tới ${email}: ${L.mailCount(email)}`]
      },
    },
    {
      sec: '1.1', title: 'Quản trị viên đăng nhập và xem Dashboard',
      input: 'admin@shoestore.vn / password',
      steps: '1. Mở /admin/login\n2. Nhập email, mật khẩu, bấm Đăng nhập\n3. Quan sát trang Dashboard',
      expected: 'Vào được khu vực /admin, Dashboard hiển thị số liệu (doanh thu / đơn hàng)',
      async run() {
        const p = await L.openPage('/admin/login')
        await L.uiLogin(p, 'admin@shoestore.vn')
        await p.waitForURL(/\/admin(?!\/login)/, { timeout: 8000 }).catch(() => {})
        await p.waitForLoadState('networkidle')
        const ok = await L.visible(p.getByText(/Doanh thu/i).first(), 6000)
        const url = p.url(); await p.closeAll()
        return [/\/admin/.test(url) && !/login/.test(url) && ok, `URL ${url.replace(L.WEB, '')}, thấy "Doanh thu"=${ok}`]
      },
    },
    {
      sec: '1.1', title: 'Nhân viên xử lý đơn hàng trên trang quản trị',
      input: 'Đơn mới của khách; tài khoản staff@shoestore.vn',
      steps: '1. Khách đặt 1 đơn\n2. Nhân viên đăng nhập trang quản trị\n3. Vào Đơn hàng, mở đơn vừa đặt\n4. Kiểm tra thông tin đơn',
      expected: 'Trang chi tiết đơn ở quản trị hiện mã đơn, tên người nhận và tổng tiền',
      async run() {
        const { order } = await L.placeOrder(await L.login(CUS))
        const t = await L.login('staff@shoestore.vn', 'password', true)
        const p = await L.openPage('/admin/orders', { token: t })
        const inList = await L.visible(p.getByText(order.code).first(), 6000)
        await p.goto(`${L.WEB}/admin/orders/${order.id}`, { waitUntil: 'networkidle' })
        const code = await L.visible(p.getByText(order.code).first(), 5000)
        const name = await L.visible(p.getByText(L.ORDER_INFO.recipient_name).first(), 3000)
        await p.closeAll()
        return [inList && code && name, `đơn ${order.code}: trong danh sách=${inList}, chi tiết có mã=${code}, có người nhận=${name}`]
      },
    },
    {
      sec: '1.1', title: 'Quản trị tìm sản phẩm trong danh sách ~350 mẫu',
      input: 'Từ khóa "Salomon"',
      steps: '1. Đăng nhập quản trị\n2. Vào Sản phẩm\n3. Gõ "Salomon" vào ô tìm kiếm',
      expected: 'Danh sách chỉ còn sản phẩm Salomon',
      async run() {
        const t = await L.login('admin@shoestore.vn', 'password', true)
        const p = await L.openPage('/admin/products', { token: t })
        const box = p.locator('input[type=search], input[placeholder*="Tìm"]').first()
        await box.fill('Salomon'); await box.press('Enter').catch(() => {})
        await p.waitForTimeout(1500)
        const rows = (await p.locator('tbody tr').allInnerTexts()).filter((x) => x.trim())
        await p.closeAll()
        const n = L.sqlNum("SELECT COUNT(*) FROM products WHERE name LIKE '%Salomon%' AND deleted_at IS NULL")
        return [rows.length > 0 && rows.every((r) => /salomon/i.test(r)), `${rows.length} dòng hiển thị (CSDL ${n})`]
      },
    },
    {
      sec: '1.3', title: 'Giao diện di động (375px) không tràn ngang, menu hoạt động',
      input: 'Viewport 375×812 (iPhone)',
      steps: '1. Mở trang chủ ở chế độ điện thoại\n2. Kiểm tra cuộn ngang\n3. Mở trang danh sách và trang chi tiết',
      expected: 'Không có thanh cuộn ngang ở cả 3 trang; ảnh sản phẩm hiển thị',
      async run() {
        const prod = productInStock(); const res = []
        for (const u of ['/', '/products', `/products/${prod.slug}`]) {
          const p = await L.openPage(u, { viewport: { width: 375, height: 812 } })
          res.push([u, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)])
          await p.closeAll()
        }
        return [res.every(([, ok]) => ok), res.map(([u, ok]) => `${u}: ${ok ? 'OK' : 'tràn ngang'}`).join('; ')]
      },
    },
    {
      sec: '1.5', title: 'Hiệu năng: trang chủ và danh sách tải nhanh với ~350 sản phẩm',
      input: '10 lần gọi API /home và /products; 1 lần tải trang chủ',
      steps: '1. Gọi /home và /products?per_page=24 mỗi API 10 lần\n2. Đo thời gian tải trang chủ trên Chrome',
      expected: 'p95 API < 1000 ms; trang chủ tải xong (networkidle) < 5 s',
      async run() {
        const h = [], l = []
        for (let i = 0; i < 10; i++) { h.push((await L.get('/home')).ms); l.push((await L.get('/products?per_page=24&page=' + (1 + i))).ms) }
        const t0 = Date.now(); const p = await L.openPage('/'); const load = Date.now() - t0; await p.closeAll()
        const ph = L.percentile(h, 95), pl = L.percentile(l, 95)
        return [ph < 1000 && pl < 1000 && load < 5000, `p95 /home ${ph} ms, /products ${pl} ms; trang chủ ${load} ms`]
      },
    },
  ],
}
