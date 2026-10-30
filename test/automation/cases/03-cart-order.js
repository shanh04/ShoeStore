const L = require('../lib')

/** Biến thể còn hàng của sản phẩm đang bán, có giá xác định. */
const variant = (minStock = 5, extra = '') => L.sqlNum(`SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.stock>=${minStock} AND p.status='active' AND p.deleted_at IS NULL ${extra} ORDER BY v.id LIMIT 1`)
const stock = (vid) => L.sqlNum(`SELECT stock FROM product_variants WHERE id=${vid}`)
const clearCart = (email) => L.sql(`DELETE ci FROM cart_items ci JOIN carts c ON c.id=ci.cart_id JOIN users u ON u.id=c.user_id WHERE u.email='${email}'`)
const ord = (token, info = {}, key = L.idem()) => L.post('/orders', { ...L.ORDER_INFO, ...info }, { token, headers: { 'Idempotency-Key': key } })

module.exports = {
  sheet: '3. Giỏ hàng & Đặt hàng',
  name: 'Giỏ hàng, đặt hàng, theo dõi & hủy đơn (WBS 2.4)',
  prefix: 'TC_ORDER',
  cases: [
    // ---------------- 1.1 Function ----------------
    {
      sec: '1.1', title: 'Thêm sản phẩm vào giỏ hàng',
      input: 'Khách đã đăng nhập; 1 biến thể còn hàng, số lượng 2',
      steps: '1. POST /cart/items {variant_id, quantity: 2}',
      expected: 'HTTP 200; giỏ có 1 dòng, count = 2, thành tiền = đơn giá × 2',
      async run() {
        clearCart('customer@shoestore.vn')
        const t = await L.login('customer@shoestore.vn'); const v = variant()
        const c = (await L.post('/cart/items', { variant_id: v, quantity: 2 }, { token: t })).json.data
        const it = c.items[0]
        return [c.items.length === 1 && c.count === 2 && it.line_total === it.price * 2, `${c.items.length} dòng, count=${c.count}, ${it.price}×2=${it.line_total}`]
      },
    },
    {
      sec: '1.1', title: 'Thêm cùng biến thể lần 2 thì cộng dồn số lượng',
      input: 'Cùng biến thể, thêm 1 rồi thêm 2',
      steps: '1. Thêm 1\n2. Thêm tiếp 2',
      expected: 'Giỏ vẫn 1 dòng, số lượng = 3',
      async run() {
        clearCart('customer@shoestore.vn')
        const t = await L.login('customer@shoestore.vn'); const v = variant()
        await L.post('/cart/items', { variant_id: v, quantity: 1 }, { token: t })
        const c = (await L.post('/cart/items', { variant_id: v, quantity: 2 }, { token: t })).json.data
        return [c.items.length === 1 && c.items[0].quantity === 3, `${c.items.length} dòng, số lượng ${c.items[0].quantity}`]
      },
    },
    {
      sec: '1.1', title: 'Sửa số lượng trong giỏ',
      input: 'Dòng giỏ số lượng 3 → 1',
      steps: '1. PUT /cart/items/{id} {quantity: 1}',
      expected: 'Số lượng = 1, tạm tính cập nhật',
      async run() {
        clearCart('customer@shoestore.vn')
        const t = await L.login('customer@shoestore.vn')
        const c0 = (await L.post('/cart/items', { variant_id: variant(), quantity: 3 }, { token: t })).json.data
        const c = (await L.put(`/cart/items/${c0.items[0].id}`, { quantity: 1 }, { token: t })).json.data
        return [c.items[0].quantity === 1 && c.subtotal === c.items[0].price, `số lượng ${c.items[0].quantity}, tạm tính ${c.subtotal}`]
      },
    },
    {
      sec: '1.1', title: 'Đổi size/màu ngay trong giỏ hàng',
      input: 'Nike Air Force 1 size 40 Đen → size 41 Đen',
      steps: '1. Thêm size 40\n2. PUT /cart/items/{id} {variant_id: biến thể size 41}',
      expected: 'Dòng giỏ chuyển sang size 41, giữ số lượng',
      async run() {
        clearCart('customer@shoestore.vn')
        L.sql('UPDATE product_variants SET stock=10 WHERE product_id=1 AND color_id=1 AND size_id IN (5,6)')
        const v40 = L.sqlNum('SELECT id FROM product_variants WHERE product_id=1 AND size_id=5 AND color_id=1')
        const v41 = L.sqlNum('SELECT id FROM product_variants WHERE product_id=1 AND size_id=6 AND color_id=1')
        const t = await L.login('customer@shoestore.vn')
        const c0 = (await L.post('/cart/items', { variant_id: v40, quantity: 2 }, { token: t })).json.data
        const c = (await L.put(`/cart/items/${c0.items[0].id}`, { variant_id: v41 }, { token: t })).json.data
        return [c.items.length === 1 && c.items[0].size === '41' && c.items[0].quantity === 2, `size ${c0.items[0].size} → ${c.items[0].size}, số lượng ${c.items[0].quantity}`]
      },
    },
    {
      sec: '1.1', title: 'Xóa sản phẩm khỏi giỏ',
      input: 'Giỏ có 1 dòng',
      steps: '1. DELETE /cart/items/{id}',
      expected: 'Giỏ trống, tổng tiền = 0',
      async run() {
        clearCart('customer@shoestore.vn')
        const t = await L.login('customer@shoestore.vn')
        const c0 = (await L.post('/cart/items', { variant_id: variant(), quantity: 1 }, { token: t })).json.data
        const c = (await L.del(`/cart/items/${c0.items[0].id}`, { token: t })).json.data
        return [c.items.length === 0 && c.total === 0, `${c.items.length} dòng, tổng ${c.total}`]
      },
    },
    {
      sec: '1.1', title: 'Giỏ hàng khách vãng lai và gộp giỏ khi đăng nhập',
      input: 'Giỏ localStorage [{variant_id, quantity: 1}] của khách chưa đăng nhập',
      steps: '1. POST /cart/preview (chưa đăng nhập)\n2. Đăng nhập, POST /cart/merge',
      expected: 'Preview tính đúng giá; sau khi gộp, giỏ trên server chứa sản phẩm đó',
      async run() {
        clearCart('binh@example.com')
        const v = variant()
        const pv = (await L.post('/cart/preview', { items: [{ variant_id: v, quantity: 1 }] })).json.data
        const t = await L.login('binh@example.com')
        const m = (await L.post('/cart/merge', { items: [{ variant_id: v, quantity: 1 }] }, { token: t })).json.data
        return [pv.items.length === 1 && pv.subtotal > 0 && m.items.some((i) => i.variant_id === v), `preview tạm tính ${pv.subtotal}; sau gộp có ${m.items.length} dòng`]
      },
    },
    {
      sec: '1.1', title: 'Tính phí vận chuyển theo ngưỡng miễn phí',
      input: 'Đơn < 500.000đ và đơn ≥ 500.000đ',
      steps: '1. Preview giỏ Sandal 329.000đ × 1\n2. Preview cùng sản phẩm × 2',
      expected: 'Dưới 500.000đ: phí 30.000đ; từ 500.000đ: miễn phí',
      async run() {
        const v = L.sqlNum("SELECT v.id FROM product_variants v WHERE v.product_id=20 AND v.stock>=2 LIMIT 1")
        const a = (await L.post('/cart/preview', { items: [{ variant_id: v, quantity: 1 }] })).json.data
        const b = (await L.post('/cart/preview', { items: [{ variant_id: v, quantity: 2 }] })).json.data
        return [a.subtotal < 500000 && a.shipping_fee === 30000 && b.subtotal >= 500000 && b.shipping_fee === 0, `${a.subtotal}đ → phí ${a.shipping_fee}; ${b.subtotal}đ → phí ${b.shipping_fee}`]
      },
    },
    {
      sec: '1.1', title: 'Đặt hàng COD thành công',
      input: 'Giỏ 2 đôi; người nhận, SĐT, địa chỉ hợp lệ; COD',
      steps: '1. Thêm giỏ\n2. POST /orders với Idempotency-Key\n3. Kiểm tra tồn kho, giỏ, email',
      expected: 'HTTP 201, mã đơn dạng DHyymmddXXXX, trạng thái “Chờ xác nhận”; tồn kho giảm 2; giỏ trống; email xác nhận được gửi',
      async run() {
        clearCart('customer@shoestore.vn')
        const t = await L.login('customer@shoestore.vn'); const v = variant(); const s0 = stock(v)
        const mails = L.mailCount('Đặt hàng thành công')
        await L.post('/cart/items', { variant_id: v, quantity: 2 }, { token: t })
        const r = await ord(t)
        const cart = (await L.get('/cart', { token: t })).json.data
        const o = r.json?.data
        const ok = r.status === 201 && /^DH\d{6}[0-9A-F]{4}$/.test(o.code) && o.status === 'pending' && stock(v) === s0 - 2 && cart.items.length === 0 && L.mailCount('Đặt hàng thành công') === mails + 1
        return [ok, `HTTP ${r.status}, mã ${o?.code}, trạng thái ${o?.status}, tồn ${s0}→${stock(v)}, giỏ còn ${cart.items.length}, email +${L.mailCount('Đặt hàng thành công') - mails}`]
      },
    },
    {
      sec: '1.1', title: 'Đặt hàng chuyển khoản hiển thị thông tin ngân hàng',
      input: 'payment_method = bank_transfer',
      steps: '1. Đặt hàng với phương thức chuyển khoản',
      expected: 'Đơn có payment_method=bank_transfer, payment_status=unpaid, trả kèm bank_info',
      async run() {
        const t = await L.login('customer@shoestore.vn')
        const { order } = await L.placeOrder(t, { info: { payment_method: 'bank_transfer' } })
        return [order.payment_method === 'bank_transfer' && order.payment_status === 'unpaid' && !!order.bank_info, `PT=${order.payment_method}, TT=${order.payment_status}, bank_info="${order.bank_info}"`]
      },
    },
    {
      sec: '1.1', title: 'Xem lịch sử đơn hàng và lọc theo trạng thái',
      input: 'Khách customer@shoestore.vn',
      steps: '1. GET /orders\n2. GET /orders?status=completed',
      expected: 'Chỉ có đơn của khách này, mới nhất trước; lọc trả đúng trạng thái',
      async run() {
        const t = await L.login('customer@shoestore.vn')
        const all = (await L.get('/orders?per_page=50', { token: t })).json
        const done = (await L.get('/orders?status=completed', { token: t })).json.data
        const mine = L.sqlNum("SELECT COUNT(*) FROM orders o JOIN users u ON u.id=o.user_id WHERE u.email='customer@shoestore.vn'")
        return [all.meta.total === mine && done.every((o) => o.status === 'completed'), `${all.meta.total} đơn (CSDL: ${mine}); lọc hoàn thành: ${done.length} đơn đúng trạng thái`]
      },
    },
    {
      sec: '1.1', title: 'Xem chi tiết đơn hàng',
      input: 'Mã đơn vừa đặt',
      steps: '1. GET /orders/{code}',
      expected: 'Có người nhận, địa chỉ, sản phẩm (size/màu/số lượng/giá), tổng tiền, lịch sử trạng thái',
      async run() {
        const t = await L.login('customer@shoestore.vn')
        const { order } = await L.placeOrder(t, { qty: 2 })
        const o = (await L.get(`/orders/${order.code}`, { token: t })).json.data
        const i = o.items[0]
        const ok = o.recipient_name && o.address_text && i.size_value && i.color_name && i.quantity === 2 && o.total === o.subtotal + o.shipping_fee && o.history.length === 1
        return [ok, `${o.recipient_name}, ${i.product_name} size ${i.size_value} ${i.color_name} ×${i.quantity}, tổng ${o.total}, lịch sử ${o.history.length} mục`]
      },
    },
    {
      sec: '1.1', title: 'Khách hủy đơn đang chờ xác nhận',
      input: 'Đơn trạng thái pending, lý do “Đổi ý”',
      steps: '1. POST /orders/{code}/cancel',
      expected: 'Đơn chuyển “Đã hủy”, tồn kho được hoàn lại, lưu lý do hủy',
      async run() {
        const t = await L.login('customer@shoestore.vn')
        const { order, variantId, qty } = await L.placeOrder(t, { qty: 2 })
        const s1 = stock(variantId)
        const r = await L.post(`/orders/${order.code}/cancel`, { reason: 'Đổi ý' }, { token: t })
        return [r.status === 200 && r.json.data.status === 'cancelled' && stock(variantId) === s1 + qty && r.json.data.cancelled_reason.includes('Đổi ý'), `HTTP ${r.status}, trạng thái ${r.json?.data?.status}, tồn ${s1}→${stock(variantId)}, lý do "${r.json?.data?.cancelled_reason}"`]
      },
    },

    // ---------------- 1.2 Validation ----------------
    {
      sec: '1.2', title: 'Không cho thêm vượt số lượng tồn kho',
      input: 'Biến thể tồn = 3, thêm 5',
      steps: '1. Đặt tồn = 3\n2. POST /cart/items quantity = 5',
      expected: 'HTTP 409 “… chỉ còn 3 sản phẩm”',
      async run() {
        clearCart('customer@shoestore.vn')
        const v = variant(); L.sql(`UPDATE product_variants SET stock=3 WHERE id=${v}`)
        const r = await L.post('/cart/items', { variant_id: v, quantity: 5 }, { token: await L.login('customer@shoestore.vn') })
        return [r.status === 409 && /chỉ còn 3/.test(r.json?.message), `HTTP ${r.status} "${r.json?.message}"`]
      },
    },
    {
      sec: '1.2', title: 'Giới hạn tối đa 10 đôi mỗi sản phẩm',
      input: 'quantity = 11',
      steps: '1. POST /cart/items quantity = 11',
      expected: 'Bị từ chối (HTTP 422)',
      async run() {
        const r = await L.post('/cart/items', { variant_id: variant(), quantity: 11 }, { token: await L.login('customer@shoestore.vn') })
        return [r.status === 422, `HTTP ${r.status} ${JSON.stringify(r.json?.errors)}`]
      },
    },
    {
      sec: '1.2', title: 'Không thêm được sản phẩm đã ngừng kinh doanh',
      input: 'Biến thể của sản phẩm đã ẩn',
      steps: '1. Ẩn sản phẩm\n2. POST /cart/items',
      expected: 'HTTP 400 “Sản phẩm đã ngừng kinh doanh”',
      async run() {
        const v = L.sqlNum('SELECT id FROM product_variants WHERE product_id=7 AND stock>0 LIMIT 1')
        L.sql("UPDATE products SET status='hidden' WHERE id=7")
        const r = await L.post('/cart/items', { variant_id: v, quantity: 1 }, { token: await L.login('customer@shoestore.vn') })
        L.sql("UPDATE products SET status='active' WHERE id=7")
        return [r.status === 400, `HTTP ${r.status} "${r.json?.message}"`]
      },
    },
    {
      sec: '1.2', title: 'Đặt hàng khi giỏ trống',
      input: 'Giỏ không có sản phẩm',
      steps: '1. POST /orders',
      expected: 'HTTP 400 “Giỏ hàng trống”',
      async run() {
        clearCart('customer@shoestore.vn')
        const r = await ord(await L.login('customer@shoestore.vn'))
        return [r.status === 400 && r.json?.message === 'Giỏ hàng trống', `HTTP ${r.status} "${r.json?.message}"`]
      },
    },
    {
      sec: '1.2', title: 'Đặt hàng thiếu Idempotency-Key',
      input: 'Không gửi header Idempotency-Key',
      steps: '1. POST /orders không có header',
      expected: 'HTTP 400 “Thiếu hoặc sai Idempotency-Key”',
      async run() {
        const r = await L.post('/orders', L.ORDER_INFO, { token: await L.login('customer@shoestore.vn') })
        return [r.status === 400, `HTTP ${r.status} "${r.json?.message}"`]
      },
    },
    {
      sec: '1.2', title: 'Thông tin nhận hàng không hợp lệ',
      input: 'Thiếu họ tên, SĐT "abc", địa chỉ "HN", payment_method "momo"',
      steps: '1. POST /orders',
      expected: 'HTTP 422, lỗi tại recipient_name, phone, address_text, payment_method',
      async run() {
        const t = await L.login('customer@shoestore.vn')
        await L.post('/cart/items', { variant_id: variant(), quantity: 1 }, { token: t })
        const r = await ord(t, { recipient_name: '', phone: 'abc', address_text: 'HN', payment_method: 'momo' })
        const e = Object.keys(r.json?.errors || {})
        return [r.status === 422 && ['recipient_name', 'phone', 'address_text', 'payment_method'].every((k) => e.includes(k)), `HTTP ${r.status}; trường lỗi: ${e.join(', ')}`]
      },
    },
    {
      sec: '1.2', title: 'Không đổi sang biến thể của sản phẩm khác',
      input: 'Dòng giỏ sản phẩm A, đổi sang variant của sản phẩm B',
      steps: '1. PUT /cart/items/{id} {variant_id: biến thể sản phẩm khác}',
      expected: 'HTTP 400 “Chỉ được đổi size/màu của cùng sản phẩm”',
      async run() {
        clearCart('customer@shoestore.vn')
        const t = await L.login('customer@shoestore.vn')
        const c = (await L.post('/cart/items', { variant_id: variant(5, 'AND p.id=1'), quantity: 1 }, { token: t })).json.data
        const r = await L.put(`/cart/items/${c.items[0].id}`, { variant_id: variant(5, 'AND p.id=2') }, { token: t })
        return [r.status === 400, `HTTP ${r.status} "${r.json?.message}"`]
      },
    },
    {
      sec: '1.2', title: 'Chưa xác thực email thì không được đặt hàng',
      input: 'Tài khoản mới đăng ký (chưa xác thực)',
      steps: '1. Đăng ký\n2. Thêm giỏ, POST /orders',
      expected: 'HTTP 403 “Vui lòng xác thực email trước khi đặt hàng”',
      async run() {
        const t = (await L.post('/auth/register', { full_name: 'Chưa Xác Thực', email: `nv_${L.uid()}@example.com`, password: 'abc12345' })).json.data.token
        await L.post('/cart/items', { variant_id: variant(), quantity: 1 }, { token: t })
        const r = await ord(t)
        return [r.status === 403, `HTTP ${r.status} "${r.json?.message}"`]
      },
    },

    // ---------------- 1.3 GUI ----------------
    {
      sec: '1.3', gui: true, title: 'Thêm vào giỏ từ trang chi tiết, số trên biểu tượng giỏ tăng',
      input: 'Khách đã đăng nhập, giỏ trống; Nike Air Force 1 màu Đen size 41',
      steps: '1. Mở trang chi tiết\n2. Chọn size 41, bấm “Thêm vào giỏ hàng”',
      expected: 'Thông báo “Đã thêm vào giỏ hàng!”, số trên biểu tượng Giỏ hàng = 1',
      async run() {
        clearCart('customer@shoestore.vn')
        L.sql('UPDATE product_variants SET stock=10 WHERE product_id=1 AND color_id=1 AND size_id=6')
        const p = await L.openPage('/products/nike-air-force-1-07', { token: await L.login('customer@shoestore.vn') })
        await p.getByRole('button', { name: '41', exact: true }).click()
        await p.getByRole('button', { name: 'Thêm vào giỏ hàng' }).click()
        const msg = await L.visible(p.getByText('Đã thêm vào giỏ hàng!'), 5000)
        const badge = (await p.locator('header a[href="/cart"] span').textContent().catch(() => ''))?.trim()
        await p.closeAll()
        return [msg && badge === '1', `thông báo=${msg}, số trên giỏ="${badge}"`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Trang giỏ hàng hiển thị tóm tắt đơn',
      input: 'Giỏ có 1 sản phẩm',
      steps: '1. Mở /cart',
      expected: 'Hiển thị ảnh, tên, size/màu, nút +/−, Tạm tính, Phí vận chuyển, Tổng cộng, nút “Tiến hành đặt hàng”',
      async run() {
        const t = await L.login('customer@shoestore.vn')
        clearCart('customer@shoestore.vn'); await L.post('/cart/items', { variant_id: variant(), quantity: 1 }, { token: t })
        const p = await L.openPage('/cart', { token: t })
        const vis = []
        for (const s of ['Tạm tính', 'Phí vận chuyển', 'Tổng cộng']) vis.push(await p.getByText(s, { exact: true }).isVisible())
        const btn = await p.getByRole('button', { name: 'Tiến hành đặt hàng' }).isEnabled()
        await p.closeAll()
        return [vis.every(Boolean) && btn, `các mục tổng tiền=${vis.join('/')}, nút đặt hàng bật=${btn}`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Đặt hàng hoàn chỉnh trên giao diện',
      input: 'Khách có địa chỉ mặc định, giỏ 1 sản phẩm, COD',
      steps: '1. Mở /checkout\n2. Kiểm tra địa chỉ mặc định được chọn sẵn\n3. Bấm “Xác nhận đặt hàng”',
      expected: 'Chuyển sang trang chi tiết đơn với thông báo “Đặt hàng thành công!”, trạng thái Chờ xác nhận',
      async run() {
        const t = await L.login('customer@shoestore.vn')
        clearCart('customer@shoestore.vn'); await L.post('/cart/items', { variant_id: variant(), quantity: 1 }, { token: t })
        const before = L.sqlNum('SELECT COUNT(*) FROM orders')
        const p = await L.openPage('/checkout', { token: t })
        const preset = await p.getByLabel('Họ tên người nhận *').inputValue()
        await p.getByRole('button', { name: 'Xác nhận đặt hàng' }).click()
        const ok = await L.visible(p.getByText(/Đặt hàng thành công!/), 8000)
        const url = p.url(); await p.closeAll()
        return [ok && /\/account\/orders\/DH/.test(url) && L.sqlNum('SELECT COUNT(*) FROM orders') === before + 1, `người nhận điền sẵn="${preset}", thông báo=${ok}, URL=${url.replace(L.WEB, '')}`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Trang “Đơn hàng của tôi” có tab trạng thái',
      input: 'Khách customer@shoestore.vn',
      steps: '1. Mở /account/orders\n2. Bấm tab “Hoàn thành”',
      expected: 'Danh sách đơn hiển thị mã, trạng thái, tổng tiền; tab lọc hoạt động',
      async run() {
        const p = await L.openPage('/account/orders', { token: await L.login('customer@shoestore.vn') })
        const n0 = await p.locator('a[href^="/account/orders/DH"]').count()
        await p.getByRole('button', { name: 'Hoàn thành' }).click()
        await p.waitForTimeout(800)
        const n1 = await p.locator('a[href^="/account/orders/DH"]').count()
        await p.closeAll()
        return [n0 > 0 && n1 > 0 && n1 <= n0, `tất cả: ${n0} đơn; tab Hoàn thành: ${n1} đơn`]
      },
    },

    // ---------------- 1.4 Security ----------------
    {
      sec: '1.4', title: 'Chưa đăng nhập không truy cập được giỏ/đơn trên server',
      input: 'Không gửi token',
      steps: '1. GET /cart, GET /orders, POST /orders',
      expected: 'Tất cả HTTP 401',
      async run() {
        const c = [(await L.get('/cart')).status, (await L.get('/orders')).status, (await L.post('/orders', {})).status]
        return [c.every((x) => x === 401), `mã: ${c.join(', ')}`]
      },
    },
    {
      sec: '1.4', title: 'Nhân viên không dùng được giỏ hàng/đặt hàng',
      input: 'Token staff@shoestore.vn',
      steps: '1. GET /cart, POST /orders',
      expected: 'HTTP 403',
      async run() {
        const t = await L.login('staff@shoestore.vn', 'password', true)
        const c = [(await L.get('/cart', { token: t })).status, (await ord(t)).status]
        return [c.every((x) => x === 403), `mã: ${c.join(', ')}`]
      },
    },
    {
      sec: '1.4', title: 'Không xem/hủy được đơn của khách khác',
      input: 'Mã đơn của customer@shoestore.vn; token của binh@example.com',
      steps: '1. Bình gọi GET /orders/{code} và POST /orders/{code}/cancel',
      expected: 'HTTP 404, đơn không bị thay đổi',
      async run() {
        const { order } = await L.placeOrder(await L.login('customer@shoestore.vn'))
        const t = await L.login('binh@example.com')
        const g = await L.get(`/orders/${order.code}`, { token: t }); const c = await L.post(`/orders/${order.code}/cancel`, {}, { token: t })
        const st = L.sql(`SELECT status FROM orders WHERE code='${order.code}'`)
        return [g.status === 404 && c.status === 404 && st === 'pending', `xem ${g.status}, hủy ${c.status}, trạng thái vẫn "${st}"`]
      },
    },
    {
      sec: '1.4', title: 'Khách không hủy được đơn đã xác nhận',
      input: 'Đơn đã chuyển “Đã xác nhận”',
      steps: '1. Nhân viên xác nhận đơn\n2. Khách POST /orders/{code}/cancel',
      expected: 'HTTP 403 “Bạn chỉ có thể hủy đơn khi đơn đang chờ xác nhận”',
      async run() {
        const t = await L.login('customer@shoestore.vn'); const { order } = await L.placeOrder(t)
        await L.patch(`/admin/orders/${order.id}/status`, { status: 'confirmed' }, { token: await L.login('staff@shoestore.vn', 'password', true) })
        const r = await L.post(`/orders/${order.code}/cancel`, {}, { token: t })
        return [r.status === 403, `HTTP ${r.status} "${r.json?.message}"`]
      },
    },
    {
      sec: '1.4', title: 'Giá do client gửi lên bị bỏ qua',
      input: 'Body đặt hàng kèm subtotal=1000, total=1000, unit_price=1',
      steps: '1. POST /orders với các trường giá giả mạo',
      expected: 'Tổng tiền đơn do server tính lại theo giá trong CSDL',
      async run() {
        const t = await L.login('customer@shoestore.vn'); clearCart('customer@shoestore.vn')
        const v = variant(); const c = (await L.post('/cart/items', { variant_id: v, quantity: 1 }, { token: t })).json.data
        const r = await ord(t, { subtotal: 1000, total: 1000, unit_price: 1, shipping_fee: 0 })
        return [r.status === 201 && r.json.data.subtotal === c.subtotal && r.json.data.total !== 1000, `giỏ ${c.subtotal}đ; đơn subtotal=${r.json?.data?.subtotal}, total=${r.json?.data?.total}`]
      },
    },

    // ---------------- 1.5 Performance ----------------
    {
      sec: '1.5', title: 'Thời gian xử lý đặt hàng',
      input: '5 đơn hàng liên tiếp',
      steps: '1. Đặt 5 đơn, đo thời gian POST /orders',
      expected: 'Mỗi đơn xử lý ≤ 2 giây',
      async run() {
        const t = await L.login('cuc@example.com'); const ms = []
        for (let i = 0; i < 5; i++) {
          L.sql("DELETE ci FROM cart_items ci JOIN carts c ON c.id=ci.cart_id JOIN users u ON u.id=c.user_id WHERE u.email='cuc@example.com'")
          await L.post('/cart/items', { variant_id: variant(), quantity: 1 }, { token: t })
          ms.push((await ord(t)).ms)
        }
        return [Math.max(...ms) <= 2000, `thời gian: ${ms.join(', ')} ms`]
      },
    },
    {
      sec: '1.5', title: 'Hai khách cùng đặt sản phẩm chỉ còn 1 chiếc (đồng thời)',
      input: 'Biến thể tồn = 1; 2 khách cùng gửi đặt hàng một lúc',
      steps: '1. Đặt tồn = 1, cả 2 khách thêm vào giỏ\n2. Gửi 2 POST /orders song song',
      expected: 'Đúng 1 đơn thành công, đơn kia HTTP 409 không đủ hàng; tồn kho = 0 (không âm, không bán vượt)',
      async run() {
        const v = variant(); L.sql(`UPDATE product_variants SET stock=1 WHERE id=${v}`)
        const ta = await L.login('customer@shoestore.vn'); const tb = await L.login('binh@example.com')
        clearCart('customer@shoestore.vn'); clearCart('binh@example.com')
        await L.post('/cart/items', { variant_id: v, quantity: 1 }, { token: ta }); await L.post('/cart/items', { variant_id: v, quantity: 1 }, { token: tb })
        const [a, b] = await Promise.all([ord(ta), ord(tb)])
        const codes = [a.status, b.status].sort()
        return [codes[0] === 201 && codes[1] === 409 && stock(v) === 0, `kết quả: ${a.status} / ${b.status}; tồn kho cuối = ${stock(v)}`]
      },
    },
    {
      sec: '1.5', title: 'Bấm đặt hàng nhiều lần cùng lúc (chống đơn trùng)',
      input: '5 request POST /orders song song, cùng Idempotency-Key',
      steps: '1. Thêm giỏ\n2. Gửi đồng thời 5 request cùng key',
      expected: 'Chỉ tạo 1 đơn, tồn kho chỉ bị trừ 1 lần; các request còn lại nhận lại đơn đã tạo',
      async run() {
        const t = await L.login('customer@shoestore.vn'); clearCart('customer@shoestore.vn')
        const v = variant(); const s0 = stock(v); const key = L.idem()
        await L.post('/cart/items', { variant_id: v, quantity: 1 }, { token: t })
        const rs = await Promise.all(Array.from({ length: 5 }, () => ord(t, {}, key)))
        const n = L.sqlNum(`SELECT COUNT(*) FROM orders WHERE idempotency_key='${key}'`)
        return [n === 1 && stock(v) === s0 - 1 && new Set(rs.map((r) => r.json?.data?.code)).size === 1, `mã HTTP: ${rs.map((r) => r.status).join(',')}; số đơn=${n}; tồn ${s0}→${stock(v)}`]
      },
    },

    // ---------------- 1.6 Data ----------------
    {
      sec: '1.6', title: 'Đơn lưu bản chụp thông tin sản phẩm lúc đặt',
      input: 'Đặt hàng rồi đổi tên + giá sản phẩm',
      steps: '1. Đặt hàng\n2. Sửa tên, giá sản phẩm trong CSDL\n3. Xem lại đơn',
      expected: 'Đơn vẫn giữ tên và đơn giá tại thời điểm đặt',
      async run() {
        const t = await L.login('customer@shoestore.vn')
        const v = variant(5, 'AND p.id=10'); const { order } = await L.placeOrder(t, { variantId: v })
        const old = L.sql('SELECT name FROM products WHERE id=10')
        L.sql("UPDATE products SET name='Tên Mới Đã Đổi', base_price=1 WHERE id=10")
        const o = (await L.get(`/orders/${order.code}`, { token: t })).json.data
        L.sql(`UPDATE products SET name='${old}', base_price=2800000 WHERE id=10`)
        return [o.items[0].product_name === old && o.items[0].unit_price === order.items[0].unit_price, `tên trong đơn "${o.items[0].product_name}", đơn giá ${o.items[0].unit_price}`]
      },
    },
    {
      sec: '1.6', title: 'Nhật ký kho ghi nhận khi đặt và khi hủy',
      input: 'Đặt 2 đôi rồi hủy',
      steps: '1. Đặt hàng 2 đôi\n2. Hủy đơn\n3. Đọc stock_movements của đơn',
      expected: 'Có 2 bản ghi: order −2 và cancel +2',
      async run() {
        const t = await L.login('customer@shoestore.vn')
        const { order } = await L.placeOrder(t, { qty: 2 })
        await L.post(`/orders/${order.code}/cancel`, {}, { token: t })
        const m = L.sql(`SELECT GROUP_CONCAT(CONCAT(reason,':',change_qty) ORDER BY id) FROM stock_movements WHERE order_id=${order.id}`)
        return [m === 'order:-2,cancel:2', `nhật ký: ${m}`]
      },
    },
    {
      sec: '1.6', title: 'Tổng tiền đơn hàng tính đúng',
      input: 'Đơn nhiều sản phẩm khác nhau',
      steps: '1. Thêm 2 biến thể khác nhau (số lượng 1 và 2)\n2. Đặt hàng\n3. Kiểm tra CSDL',
      expected: 'subtotal = Σ line_total; line_total = đơn giá × số lượng; total = subtotal + phí ship',
      async run() {
        const t = await L.login('customer@shoestore.vn'); clearCart('customer@shoestore.vn')
        const vs = L.sql("SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.stock>=5 AND p.status='active' AND p.deleted_at IS NULL ORDER BY v.id DESC LIMIT 2").split('\n').map(Number)
        await L.post('/cart/items', { variant_id: vs[0], quantity: 1 }, { token: t }); await L.post('/cart/items', { variant_id: vs[1], quantity: 2 }, { token: t })
        const id = (await ord(t)).json.data.id
        const [sub, ship, tot, sumLine, bad] = L.sql(`SELECT o.subtotal, o.shipping_fee, o.total, (SELECT SUM(line_total) FROM order_items WHERE order_id=o.id), (SELECT COUNT(*) FROM order_items WHERE order_id=o.id AND line_total<>unit_price*quantity) FROM orders o WHERE o.id=${id}`).split('\t').map(Number)
        return [sub === sumLine && tot === sub + ship && bad === 0, `subtotal=${sub}, Σline=${sumLine}, phí=${ship}, total=${tot}, dòng sai=${bad}`]
      },
    },
  ],
}
