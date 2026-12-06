// KIỂM THỬ TÍCH HỢP: kiểm tra phối hợp giữa các thành phần (API ↔ CSDL, module ↔ module, backend ↔ email).
const L = require('../lib')

const CUS = 'customer@shoestore.vn'
const staff = () => L.login('staff@shoestore.vn', 'password', true)
const admin = () => L.login('admin@shoestore.vn', 'password', true)
const stock = (vid) => L.sqlNum(`SELECT stock FROM product_variants WHERE id=${vid}`)
const pickVariant = () => L.sqlNum("SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.stock>=10 AND p.status='active' AND p.deleted_at IS NULL ORDER BY RAND() LIMIT 1")

module.exports = {
  sheet: '1. Kiểm thử tích hợp',
  name: 'Kiểm thử tích hợp: API ↔ CSDL, Giỏ hàng ↔ Đơn hàng ↔ Tồn kho, Quản trị ↔ Cửa hàng, Email',
  prefix: 'TC_IT',
  cases: [
    {
      sec: '1.1', title: 'Đăng ký → email xác thực → kích hoạt tài khoản → đăng nhập',
      input: 'Email mới ngẫu nhiên, mật khẩu abc12345',
      steps: '1. POST /auth/register\n2. Lấy token trong mail.log\n3. POST /auth/verify-email\n4. POST /auth/login',
      expected: 'Đăng ký 201; mail.log có link xác thực; verify 200; email_verified_at được ghi; đăng nhập trả token',
      async run() {
        const email = `it_${L.uid()}@example.com`
        const reg = await L.post('/auth/register', { full_name: 'Tích Hợp', email, password: 'abc12345', password_confirmation: 'abc12345' })
        const tk = L.lastMailToken('verify-email')
        const ver = await L.post('/auth/verify-email', { token: tk })
        const verified = L.sql(`SELECT email_verified_at IS NOT NULL FROM users WHERE email='${email}'`) === '1'
        const lg = await L.post('/auth/login', { email, password: 'abc12345' })
        return [[200, 201].includes(reg.status) && !!tk && ver.status === 200 && verified && !!lg.json?.data?.token,
          `register ${reg.status}, token mail=${!!tk}, verify ${ver.status}, DB verified=${verified}, login ${lg.status}`]
      },
    },
    {
      sec: '1.1', title: 'Danh sách sản phẩm API khớp dữ liệu CSDL (bộ ~350 mẫu mới)',
      input: 'GET /products?per_page=12',
      steps: '1. Gọi API danh sách\n2. Đếm sản phẩm active trong CSDL',
      expected: 'meta.total = số sản phẩm active chưa xóa trong CSDL; mỗi sản phẩm có tên, giá, thương hiệu',
      async run() {
        const r = (await L.get('/products?per_page=12')).json
        const n = L.sqlNum("SELECT COUNT(*) FROM products WHERE status='active' AND deleted_at IS NULL")
        const ok = r.meta.total === n && r.data.every((p) => p.name && p.base_price > 0 && p.brand_name)
        return [ok, `API total=${r.meta.total}, CSDL=${n}`]
      },
    },
    {
      sec: '1.1', title: 'Chi tiết sản phẩm trả đủ ảnh thật và biến thể từ CSDL',
      input: 'Sản phẩm có ảnh Wikimedia',
      steps: '1. Chọn sản phẩm có ảnh trong CSDL\n2. GET /products/{slug}',
      expected: 'Số ảnh và số biến thể trả về bằng số dòng trong product_images / product_variants',
      async run() {
        const [id, slug] = L.sql("SELECT p.id, p.slug FROM products p JOIN product_images i ON i.product_id=p.id WHERE i.path LIKE '%wikimedia%' AND p.status='active' LIMIT 1").split('\t')
        const d = (await L.get(`/products/${slug}`)).json.data
        const ni = L.sqlNum(`SELECT COUNT(*) FROM product_images WHERE product_id=${id}`)
        const nv = L.sqlNum(`SELECT COUNT(*) FROM product_variants WHERE product_id=${id}`)
        return [d.images.length === ni && d.variants.length === nv && d.images.some((i) => /wikimedia/.test(i.path)), `${slug}: ảnh ${d.images.length}/${ni}, biến thể ${d.variants.length}/${nv}`]
      },
    },
    {
      sec: '1.1', title: 'Giỏ hàng khách vãng lai gộp vào giỏ tài khoản sau đăng nhập',
      input: '1 biến thể còn hàng, số lượng 2',
      steps: '1. Xóa giỏ của khách\n2. POST /cart/merge {items}\n3. GET /cart',
      expected: 'Giỏ tài khoản có biến thể vừa gộp với số lượng 2',
      async run() {
        const t = await L.login(CUS); const v = pickVariant()
        L.sql(`DELETE ci FROM cart_items ci JOIN carts c ON c.id=ci.cart_id JOIN users u ON u.id=c.user_id WHERE u.email='${CUS}'`)
        const m = await L.post('/cart/merge', { items: [{ variant_id: v, quantity: 2 }] }, { token: t })
        const c = (await L.get('/cart', { token: t })).json.data
        const it = c.items.find((x) => x.variant_id === v)
        return [m.status === 200 && it?.quantity === 2, `merge ${m.status}, dòng giỏ: ${it ? it.quantity : 'không có'}`]
      },
    },
    {
      sec: '1.1', title: 'Đặt hàng: Giỏ hàng → Đơn hàng → trừ tồn kho → làm trống giỏ',
      input: 'Khách đặt 2 sản phẩm, COD',
      steps: '1. Thêm vào giỏ 2 sp\n2. POST /orders\n3. Kiểm tra tồn kho, giỏ, bảng orders',
      expected: 'HTTP 201; tồn kho giảm 2; giỏ trống; đơn ở trạng thái pending trong CSDL',
      async run() {
        const t = await L.login(CUS); const v = pickVariant(); const s0 = stock(v)
        const { order } = await L.placeOrder(t, { variantId: v, qty: 2 })
        const cart = (await L.get('/cart', { token: t })).json.data
        const st = L.sql(`SELECT status FROM orders WHERE code='${order.code}'`)
        return [stock(v) === s0 - 2 && cart.items.length === 0 && st === 'pending', `${order.code}: tồn ${s0}→${stock(v)}, giỏ ${cart.items.length} dòng, trạng thái ${st}`]
      },
    },
    {
      sec: '1.1', title: 'Đặt hàng gửi email xác nhận cho khách',
      input: 'Đơn mới của customer@shoestore.vn',
      steps: '1. Đặt hàng\n2. Đọc backend/storage/logs/mail.log',
      expected: 'mail.log có thêm email chứa mã đơn',
      async run() {
        const t = await L.login(CUS)
        const { order } = await L.placeOrder(t, { variantId: pickVariant() })
        return [L.mailCount(order.code) >= 1, `mã ${order.code} xuất hiện ${L.mailCount(order.code)} lần trong mail.log`]
      },
    },
    {
      sec: '1.1', title: 'Đơn khách đặt hiển thị ngay ở trang quản trị',
      input: 'Đơn vừa đặt',
      steps: '1. Khách đặt hàng\n2. Nhân viên GET /admin/orders?q={mã}',
      expected: 'Admin thấy đơn với đúng tổng tiền',
      async run() {
        const t = await L.login(CUS)
        const { order } = await L.placeOrder(t, { variantId: pickVariant() })
        const r = (await L.get(`/admin/orders?q=${order.code}`, { token: await staff() })).json
        const o = r.data.find((x) => x.code === order.code)
        return [!!o && Number(o.total) === Number(order.total), o ? `admin thấy ${o.code}, tổng ${o.total}` : 'không tìm thấy đơn']
      },
    },
    {
      sec: '1.1', title: 'Admin cập nhật trạng thái → khách thấy trạng thái mới',
      input: 'Đơn pending → confirmed → preparing → shipping',
      steps: '1. PATCH /admin/orders/{id}/status lần lượt\n2. Khách GET /orders/{code}',
      expected: 'Mỗi bước 200; khách thấy trạng thái shipping',
      async run() {
        const t = await L.login(CUS); const s = await staff()
        const { order } = await L.placeOrder(t, { variantId: pickVariant() })
        const codes = []
        for (const st of ['confirmed', 'preparing', 'shipping']) codes.push((await L.patch(`/admin/orders/${order.id}/status`, { status: st }, { token: s })).status)
        const d = (await L.get(`/orders/${order.code}`, { token: t })).json.data
        return [codes.every((c) => c === 200) && d.status === 'shipping', `HTTP ${codes.join(',')}; khách thấy ${d.status}`]
      },
    },
    {
      sec: '1.1', title: 'Hoàn tất đơn → cập nhật thống kê doanh thu và số lượng bán',
      input: 'Đơn COD đi hết quy trình',
      steps: '1. Đặt hàng\n2. Admin chuyển tới completed\n3. Xem /admin/reports/summary và sold_count',
      expected: 'Đơn completed, thanh toán paid; sold_count tăng; doanh thu báo cáo tăng đúng tổng tiền đơn',
      async run() {
        const t = await L.login(CUS); const s = await admin()
        const rev0 = (await L.get('/admin/reports/summary', { token: s })).json.data
        const v = pickVariant(); const pid = L.sqlNum(`SELECT product_id FROM product_variants WHERE id=${v}`)
        const sold0 = L.sqlNum(`SELECT sold_count FROM products WHERE id=${pid}`)
        const { order } = await L.placeOrder(t, { variantId: v })
        for (const st of ['confirmed', 'preparing', 'shipping', 'completed']) await L.patch(`/admin/orders/${order.id}/status`, { status: st }, { token: s })
        const [st, pay] = L.sql(`SELECT status, payment_status FROM orders WHERE id=${order.id}`).split('\t')
        const sold1 = L.sqlNum(`SELECT sold_count FROM products WHERE id=${pid}`)
        const rev1 = (await L.get('/admin/reports/summary', { token: s })).json.data
        const key = 'revenue'
        const revOk = Math.round(rev1.revenue - rev0.revenue) === Math.round(Number(order.total))
        return [st === 'completed' && pay === 'paid' && sold1 === sold0 + 1 && revOk, `${st}/${pay}, sold ${sold0}→${sold1}, ${key || 'doanh thu'}: +${key ? rev1[key] - rev0[key] : '?'} (đơn ${order.total})`]
      },
    },
    {
      sec: '1.1', title: 'Khách hủy đơn → hoàn lại tồn kho',
      input: 'Đơn pending số lượng 1',
      steps: '1. Đặt hàng\n2. POST /orders/{code}/cancel\n3. Kiểm tra tồn kho',
      expected: 'Đơn cancelled; tồn kho trở về như trước khi đặt',
      async run() {
        const t = await L.login(CUS); const v = pickVariant(); const s0 = stock(v)
        const { order } = await L.placeOrder(t, { variantId: v })
        const c = await L.post(`/orders/${order.code}/cancel`, { reason: 'Đổi ý' }, { token: t })
        const st = L.sql(`SELECT status FROM orders WHERE id=${order.id}`)
        return [c.status === 200 && st === 'cancelled' && stock(v) === s0, `cancel ${c.status}, ${st}, tồn ${s0}→${stock(v)}`]
      },
    },
    {
      sec: '1.1', title: 'Admin thêm sản phẩm mới → hiển thị ở cửa hàng',
      input: 'Sản phẩm "IT Test Shoe", 1 biến thể size 42 màu Đen',
      steps: '1. POST /admin/products\n2. GET /products/{slug} phía khách',
      expected: 'Tạo 201; trang khách trả sản phẩm với biến thể size 42',
      async run() {
        const a = await admin(); const name = `IT Test Shoe ${L.uid()}`
        const cat = L.sqlNum("SELECT id FROM categories WHERE slug='sneaker'"); const br = L.sqlNum("SELECT id FROM brands WHERE slug='nike'")
        const size = L.sqlNum("SELECT id FROM sizes WHERE value='42'"); const col = L.sqlNum("SELECT id FROM colors ORDER BY id LIMIT 1")
        const r = await L.post('/admin/products', { name, sku: `IT-${L.uid()}`, category_id: cat, brand_id: br, base_price: 1500000, description: 'Sản phẩm kiểm thử tích hợp' }, { token: a })
        const p = r.json?.data
        const v = await L.post(`/admin/products/${p?.id}/variants`, { size_ids: [size], color_ids: [col], stock: 5 }, { token: a })
        const d = (await L.get(`/products/${p?.slug}`)).json?.data
        return [r.status === 201 && v.status === 200 && d?.name === name && d.variants?.length >= 1, `tạo ${r.status}, biến thể ${v.status}; khách thấy: ${d ? d.name + ', ' + d.variants.length + ' biến thể' : 'không'}`]
      },
    },
    {
      sec: '1.1', title: 'Admin cập nhật tồn kho → khách thấy tồn kho mới',
      input: 'Biến thể bất kỳ, tồn kho đặt = 7',
      steps: '1. PATCH /admin/products/{id}/stock\n2. GET /products/{slug}',
      expected: 'Biến thể trả về stock = 7; có ghi nhận stock_movements',
      async run() {
        const a = await admin(); const v = pickVariant()
        const [pid, slug] = L.sql(`SELECT p.id, p.slug FROM products p JOIN product_variants v ON v.product_id=p.id WHERE v.id=${v}`).split('\t')
        const mv0 = L.sqlNum('SELECT COUNT(*) FROM stock_movements')
        const r = await L.patch(`/admin/products/${pid}/stock`, { items: [{ variant_id: v, stock: 7 }] }, { token: a })
        const d = (await L.get(`/products/${slug}`)).json.data
        const got = d.variants.find((x) => x.id === v)?.stock
        return [r.status === 200 && got === 7 && L.sqlNum('SELECT COUNT(*) FROM stock_movements') > mv0, `PATCH ${r.status} ${r.json?.message || ''}; khách thấy stock=${got}`]
      },
    },
    {
      sec: '1.1', title: 'Ẩn sản phẩm ở quản trị → biến mất khỏi cửa hàng',
      input: 'Sản phẩm đang active',
      steps: '1. PATCH /admin/products/{id}/status {hidden}\n2. GET /products/{slug}\n3. Bật lại active',
      expected: 'Khách nhận 404 khi sản phẩm bị ẩn; bật lại thì xem được',
      async run() {
        const a = await admin()
        const [id, slug] = L.sql("SELECT id, slug FROM products WHERE status='active' AND deleted_at IS NULL ORDER BY RAND() LIMIT 1").split('\t')
        await L.patch(`/admin/products/${id}/status`, { status: 'hidden' }, { token: a })
        const hid = (await L.get(`/products/${slug}`)).status
        await L.patch(`/admin/products/${id}/status`, { status: 'active' }, { token: a })
        const back = (await L.get(`/products/${slug}`)).status
        return [hid === 404 && back === 200, `khi ẩn: ${hid}, bật lại: ${back}`]
      },
    },
    {
      sec: '1.1', title: 'Admin tạo danh mục → xuất hiện trong bộ lọc cửa hàng',
      input: 'Danh mục "IT Danh mục"',
      steps: '1. POST /admin/catalog/categories\n2. GET /filters',
      expected: 'Danh mục mới có trong /filters',
      async run() {
        const name = `IT Danh mục ${L.uid()}`
        const r = await L.post('/admin/catalog/categories', { name }, { token: await admin() })
        const f = (await L.get('/filters')).json.data
        const has = JSON.stringify(f.categories || f).includes(name)
        return [[200, 201].includes(r.status) && has, `tạo ${r.status} ${r.json?.message || ''}; có trong bộ lọc: ${has}`]
      },
    },
    {
      sec: '1.1', title: 'Khóa tài khoản khách → không đăng nhập được',
      input: 'Tài khoản khách mới đăng ký',
      steps: '1. Tạo khách đã xác thực\n2. Admin PATCH /admin/users/{id}/status {locked}\n3. Khách đăng nhập',
      expected: 'Đăng nhập bị từ chối (401/403)',
      async run() {
        const email = `lock_${L.uid()}@example.com`
        await L.post('/auth/register', { full_name: 'Khóa', email, password: 'abc12345', password_confirmation: 'abc12345' })
        L.sql(`UPDATE users SET email_verified_at=NOW() WHERE email='${email}'`)
        const id = L.sqlNum(`SELECT id FROM users WHERE email='${email}'`)
        const r = await L.patch(`/admin/users/${id}/status`, { status: 'locked' }, { token: await admin() })
        const lg = await L.post('/auth/login', { email, password: 'abc12345' })
        return [r.status === 200 && [401, 403].includes(lg.status), `khóa ${r.status} ${r.json?.message || ''}; đăng nhập ${lg.status}`]
      },
    },
    {
      sec: '1.6', title: 'Tính toàn vẹn dữ liệu danh mục mới (~350 mẫu)',
      input: 'Toàn bộ products / variants / images',
      steps: '1. Truy vấn CSDL kiểm tra khóa ngoại và dữ liệu thiếu',
      expected: 'Không có biến thể hoặc ảnh mồ côi; mọi sản phẩm active đều có ít nhất 1 biến thể',
      async run() {
        const orphanV = L.sqlNum('SELECT COUNT(*) FROM product_variants v LEFT JOIN products p ON p.id=v.product_id WHERE p.id IS NULL')
        const orphanI = L.sqlNum('SELECT COUNT(*) FROM product_images i LEFT JOIN products p ON p.id=i.product_id WHERE p.id IS NULL')
        const noVar = L.sqlNum("SELECT COUNT(*) FROM products p WHERE p.status='active' AND p.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id=p.id)")
        return [orphanV + orphanI + noVar === 0, `biến thể mồ côi ${orphanV}, ảnh mồ côi ${orphanI}, sp không biến thể ${noVar}`]
      },
    },
  ],
}
