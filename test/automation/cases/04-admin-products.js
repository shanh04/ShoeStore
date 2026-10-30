const L = require('../lib')

const staff = () => L.login('staff@shoestore.vn', 'password', true)
const newProduct = async (t, extra = {}) => {
  const r = await L.post('/admin/products', { name: `Giày Kiểm Thử ${L.uid()}`, sku: `T-${L.uid()}`, category_id: 1, brand_id: 1, base_price: 1000000, ...extra }, { token: t })
  if (r.status !== 201) throw new Error('Tạo sản phẩm lỗi: ' + JSON.stringify(r.json))
  return r.json.data
}

module.exports = {
  sheet: '4. QT Sản phẩm & Tồn kho',
  name: 'Quản lý sản phẩm, danh mục, biến thể, tồn kho (WBS 1.3)',
  prefix: 'TC_ADPROD',
  cases: [
    // ---------------- 1.1 Function ----------------
    {
      sec: '1.1', title: 'Danh sách sản phẩm quản trị gồm cả sản phẩm ẩn',
      input: 'Sản phẩm id=3 đang ẩn',
      steps: '1. Ẩn sản phẩm 3\n2. GET /admin/products?per_page=100',
      expected: 'Danh sách có cả sản phẩm ẩn; mỗi dòng có ảnh, giá, danh mục, trạng thái, tồn kho',
      async run() {
        L.sql("UPDATE products SET status='hidden' WHERE id=3")
        const d = (await L.get('/admin/products?per_page=100', { token: await staff() })).json.data
        L.sql("UPDATE products SET status='active' WHERE id=3")
        const p3 = d.find((p) => p.id === 3)
        return [p3?.status === 'hidden' && d.every((p) => 'image' in p && 'category_name' in p && 'total_stock' in p), `${d.length} sản phẩm; sản phẩm 3 trạng thái=${p3?.status}`]
      },
    },
    {
      sec: '1.1', title: 'Tìm sản phẩm theo mã SKU (sản phẩm và biến thể)',
      input: 'q = "SP0007" và q = "SP0007-40-2"',
      steps: '1. GET /admin/products?q=SP0007\n2. GET /admin/products?q=SP0007-40-2',
      expected: 'Cả hai đều trả về sản phẩm Adidas Superstar',
      async run() {
        const t = await staff()
        const a = (await L.get('/admin/products?q=SP0007', { token: t })).json.data
        const b = (await L.get('/admin/products?q=SP0007-40-2', { token: t })).json.data
        return [a.length === 1 && b.length === 1 && a[0].name === 'Adidas Superstar' && b[0].id === a[0].id, `SKU SP: ${a.map((p) => p.name)}; SKU biến thể: ${b.map((p) => p.name)}`]
      },
    },
    {
      sec: '1.1', title: 'Lọc theo tình trạng tồn kho “Hết hàng”',
      input: 'stock_status = out; 1 sản phẩm có toàn bộ biến thể tồn = 0',
      steps: '1. Đặt tồn mọi biến thể sản phẩm 30 = 0\n2. GET /admin/products?stock_status=out',
      expected: 'Danh sách chỉ gồm sản phẩm tổng tồn = 0, có sản phẩm 30',
      async run() {
        L.sql('UPDATE product_variants SET stock=0 WHERE product_id=30')
        const d = (await L.get('/admin/products?stock_status=out&per_page=100', { token: await staff() })).json.data
        return [d.length > 0 && d.every((p) => p.total_stock === 0) && d.some((p) => p.id === 30), `${d.length} sản phẩm hết hàng, có SP 30=${d.some((p) => p.id === 30)}`]
      },
    },
    {
      sec: '1.1', title: 'Thêm sản phẩm mới',
      input: 'Tên “Giày Lười Da Bò Cao Cấp”, SKU “gl-01”, danh mục Giày công sở, Biti\'s, giá 1.200.000, KM 990.000',
      steps: '1. POST /admin/products',
      expected: 'HTTP 201; slug tự sinh “giay-luoi-da-bo-cao-cap”; SKU chuẩn hóa “GL-01”; trạng thái Đang bán',
      async run() {
        const r = await L.post('/admin/products', { name: 'Giày Lười Da Bò Cao Cấp', sku: 'gl-01', category_id: 3, brand_id: 5, base_price: 1200000, sale_price: 990000 }, { token: await staff() })
        const p = r.json?.data
        return [r.status === 201 && p.slug === 'giay-luoi-da-bo-cao-cap' && p.sku === 'GL-01' && p.status === 'active', `HTTP ${r.status}, slug=${p?.slug}, sku=${p?.sku}, trạng thái=${p?.status}`]
      },
    },
    {
      sec: '1.1', title: 'Cập nhật thông tin sản phẩm',
      input: 'Đổi tên, mô tả, chất liệu, giá',
      steps: '1. PUT /admin/products/{id}',
      expected: 'Thông tin mới được lưu; slug cập nhật theo tên mới',
      async run() {
        const t = await staff(); const p = await newProduct(t)
        const r = await L.put(`/admin/products/${p.id}`, { name: 'Giày Đã Sửa Tên', sku: p.sku, category_id: 2, brand_id: 3, base_price: 750000, material: 'Da lộn', description: 'Mô tả mới' }, { token: t })
        const d = r.json?.data
        return [r.status === 200 && d.name === 'Giày Đã Sửa Tên' && d.slug === 'giay-da-sua-ten' && d.base_price === 750000 && d.material === 'Da lộn', `HTTP ${r.status}, ${d?.name} / ${d?.slug} / ${d?.base_price} / ${d?.material}`]
      },
    },
    {
      sec: '1.1', title: 'Ẩn và hiện lại sản phẩm',
      input: 'status = hidden rồi active',
      steps: '1. PATCH /admin/products/{id}/status hidden\n2. Khách xem chi tiết\n3. PATCH active',
      expected: 'Khi ẩn khách nhận 404; hiện lại thì khách xem được',
      async run() {
        const t = await staff(); const slug = L.sql('SELECT slug FROM products WHERE id=8')
        await L.patch('/admin/products/8/status', { status: 'hidden' }, { token: t })
        const a = (await L.get('/products/' + slug)).status
        await L.patch('/admin/products/8/status', { status: 'active' }, { token: t })
        const b = (await L.get('/products/' + slug)).status
        return [a === 404 && b === 200, `khi ẩn: ${a}; khi hiện: ${b}`]
      },
    },
    {
      sec: '1.1', title: 'Tạo biến thể hàng loạt (size × màu)',
      input: 'Size 38, 39, 40 × màu Đen, Trắng; tồn ban đầu 4',
      steps: '1. POST /admin/products/{id}/variants\n2. Gọi lại lần 2 với cùng tổ hợp',
      expected: 'Lần 1 tạo 6 biến thể, mỗi biến thể tồn 4, SKU dạng <SKU>-<size>-<màu>; lần 2 tạo 0 (không trùng)',
      async run() {
        const t = await staff(); const p = await newProduct(t)
        const body = { size_ids: [3, 4, 5], color_ids: [1, 2], stock: 4 }
        const a = await L.post(`/admin/products/${p.id}/variants`, body, { token: t })
        const b = await L.post(`/admin/products/${p.id}/variants`, body, { token: t })
        const v = a.json.data
        return [v.length === 6 && v.every((x) => x.stock === 4 && x.sku.startsWith(p.sku + '-')) && /0 biến thể/.test(b.json.message), `lần 1: ${a.json.message} (${v.length}); lần 2: ${b.json.message}; VD SKU ${v[0]?.sku}`]
      },
    },
    {
      sec: '1.1', title: 'Cập nhật tồn kho theo từng biến thể',
      input: 'Biến thể A: 4 → 20; biến thể B: 4 → 0; ghi chú “Nhập hàng đợt 2”',
      steps: '1. PATCH /admin/products/{id}/stock\n2. Kiểm tra stock_movements',
      expected: 'Tồn kho cập nhật đúng; nhật ký kho ghi +16 và −4 với lý do Điều chỉnh, người thực hiện, ghi chú',
      async run() {
        const t = await staff(); const p = await newProduct(t)
        const v = (await L.post(`/admin/products/${p.id}/variants`, { size_ids: [5, 6], color_ids: [1], stock: 4 }, { token: t })).json.data
        const r = await L.patch(`/admin/products/${p.id}/stock`, { items: [{ variant_id: v[0].id, stock: 20 }, { variant_id: v[1].id, stock: 0 }], note: 'Nhập hàng đợt 2' }, { token: t })
        const m = L.sql(`SELECT GROUP_CONCAT(CONCAT(m.reason,':',m.change_qty,':',IFNULL(m.note,'')) ORDER BY m.id) FROM stock_movements m JOIN product_variants v ON v.id=m.variant_id WHERE v.product_id=${p.id} AND m.reason='adjust'`)
        const s = r.json.data.map((x) => x.stock).join(',')
        return [s === '20,0' && m === 'adjust:16:Nhập hàng đợt 2,adjust:-4:Nhập hàng đợt 2', `tồn mới ${s}; nhật ký ${m}`]
      },
    },
    {
      sec: '1.1', title: 'Upload nhiều ảnh sản phẩm',
      input: '2 file PNG hợp lệ',
      steps: '1. POST /admin/products/{id}/images (multipart images[])\n2. Mở URL ảnh',
      expected: 'Lưu 2 ảnh, ảnh đầu tiên là ảnh đại diện; ảnh truy cập được qua web (HTTP 200)',
      async run() {
        const t = await staff(); const p = await newProduct(t)
        const r = await L.api('POST', `/admin/products/${p.id}/images`, { token: t, form: L.fileForm('images[]', [['a.png', L.PNG_1PX, 'image/png'], ['b.png', L.PNG_1PX, 'image/png']]) })
        const imgs = r.json?.data || []
        const http = imgs[0] ? (await fetch(`http://localhost/shoestore/backend/public/${imgs[0].path}`)).status : 0
        return [imgs.length === 2 && imgs[0].is_primary && !imgs[1].is_primary && http === 200, `${imgs.length} ảnh, đại diện=${imgs.map((i) => i.is_primary).join('/')}, tải ảnh HTTP ${http}`]
      },
    },
    {
      sec: '1.1', title: 'Đổi ảnh đại diện và xóa ảnh',
      input: 'Sản phẩm có 2 ảnh',
      steps: '1. PATCH ảnh 2 làm đại diện\n2. DELETE ảnh 2',
      expected: 'Ảnh 2 thành đại diện; sau khi xóa ảnh 2, file bị xóa và ảnh 1 tự thành đại diện',
      async run() {
        const t = await staff(); const p = await newProduct(t)
        const imgs = (await L.api('POST', `/admin/products/${p.id}/images`, { token: t, form: L.fileForm('images[]', [['a.png', L.PNG_1PX, 'image/png'], ['b.png', L.PNG_1PX, 'image/png']]) })).json.data
        const a = (await L.patch(`/admin/products/${p.id}/images/${imgs[1].id}/primary`, {}, { token: t })).json.data
        const b = (await L.del(`/admin/products/${p.id}/images/${imgs[1].id}`, { token: t })).json.data
        const gone = (await fetch(`http://localhost/shoestore/backend/public/${imgs[1].path}`)).status
        return [a.find((i) => i.id === imgs[1].id).is_primary && b.length === 1 && b[0].is_primary && gone === 404, `ảnh 2 đại diện=${a.find((i) => i.id === imgs[1].id)?.is_primary}; còn ${b.length} ảnh, đại diện=${b[0]?.is_primary}; file ảnh 2 HTTP ${gone}`]
      },
    },
    {
      sec: '1.1', title: 'Xóa sản phẩm chưa phát sinh đơn hàng',
      input: 'Sản phẩm mới có biến thể và ảnh, chưa có đơn',
      steps: '1. DELETE /admin/products/{id}',
      expected: 'Xóa hẳn sản phẩm cùng biến thể và ảnh',
      async run() {
        const t = await staff(); const p = await newProduct(t)
        await L.post(`/admin/products/${p.id}/variants`, { size_ids: [5], color_ids: [1], stock: 1 }, { token: t })
        const r = await L.del(`/admin/products/${p.id}`, { token: t })
        const left = L.sql(`SELECT CONCAT((SELECT COUNT(*) FROM products WHERE id=${p.id}),'/',(SELECT COUNT(*) FROM product_variants WHERE product_id=${p.id}))`)
        return [r.status === 200 && left === '0/0', `HTTP ${r.status} "${r.json?.message}"; còn lại SP/biến thể = ${left}`]
      },
    },
    {
      sec: '1.1', title: 'Xóa sản phẩm đã có trong đơn hàng (xóa mềm)',
      input: 'Sản phẩm id=1 đã có đơn',
      steps: '1. DELETE /admin/products/1\n2. Kiểm tra CSDL và đơn cũ',
      expected: 'Sản phẩm chuyển lưu trữ (deleted_at, ẩn), không mất dữ liệu đơn hàng cũ',
      async run() {
        const r = await L.del('/admin/products/1', { token: await staff() })
        const row = L.sql("SELECT deleted_at IS NOT NULL, status, (SELECT COUNT(*) FROM order_items WHERE product_id=1) FROM products WHERE id=1")
        L.sql("UPDATE products SET deleted_at=NULL, status='active' WHERE id=1")
        return [r.status === 200 && row.startsWith('1\thidden') && Number(row.split('\t')[2]) > 0, `"${r.json?.message}"; deleted/status/số dòng đơn: ${row.replace(/\t/g, ' / ')}`]
      },
    },
    {
      sec: '1.1', title: 'Quản lý danh mục, thương hiệu, size, màu',
      input: 'Thêm/sửa/xóa: danh mục “Giày trẻ em”, thương hiệu “New Balance”, size 46, màu Hồng #F472B6',
      steps: '1. POST /admin/catalog/{type}\n2. PUT đổi tên\n3. DELETE',
      expected: 'Mọi thao tác thành công; slug tự sinh không dấu',
      async run() {
        const t = await staff(); const res = []
        const items = { categories: { name: 'Giày trẻ em' }, brands: { name: 'New Balance' }, sizes: { value: '46', sort_order: 10 }, colors: { name: 'Hồng', hex_code: '#F472B6' } }
        for (const [type, body] of Object.entries(items)) {
          const c = await L.post(`/admin/catalog/${type}`, body, { token: t })
          const u = await L.put(`/admin/catalog/${type}/${c.json.data.id}`, body.name ? { ...body, name: body.name + ' 2' } : { ...body, value: '47' }, { token: t })
          const d = await L.del(`/admin/catalog/${type}/${c.json.data.id}`, { token: t })
          res.push(`${type}: ${c.status}/${u.status}/${d.status}${c.json.data.slug ? ' slug=' + c.json.data.slug : ''}`)
        }
        return [res.every((s) => s.includes('201/200/200')) && res[0].includes('giay-tre-em'), res.join('; ')]
      },
    },

    // ---------------- 1.2 Validation ----------------
    {
      sec: '1.2', title: 'Thêm sản phẩm thiếu trường bắt buộc',
      input: 'Không có tên, SKU, giá',
      steps: '1. POST /admin/products {category_id:1, brand_id:1}',
      expected: 'HTTP 422, lỗi tại name, sku, base_price',
      async run() {
        const r = await L.post('/admin/products', { category_id: 1, brand_id: 1 }, { token: await staff() })
        const e = Object.keys(r.json?.errors || {})
        return [r.status === 422 && ['name', 'sku', 'base_price'].every((k) => e.includes(k)), `HTTP ${r.status}; trường lỗi: ${e.join(', ')}`]
      },
    },
    {
      sec: '1.2', title: 'Mã SKU bị trùng',
      input: 'SKU = SP0001 (đã tồn tại)',
      steps: '1. POST /admin/products',
      expected: 'HTTP 422 “Mã SKU đã tồn tại”',
      async run() {
        const r = await L.post('/admin/products', { name: 'Trùng SKU', sku: 'SP0001', category_id: 1, brand_id: 1, base_price: 100000 }, { token: await staff() })
        return [r.status === 422 && r.json?.errors?.sku?.[0] === 'Mã SKU đã tồn tại', `HTTP ${r.status} ${r.json?.errors?.sku?.[0]}`]
      },
    },
    {
      sec: '1.2', title: 'Giá khuyến mãi lớn hơn hoặc bằng giá gốc',
      input: 'base_price = 500.000, sale_price = 600.000',
      steps: '1. POST /admin/products',
      expected: 'HTTP 422 “Giá khuyến mãi phải nhỏ hơn giá gốc”',
      async run() {
        const r = await L.post('/admin/products', { name: 'Sai giá', sku: `SG-${L.uid()}`, category_id: 1, brand_id: 1, base_price: 500000, sale_price: 600000 }, { token: await staff() })
        return [r.status === 422 && !!r.json?.errors?.sale_price, `HTTP ${r.status} ${r.json?.errors?.sale_price?.[0]}`]
      },
    },
    {
      sec: '1.2', title: 'Danh mục / thương hiệu không tồn tại',
      input: 'category_id = 999, brand_id = 999',
      steps: '1. POST /admin/products',
      expected: 'HTTP 422 tại category_id và brand_id',
      async run() {
        const r = await L.post('/admin/products', { name: 'Sai DM', sku: `DM-${L.uid()}`, category_id: 999, brand_id: 999, base_price: 100000 }, { token: await staff() })
        return [r.status === 422 && r.json?.errors?.category_id && r.json?.errors?.brand_id, `HTTP ${r.status}; ${JSON.stringify(r.json?.errors)}`]
      },
    },
    {
      sec: '1.2', title: 'Tồn kho âm hoặc không phải số',
      input: 'stock = −5; stock = "abc"',
      steps: '1. PATCH /admin/products/{id}/stock',
      expected: 'HTTP 422, tồn kho không thay đổi',
      async run() {
        const t = await staff(); const v = L.sqlNum('SELECT id FROM product_variants WHERE product_id=2 LIMIT 1'); const s0 = L.sqlNum(`SELECT stock FROM product_variants WHERE id=${v}`)
        const a = await L.patch('/admin/products/2/stock', { items: [{ variant_id: v, stock: -5 }] }, { token: t })
        const b = await L.patch('/admin/products/2/stock', { items: [{ variant_id: v, stock: 'abc' }] }, { token: t })
        const s1 = L.sqlNum(`SELECT stock FROM product_variants WHERE id=${v}`)
        return [a.status === 422 && b.status === 422 && s0 === s1, `−5: ${a.status}; "abc": ${b.status}; tồn ${s0}→${s1}`]
      },
    },
    {
      sec: '1.2', title: 'Mã màu sai định dạng',
      input: 'hex_code = "red"',
      steps: '1. POST /admin/catalog/colors',
      expected: 'HTTP 422 “Mã màu dạng #RRGGBB”',
      async run() {
        const r = await L.post('/admin/catalog/colors', { name: 'Đỏ tươi', hex_code: 'red' }, { token: await staff() })
        return [r.status === 422, `HTTP ${r.status} ${JSON.stringify(r.json?.errors)}`]
      },
    },
    {
      sec: '1.2', title: 'Không xóa được thương hiệu/màu đang được sử dụng',
      input: 'Thương hiệu Nike (id 1), màu Đen (id 1)',
      steps: '1. DELETE /admin/catalog/brands/1\n2. DELETE /admin/catalog/colors/1',
      expected: 'HTTP 409 “Mục này đang được sản phẩm sử dụng…”',
      async run() {
        const t = await staff()
        const a = await L.del('/admin/catalog/brands/1', { token: t }); const b = await L.del('/admin/catalog/colors/1', { token: t })
        return [a.status === 409 && b.status === 409, `thương hiệu: ${a.status}; màu: ${b.status} "${b.json?.message}"`]
      },
    },
    {
      sec: '1.2', title: 'Không xóa được biến thể đã bán',
      input: 'Biến thể có trong order_items',
      steps: '1. DELETE /admin/variants/{id}',
      expected: 'HTTP 409, gợi ý đặt tồn kho về 0',
      async run() {
        const v = L.sqlNum('SELECT variant_id FROM order_items WHERE variant_id IS NOT NULL LIMIT 1')
        const r = await L.del(`/admin/variants/${v}`, { token: await staff() })
        return [r.status === 409, `HTTP ${r.status} "${r.json?.message}"`]
      },
    },
    {
      sec: '1.2', title: 'Upload ảnh vượt dung lượng 3MB',
      input: 'File PNG 4MB',
      steps: '1. POST /admin/products/{id}/images',
      expected: 'HTTP 400 “… vượt quá 3MB”, không lưu ảnh',
      async run() {
        const big = Buffer.concat([L.PNG_1PX, Buffer.alloc(4 * 1024 * 1024)])
        const r = await L.api('POST', '/admin/products/3/images', { token: await staff(), form: L.fileForm('images[]', [['big.png', big, 'image/png']]) })
        return [r.status === 400 && /3MB/.test(r.json?.message), `HTTP ${r.status} "${r.json?.message}"`]
      },
    },

    // ---------------- 1.3 GUI ----------------
    {
      sec: '1.3', gui: true, title: 'Menu quản trị theo vai trò nhân viên',
      input: 'Đăng nhập staff@shoestore.vn',
      steps: '1. Đăng nhập /admin/login\n2. Kiểm tra menu bên trái',
      expected: 'Có Sản phẩm, Danh mục & thuộc tính, Đơn hàng, Khách hàng; KHÔNG có Tổng quan, Nhân viên & phân quyền',
      async run() {
        const p = await L.openPage('/admin/login')
        await L.uiLogin(p, 'staff@shoestore.vn')
        await p.getByRole('heading', { name: 'Sản phẩm' }).waitFor({ timeout: 8000 })
        const nav = p.locator('aside nav')
        const has = await Promise.all(['Sản phẩm', 'Danh mục & thuộc tính', 'Đơn hàng', 'Khách hàng'].map((n) => nav.getByRole('link', { name: n }).isVisible()))
        const no = await Promise.all(['Tổng quan', 'Nhân viên & phân quyền'].map((n) => nav.getByRole('link', { name: n }).count()))
        await p.closeAll()
        return [has.every(Boolean) && no.every((c) => c === 0), `mục có: ${has.join('/')}; mục ẩn (số lượng): ${no.join('/')}`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Trang danh sách sản phẩm quản trị',
      input: 'Đăng nhập nhân viên, mở /admin/products',
      steps: '1. Mở trang\n2. Gõ “vans” vào ô tìm kiếm, Enter',
      expected: 'Bảng có cột Sản phẩm, Danh mục, Giá bán, Tồn kho, Trạng thái; tìm kiếm lọc còn sản phẩm Vans',
      async run() {
        const p = await L.openPage('/admin/products', { token: await staff() })
        const heads = await p.locator('thead th').allTextContents()
        await p.getByPlaceholder('Tìm theo tên hoặc SKU…').fill('vans'); await p.keyboard.press('Enter')
        await p.waitForURL(/q=vans/); await p.waitForTimeout(800)
        const rows = await p.locator('tbody tr').allTextContents()
        await p.closeAll()
        return [['Sản phẩm', 'Danh mục', 'Giá bán', 'Tồn kho', 'Trạng thái'].every((h) => heads.includes(h)) && rows.length > 0 && rows.every((r) => /Vans/.test(r)), `cột: ${heads.join(', ')}; ${rows.length} dòng sau khi tìm "vans"`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Form thêm sản phẩm hiển thị lỗi theo trường',
      input: 'SKU = SP0001 (trùng)',
      steps: '1. Mở /admin/products/new\n2. Điền form với SKU trùng, bấm “Tạo sản phẩm”',
      expected: 'Dòng lỗi “Mã SKU đã tồn tại” hiện ngay dưới ô SKU',
      async run() {
        const p = await L.openPage('/admin/products/new', { token: await staff() })
        await p.getByLabel('Tên sản phẩm *').fill('Giày GUI')
        await p.getByLabel('Mã SKU *').fill('SP0001')
        await p.locator('select').nth(0).selectOption({ label: 'Sneaker' })
        await p.locator('select').nth(1).selectOption({ label: 'Nike' })
        await p.getByLabel('Giá gốc (đ) *').fill('500000')
        await p.getByRole('button', { name: 'Tạo sản phẩm' }).click()
        const ok = await L.visible(p.getByText('Mã SKU đã tồn tại'), 5000)
        await p.closeAll()
        return [ok, `lỗi SKU hiển thị=${ok}`]
      },
    },

    // ---------------- 1.4 Security ----------------
    {
      sec: '1.4', title: 'Chặn upload file độc hại giả dạng ảnh',
      input: 'evil.png có nội dung <?php system($_GET[c]); ?>',
      steps: '1. POST /admin/products/{id}/images',
      expected: 'HTTP 400 “… không phải ảnh hợp lệ”, file không được lưu',
      async run() {
        const n0 = L.sqlNum('SELECT COUNT(*) FROM product_images')
        const r = await L.api('POST', '/admin/products/3/images', { token: await staff(), form: L.fileForm('images[]', [['evil.png', Buffer.from('<?php system($_GET["c"]); ?>'), 'image/png']]) })
        return [r.status === 400 && L.sqlNum('SELECT COUNT(*) FROM product_images') === n0, `HTTP ${r.status} "${r.json?.message}"`]
      },
    },
    {
      sec: '1.4', title: 'Không thực thi được script trong thư mục uploads',
      input: 'File test.php đặt trong backend/public/uploads/',
      steps: '1. Tạo file PHP trong uploads\n2. Truy cập qua trình duyệt',
      expected: 'HTTP 403, mã PHP không được chạy',
      async run() {
        const f = require('path').join(L.ROOT, 'backend/public/uploads/tc_test.php')
        require('fs').writeFileSync(f, '<?php echo "EXECUTED";')
        const r = await fetch('http://localhost/shoestore/backend/public/uploads/tc_test.php'); const body = await r.text()
        require('fs').unlinkSync(f)
        return [r.status === 403 && !body.includes('EXECUTED'), `HTTP ${r.status}, mã chạy=${body.includes('EXECUTED')}`]
      },
    },
    {
      sec: '1.4', title: 'Khách hàng không gọi được API quản trị sản phẩm',
      input: 'Token customer@shoestore.vn',
      steps: '1. POST /admin/products, PATCH /admin/products/1/stock, DELETE /admin/catalog/brands/1',
      expected: 'Tất cả HTTP 403',
      async run() {
        const t = await L.login('customer@shoestore.vn')
        const c = [(await L.post('/admin/products', {}, { token: t })).status, (await L.patch('/admin/products/1/stock', {}, { token: t })).status, (await L.del('/admin/catalog/brands/1', { token: t })).status]
        return [c.every((x) => x === 403), `mã: ${c.join(', ')}`]
      },
    },
    {
      sec: '1.4', title: 'Chống XSS: loại bỏ thẻ HTML trong nội dung sản phẩm',
      input: 'Tên “<b>Giày</b> XSS”, mô tả “<script>alert(1)</script>An toàn”',
      steps: '1. POST /admin/products\n2. Đọc lại dữ liệu',
      expected: 'Thẻ HTML/script bị loại bỏ trước khi lưu',
      async run() {
        const r = await L.post('/admin/products', { name: '<b>Giày</b> XSS', sku: `X-${L.uid()}`, category_id: 1, brand_id: 1, base_price: 100000, description: '<script>alert(1)</script>An toàn' }, { token: await staff() })
        const d = r.json.data
        return [!/[<>]/.test(d.name) && !/<script/i.test(d.description), `tên="${d.name}", mô tả="${d.description}"`]
      },
    },
    {
      sec: '1.4', title: 'Chặn đường dẫn nguy hiểm trong banner',
      input: 'link = "javascript:alert(1)", image = "data:text/html,…"',
      steps: '1. POST /admin/catalog/banners',
      expected: 'HTTP 422, không lưu banner',
      async run() {
        const r = await L.post('/admin/catalog/banners', { title: 'XSS banner', image: 'data:text/html,abc', link: 'javascript:alert(1)' }, { token: await staff() })
        return [r.status === 422, `HTTP ${r.status} ${JSON.stringify(r.json?.errors)}`]
      },
    },
    {
      sec: '1.4', title: 'Không truy cập được bảng tùy ý qua API danh mục',
      input: 'type = users, api_tokens',
      steps: '1. GET /admin/catalog/users\n2. GET /admin/catalog/api_tokens',
      expected: 'HTTP 404 “Loại dữ liệu không hợp lệ”, không lộ dữ liệu',
      async run() {
        const t = await staff()
        const a = await L.get('/admin/catalog/users', { token: t }); const b = await L.get('/admin/catalog/api_tokens', { token: t })
        return [a.status === 404 && b.status === 404 && !a.text.includes('password_hash'), `users: ${a.status}; api_tokens: ${b.status}`]
      },
    },

    // ---------------- 1.5 Performance ----------------
    {
      sec: '1.5', title: 'Thời gian tải danh sách sản phẩm quản trị',
      input: '20 lượt GET /admin/products với các bộ lọc',
      steps: '1. Gọi 20 lần, đo thời gian',
      expected: 'Mỗi lượt ≤ 3 giây',
      async run() {
        const t = await staff(); const ms = []
        const qs = ['', '?q=SP00', '?stock_status=low', '?category_id=1&min_price=1000000', '?page=2&per_page=10']
        for (let i = 0; i < 20; i++) ms.push((await L.get('/admin/products' + qs[i % 5], { token: t })).ms)
        return [Math.max(...ms) <= 3000, `trung bình ${Math.round(ms.reduce((a, b) => a + b) / ms.length)} ms, lớn nhất ${Math.max(...ms)} ms`]
      },
    },

    // ---------------- 1.6 Data ----------------
    {
      sec: '1.6', title: 'Nhật ký kho khớp với tồn kho thực tế',
      input: 'Biến thể mới: tạo với tồn 5, điều chỉnh lên 12, bán 2, hủy đơn',
      steps: '1. Thực hiện chuỗi thao tác\n2. So sánh Σ change_qty trong stock_movements với stock',
      expected: 'Tổng thay đổi trong nhật ký = tồn kho hiện tại (12)',
      async run() {
        const t = await staff(); const p = await newProduct(t)
        const v = (await L.post(`/admin/products/${p.id}/variants`, { size_ids: [6], color_ids: [1], stock: 5 }, { token: t })).json.data[0]
        await L.patch(`/admin/products/${p.id}/stock`, { items: [{ variant_id: v.id, stock: 12 }] }, { token: t })
        const c = await L.login('customer@shoestore.vn'); const { order } = await L.placeOrder(c, { variantId: v.id, qty: 2 })
        await L.post(`/orders/${order.code}/cancel`, {}, { token: c })
        const [stock, sum] = L.sql(`SELECT stock, (SELECT SUM(change_qty) FROM stock_movements WHERE variant_id=${v.id}) FROM product_variants WHERE id=${v.id}`).split('\t').map(Number)
        return [stock === 12 && sum === stock, `tồn kho=${stock}, Σ nhật ký=${sum}`]
      },
    },
    {
      sec: '1.6', title: 'Ràng buộc duy nhất biến thể (sản phẩm, size, màu)',
      input: 'Chèn trực tiếp biến thể trùng tổ hợp vào CSDL',
      steps: '1. INSERT product_variants trùng (product_id, size_id, color_id)',
      expected: 'CSDL từ chối (lỗi Duplicate entry)',
      async run() {
        try {
          L.sql("INSERT INTO product_variants (product_id,size_id,color_id,sku,stock) SELECT product_id,size_id,color_id,CONCAT(sku,'-DUP'),1 FROM product_variants WHERE id=1")
          return [false, 'CSDL cho phép chèn trùng']
        } catch (e) {
          return [/Duplicate entry/.test(e.stderr?.toString() || e.message), 'CSDL báo: ' + (e.stderr?.toString() || e.message).split('\n')[0].slice(0, 120)]
        }
      },
    },
  ],
}
