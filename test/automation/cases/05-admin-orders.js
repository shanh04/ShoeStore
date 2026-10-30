const L = require('../lib')

const staff = () => L.login('staff@shoestore.vn', 'password', true)
const setStatus = (t, id, status, note) => L.patch(`/admin/orders/${id}/status`, { status, note }, { token: t })
const newOrder = async (opts) => (await L.placeOrder(await L.login('customer@shoestore.vn'), opts))

module.exports = {
  sheet: '5. QT Đơn hàng',
  name: 'Quản lý đơn hàng – nhân viên/quản trị (WBS 1.4)',
  prefix: 'TC_ADORD',
  cases: [
    // ---------------- 1.1 Function ----------------
    {
      sec: '1.1', title: 'Danh sách đơn hàng có số đếm theo trạng thái',
      input: 'GET /admin/orders',
      steps: '1. Gọi API danh sách đơn',
      expected: 'Trả danh sách mới nhất trước kèm meta.status_counts khớp CSDL',
      async run() {
        const r = (await L.get('/admin/orders', { token: await staff() })).json
        const db = Object.fromEntries(L.sql('SELECT status, COUNT(*) FROM orders GROUP BY status').split('\n').map((l) => { const [k, v] = l.split('\t'); return [k, +v] }))
        const sorted = r.data.every((o, i, a) => i === 0 || a[i - 1].created_at >= o.created_at)
        return [JSON.stringify(r.meta.status_counts) === JSON.stringify(db) && sorted, `đếm: ${JSON.stringify(r.meta.status_counts)}; mới nhất trước=${sorted}`]
      },
    },
    {
      sec: '1.1', title: 'Lọc đơn theo trạng thái',
      input: 'status = completed',
      steps: '1. GET /admin/orders?status=completed',
      expected: 'Mọi đơn có trạng thái Hoàn thành, số lượng khớp CSDL',
      async run() {
        const r = (await L.get('/admin/orders?status=completed', { token: await staff() })).json
        const n = L.sqlNum("SELECT COUNT(*) FROM orders WHERE status='completed'")
        return [r.data.every((o) => o.status === 'completed') && r.meta.total === n, `${r.meta.total} đơn (CSDL ${n})`]
      },
    },
    {
      sec: '1.1', title: 'Tìm đơn theo mã đơn và số điện thoại',
      input: 'code = mã đơn vừa đặt; code = 0912000002',
      steps: '1. GET /admin/orders?code=<mã>\n2. GET /admin/orders?code=0912000002',
      expected: 'Tìm đúng đơn theo mã; tìm theo SĐT trả các đơn của SĐT đó',
      async run() {
        const t = await staff(); const { order } = await newOrder()
        const a = (await L.get('/admin/orders?code=' + order.code, { token: t })).json.data
        const b = (await L.get('/admin/orders?code=0912000002', { token: t })).json.data
        return [a.length === 1 && a[0].code === order.code && b.length > 0 && b.every((o) => o.phone === '0912000002'), `theo mã: ${a.map((o) => o.code)}; theo SĐT: ${b.length} đơn`]
      },
    },
    {
      sec: '1.1', title: 'Lọc đơn theo khoảng thời gian',
      input: 'from = 7 ngày trước, to = hôm nay',
      steps: '1. GET /admin/orders?from=…&to=…',
      expected: 'Chỉ có đơn đặt trong khoảng; số lượng khớp CSDL',
      async run() {
        const d = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)
        const r = (await L.get(`/admin/orders?from=${d(7)}&to=${d(0)}&per_page=100`, { token: await staff() })).json
        const n = L.sqlNum(`SELECT COUNT(*) FROM orders WHERE created_at BETWEEN '${d(7)} 00:00:00' AND '${d(0)} 23:59:59'`)
        return [r.meta.total === n && r.data.every((o) => o.created_at.slice(0, 10) >= d(7)), `${r.meta.total} đơn (CSDL ${n})`]
      },
    },
    {
      sec: '1.1', title: 'Xem chi tiết đơn hàng',
      input: 'Đơn vừa đặt',
      steps: '1. GET /admin/orders/{id}',
      expected: 'Có người nhận, SĐT, địa chỉ, ghi chú, sản phẩm (size/màu/SL), tổng tiền, khách đặt, lịch sử, các trạng thái được phép chuyển',
      async run() {
        const { order } = await newOrder({ info: { note: 'Giao giờ hành chính' } })
        const o = (await L.get(`/admin/orders/${order.id}`, { token: await staff() })).json.data
        const ok = o.recipient_name && o.phone && o.address_text && o.note === 'Giao giờ hành chính' && o.items[0].size_value && o.customer_email === 'customer@shoestore.vn' && o.allowed_transitions.join() === 'confirmed,cancelled'
        return [ok, `${o.recipient_name} / ${o.phone} / ghi chú "${o.note}" / ${o.items.length} SP / được chuyển: ${o.allowed_transitions}`]
      },
    },
    {
      sec: '1.1', title: 'Xử lý đơn theo đầy đủ luồng đến Hoàn thành',
      input: 'Đơn COD mới',
      steps: '1. Chuyển lần lượt: Đã xác nhận → Đang chuẩn bị → Đang giao → Hoàn thành',
      expected: 'Mỗi bước HTTP 200; kết thúc ở Hoàn thành; đơn COD tự chuyển Đã thanh toán',
      async run() {
        const t = await staff(); const { order } = await newOrder()
        const codes = []
        for (const s of ['confirmed', 'preparing', 'shipping', 'completed']) codes.push((await setStatus(t, order.id, s)).status)
        const [st, pay] = L.sql(`SELECT status, payment_status FROM orders WHERE id=${order.id}`).split('\t')
        return [codes.every((c) => c === 200) && st === 'completed' && pay === 'paid', `mã: ${codes.join(',')}; trạng thái=${st}, thanh toán=${pay}`]
      },
    },
    {
      sec: '1.1', title: 'Hoàn thành đơn cộng số lượng đã bán',
      input: 'Đơn 2 đôi của 1 sản phẩm',
      steps: '1. Đặt đơn 2 đôi\n2. Chuyển đến Hoàn thành\n3. So sánh products.sold_count',
      expected: 'sold_count của sản phẩm tăng đúng 2',
      async run() {
        const t = await staff(); const { order } = await newOrder({ qty: 2 })
        const pid = order.items[0].product_id; const s0 = L.sqlNum(`SELECT sold_count FROM products WHERE id=${pid}`)
        for (const s of ['confirmed', 'preparing', 'shipping', 'completed']) await setStatus(t, order.id, s)
        const s1 = L.sqlNum(`SELECT sold_count FROM products WHERE id=${pid}`)
        return [s1 === s0 + 2, `sold_count ${s0} → ${s1}`]
      },
    },
    {
      sec: '1.1', title: 'Xác nhận đã nhận chuyển khoản',
      input: 'Đơn chuyển khoản chưa thanh toán',
      steps: '1. PATCH /admin/orders/{id}/payment {payment_status: paid}',
      expected: 'payment_status = paid',
      async run() {
        const { order } = await newOrder({ info: { payment_method: 'bank_transfer' } })
        const r = await L.patch(`/admin/orders/${order.id}/payment`, { payment_status: 'paid' }, { token: await staff() })
        return [r.status === 200 && r.json.data.payment_status === 'paid', `HTTP ${r.status}, thanh toán=${r.json?.data?.payment_status}`]
      },
    },
    {
      sec: '1.1', title: 'Nhân viên hủy đơn đang chuẩn bị',
      input: 'Đơn 3 đôi ở trạng thái Đang chuẩn bị, lý do “Hết hàng tại kho”',
      steps: '1. Chuyển đơn đến Đang chuẩn bị\n2. PATCH status = cancelled kèm ghi chú',
      expected: 'Đơn Đã hủy, lý do được lưu, tồn kho hoàn lại 3',
      async run() {
        const t = await staff(); const { order, variantId } = await newOrder({ qty: 3 })
        await setStatus(t, order.id, 'confirmed'); await setStatus(t, order.id, 'preparing')
        const s0 = L.sqlNum(`SELECT stock FROM product_variants WHERE id=${variantId}`)
        const r = await setStatus(t, order.id, 'cancelled', 'Hết hàng tại kho')
        const s1 = L.sqlNum(`SELECT stock FROM product_variants WHERE id=${variantId}`)
        return [r.status === 200 && r.json.data.cancelled_reason === 'Hết hàng tại kho' && s1 === s0 + 3, `HTTP ${r.status}, lý do "${r.json?.data?.cancelled_reason}", tồn ${s0}→${s1}`]
      },
    },

    // ---------------- 1.2 Validation ----------------
    {
      sec: '1.2', title: 'Chuyển trạng thái sai luồng',
      input: 'Đơn Chờ xác nhận → Đang giao / Hoàn thành',
      steps: '1. PATCH status = shipping\n2. PATCH status = completed',
      expected: 'HTTP 409 “Không thể chuyển đơn từ … sang …”, trạng thái không đổi',
      async run() {
        const t = await staff(); const { order } = await newOrder()
        const a = await setStatus(t, order.id, 'shipping'); const b = await setStatus(t, order.id, 'completed')
        return [a.status === 409 && b.status === 409 && L.sql(`SELECT status FROM orders WHERE id=${order.id}`) === 'pending', `→shipping: ${a.status}; →completed: ${b.status} "${b.json?.message}"`]
      },
    },
    {
      sec: '1.2', title: 'Không đổi được trạng thái đơn đã kết thúc',
      input: 'Đơn Đã hủy → Đã xác nhận; đơn Hoàn thành → Đã hủy',
      steps: '1. Hủy 1 đơn rồi xác nhận lại\n2. Hủy 1 đơn đã hoàn thành',
      expected: 'Cả hai HTTP 409; đơn đang giao không được hủy',
      async run() {
        const t = await staff(); const a = await newOrder(); const b = await newOrder()
        await setStatus(t, a.order.id, 'cancelled', 'x')
        const r1 = await setStatus(t, a.order.id, 'confirmed')
        for (const s of ['confirmed', 'preparing', 'shipping']) await setStatus(t, b.order.id, s)
        const r2 = await setStatus(t, b.order.id, 'cancelled', 'x')
        return [r1.status === 409 && r2.status === 409, `hủy→xác nhận: ${r1.status}; đang giao→hủy: ${r2.status}`]
      },
    },
    {
      sec: '1.2', title: 'Giá trị trạng thái không hợp lệ',
      input: 'status = "shipped", payment_status = "half"',
      steps: '1. PATCH /status và /payment với giá trị lạ',
      expected: 'HTTP 422',
      async run() {
        const t = await staff(); const { order } = await newOrder()
        const a = await setStatus(t, order.id, 'shipped'); const b = await L.patch(`/admin/orders/${order.id}/payment`, { payment_status: 'half' }, { token: t })
        return [a.status === 422 && b.status === 422, `status: ${a.status}; payment: ${b.status}`]
      },
    },
    {
      sec: '1.2', title: 'Tham số lọc ngày sai định dạng / đơn không tồn tại',
      input: 'from = "30/10/2026"; id = 999999',
      steps: '1. GET /admin/orders?from=30/10/2026\n2. GET /admin/orders/999999',
      expected: 'Ngày sai bị bỏ qua (HTTP 200, không lỗi); đơn không tồn tại HTTP 404',
      async run() {
        const t = await staff()
        const a = await L.get('/admin/orders?from=30/10/2026', { token: t }); const b = await L.get('/admin/orders/999999', { token: t })
        return [a.status === 200 && b.status === 404, `ngày sai: ${a.status}; đơn không tồn tại: ${b.status}`]
      },
    },

    // ---------------- 1.3 GUI ----------------
    {
      sec: '1.3', gui: true, title: 'Trang quản lý đơn hàng có tab trạng thái kèm số lượng',
      input: 'Đăng nhập nhân viên, mở /admin/orders',
      steps: '1. Mở trang\n2. Bấm tab “Chờ xác nhận”',
      expected: 'Có 7 tab (Tất cả + 6 trạng thái) kèm số đơn; bấm tab lọc đúng đơn',
      async run() {
        const p = await L.openPage('/admin/orders', { token: await staff() })
        const tabs = await p.locator('button', { hasText: /\(\d+\)/ }).count()
        await p.getByRole('button', { name: /^Chờ xác nhận/ }).click(); await p.waitForURL(/status=pending/); await p.waitForTimeout(800)
        const badges = await p.locator('tbody tr td:last-child').allTextContents()
        await p.closeAll()
        return [tabs === 7 && badges.length > 0 && badges.every((b) => b.includes('Chờ xác nhận')), `${tabs} tab; sau lọc ${badges.length} đơn đều "Chờ xác nhận"`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Chi tiết đơn chỉ hiện nút trạng thái hợp lệ và cập nhật được',
      input: 'Đơn Chờ xác nhận',
      steps: '1. Mở /admin/orders/{id}\n2. Kiểm tra các nút\n3. Bấm “Xác nhận đơn”, đồng ý hộp thoại',
      expected: 'Chỉ có nút “Xác nhận đơn” và “Hủy đơn”; sau khi bấm, trạng thái hiển thị “Đã xác nhận” và lịch sử thêm 1 dòng',
      async run() {
        const { order } = await newOrder()
        const p = await L.openPage(`/admin/orders/${order.id}`, { token: await staff() })
        p.on('dialog', (d) => d.accept())
        const btns = await Promise.all(['Xác nhận đơn', 'Hủy đơn', 'Bắt đầu chuẩn bị', 'Hoàn thành'].map((n) => p.getByRole('button', { name: n, exact: true }).count()))
        await p.getByRole('button', { name: 'Xác nhận đơn', exact: true }).click()
        const ok = await L.visible(p.getByText(/Đã cập nhật trạng thái: Đã xác nhận/), 5000)
        await p.closeAll()
        return [btns.join() === '1,1,0,0' && ok && L.sql(`SELECT status FROM orders WHERE id=${order.id}`) === 'confirmed', `số nút [Xác nhận, Hủy, Chuẩn bị, Hoàn thành] = ${btns.join(',')}; cập nhật thành công=${ok}`]
      },
    },

    // ---------------- 1.4 Security ----------------
    {
      sec: '1.4', title: 'Khách hàng không gọi được API quản lý đơn',
      input: 'Token customer@shoestore.vn',
      steps: '1. GET /admin/orders\n2. PATCH /admin/orders/{id}/status',
      expected: 'HTTP 403',
      async run() {
        const t = await L.login('customer@shoestore.vn')
        const a = await L.get('/admin/orders', { token: t }); const b = await setStatus(t, 1, 'completed')
        return [a.status === 403 && b.status === 403, `danh sách: ${a.status}; đổi trạng thái: ${b.status}`]
      },
    },
    {
      sec: '1.4', title: 'Lịch sử lưu người thực hiện và thời điểm',
      input: 'Nhân viên staff@shoestore.vn xác nhận đơn',
      steps: '1. Xác nhận đơn\n2. Xem lịch sử trạng thái',
      expected: 'Dòng lịch sử mới ghi đúng người đổi (Phạm Minh Tuấn Anh – Nhân viên) và thời gian',
      async run() {
        const t = await staff(); const { order } = await newOrder()
        const h = (await setStatus(t, order.id, 'confirmed', 'Đã gọi xác nhận')).json.data.history.at(-1)
        return [h.changed_by_name === 'Phạm Minh Tuấn Anh' && h.changed_by_role === 'staff' && h.to_status === 'confirmed' && !!h.created_at && h.note === 'Đã gọi xác nhận', `${h.from_status}→${h.to_status} bởi ${h.changed_by_name} (${h.changed_by_role}) lúc ${h.created_at}, ghi chú "${h.note}"`]
      },
    },

    // ---------------- 1.5 Performance ----------------
    {
      sec: '1.5', title: 'Thời gian tải danh sách và chi tiết đơn',
      input: '20 lượt danh sách (có lọc) + 10 lượt chi tiết',
      steps: '1. Gọi API, đo thời gian',
      expected: 'Mỗi lượt ≤ 3 giây',
      async run() {
        const t = await staff(); const ms = []
        for (let i = 0; i < 20; i++) ms.push((await L.get(['/admin/orders', '/admin/orders?status=pending', '/admin/orders?code=DH'][i % 3], { token: t })).ms)
        for (let i = 1; i <= 10; i++) ms.push((await L.get(`/admin/orders/${i}`, { token: t })).ms)
        return [Math.max(...ms) <= 3000, `trung bình ${Math.round(ms.reduce((a, b) => a + b) / ms.length)} ms, lớn nhất ${Math.max(...ms)} ms`]
      },
    },

    // ---------------- 1.6 Data ----------------
    {
      sec: '1.6', title: 'Lịch sử trạng thái đầy đủ và đúng thứ tự',
      input: 'Đơn đi hết luồng đến Hoàn thành',
      steps: '1. Xử lý đơn qua 4 bước\n2. Đọc order_status_histories',
      expected: '5 dòng theo thứ tự: (null→pending), pending→confirmed, confirmed→preparing, preparing→shipping, shipping→completed',
      async run() {
        const t = await staff(); const { order } = await newOrder()
        for (const s of ['confirmed', 'preparing', 'shipping', 'completed']) await setStatus(t, order.id, s)
        const h = L.sql(`SELECT GROUP_CONCAT(CONCAT(IFNULL(from_status,'null'),'>',to_status) ORDER BY id) FROM order_status_histories WHERE order_id=${order.id}`)
        return [h === 'null>pending,pending>confirmed,confirmed>preparing,preparing>shipping,shipping>completed', h]
      },
    },
    {
      sec: '1.6', title: 'Gửi email thông báo khi đổi trạng thái đơn',
      input: 'Xác nhận đơn',
      steps: '1. Đổi trạng thái sang Đã xác nhận\n2. Kiểm tra mail.log',
      expected: 'Có email “Cập nhật trạng thái đơn hàng: Đã xác nhận – đơn <mã>” gửi tới khách',
      async run() {
        const t = await staff(); const { order } = await newOrder()
        const subj = `Cập nhật trạng thái đơn hàng: Đã xác nhận – đơn ${order.code}`
        const n0 = L.mailCount(subj)
        await setStatus(t, order.id, 'confirmed')
        return [L.mailCount(subj) === n0 + 1 && L.mailCount(`TO: customer@shoestore.vn | SUBJECT: [ShoeStore] ${subj}`) >= 1, `số email "${subj}": ${L.mailCount(subj)}`]
      },
    },
  ],
}
