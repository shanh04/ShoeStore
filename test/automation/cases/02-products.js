const L = require('../lib')

const list = (qs) => L.get('/products?' + qs)
const price = (p) => p.sale_price ?? p.base_price

module.exports = {
  sheet: '2. Sản phẩm (Khách hàng)',
  name: 'Trang chủ, tìm kiếm, lọc, chi tiết sản phẩm (WBS 2.3)',
  prefix: 'TC_PROD',
  cases: [
    // ---------------- 1.1 Function ----------------
    {
      sec: '1.1', title: 'Dữ liệu trang chủ',
      input: 'GET /home',
      steps: '1. Gọi API trang chủ',
      expected: 'Có banner, danh mục nổi bật, 8 sản phẩm mới (giảm dần theo ngày), 8 sản phẩm bán chạy (giảm dần theo số lượng bán)',
      async run() {
        const d = (await L.get('/home')).json.data
        const newOk = d.new_products.every((p, i, a) => i === 0 || a[i - 1].created_at >= p.created_at)
        const bestOk = d.best_sellers.every((p, i, a) => i === 0 || a[i - 1].sold_count >= p.sold_count)
        const ok = d.banners.length > 0 && d.featured_categories.length > 0 && d.new_products.length === 8 && d.best_sellers.length === 8 && newOk && bestOk
        return [ok, `banner=${d.banners.length}, danh mục nổi bật=${d.featured_categories.length}, mới=${d.new_products.length} (đúng thứ tự=${newOk}), bán chạy=${d.best_sellers.length} (đúng thứ tự=${bestOk})`]
      },
    },
    {
      sec: '1.1', title: 'Tìm kiếm sản phẩm theo tên',
      input: 'q = "nike"',
      steps: '1. GET /products?q=nike',
      expected: 'Mọi kết quả có tên hoặc thương hiệu chứa “nike”; số lượng khớp CSDL',
      async run() {
        const r = (await list('q=nike&per_page=48')).json
        const all = r.data.every((p) => /nike/i.test(p.name) || /nike/i.test(p.brand_name))
        const expect = L.sqlNum("SELECT COUNT(*) FROM products p JOIN brands b ON b.id=p.brand_id WHERE p.status='active' AND p.deleted_at IS NULL AND (p.name LIKE '%nike%' OR b.name LIKE '%nike%')")
        return [all && r.meta.total === expect && expect > 0, `${r.meta.total} kết quả (CSDL: ${expect}), tất cả chứa "nike"=${all}`]
      },
    },
    {
      sec: '1.1', title: 'Gợi ý tìm kiếm khi gõ từ khóa',
      input: 'q = "ad"',
      steps: '1. GET /products/suggest?q=ad',
      expected: 'Trả tối đa 6 gợi ý, mỗi gợi ý có tên, slug, ảnh, giá',
      async run() {
        const d = (await L.get('/products/suggest?q=ad')).json.data
        const ok = d.length > 0 && d.length <= 6 && d.every((p) => p.name && p.slug && p.image && p.base_price)
        return [ok, `${d.length} gợi ý: ${d.slice(0, 3).map((p) => p.name).join(', ')}…`]
      },
    },
    {
      sec: '1.1', title: 'Lọc theo loại giày',
      input: 'categories = sandal',
      steps: '1. GET /products?categories=sandal',
      expected: 'Chỉ trả sản phẩm thuộc loại Sandal',
      async run() {
        const r = (await list('categories=sandal&per_page=48')).json
        const ok = r.data.length > 0 && r.data.every((p) => p.category_name === 'Sandal')
        return [ok, `${r.meta.total} sản phẩm, loại: ${[...new Set(r.data.map((p) => p.category_name))].join(', ')}`]
      },
    },
    {
      sec: '1.1', title: 'Lọc nhiều thương hiệu cùng lúc',
      input: 'brands = nike,adidas',
      steps: '1. GET /products?brands=nike,adidas',
      expected: 'Chỉ có sản phẩm Nike hoặc Adidas, đủ số lượng của cả 2 hãng',
      async run() {
        const r = (await list('brands=nike,adidas&per_page=48')).json
        const brands = [...new Set(r.data.map((p) => p.brand_name))].sort().join(',')
        const expect = L.sqlNum("SELECT COUNT(*) FROM products p JOIN brands b ON b.id=p.brand_id WHERE b.slug IN ('nike','adidas') AND p.status='active' AND p.deleted_at IS NULL")
        return [brands === 'Adidas,Nike' && r.meta.total === expect, `hãng: ${brands}; ${r.meta.total} sản phẩm (CSDL: ${expect})`]
      },
    },
    {
      sec: '1.1', title: 'Lọc kết hợp size + màu (cùng một biến thể còn hàng)',
      input: 'sizes = 42, colors = 1 (Đen)',
      steps: '1. GET /products?sizes=42&colors=1\n2. Đối chiếu CSDL',
      expected: 'Mỗi sản phẩm trả về đều có biến thể size 42 màu Đen còn hàng; số lượng khớp CSDL',
      async run() {
        const r = (await list('sizes=42&colors=1&per_page=48')).json
        const ids = r.data.map((p) => p.id)
        const expect = L.sql("SELECT GROUP_CONCAT(DISTINCT v.product_id ORDER BY v.product_id) FROM product_variants v JOIN sizes s ON s.id=v.size_id JOIN products p ON p.id=v.product_id WHERE s.value='42' AND v.color_id=1 AND v.stock>0 AND p.status='active' AND p.deleted_at IS NULL")
        return [ids.sort((a, b) => a - b).join(',') === expect, `${ids.length} sản phẩm; khớp CSDL=${ids.join(',') === expect}`]
      },
    },
    {
      sec: '1.1', title: 'Lọc theo khoảng giá',
      input: 'min_price = 1.000.000, max_price = 2.000.000',
      steps: '1. GET /products?min_price=1000000&max_price=2000000',
      expected: 'Giá đang bán (giá KM nếu có) của mọi sản phẩm nằm trong [1tr; 2tr]',
      async run() {
        const r = (await list('min_price=1000000&max_price=2000000&per_page=48')).json
        const ok = r.data.length > 0 && r.data.every((p) => price(p) >= 1e6 && price(p) <= 2e6)
        return [ok, `${r.meta.total} sản phẩm, giá từ ${Math.min(...r.data.map(price))} đến ${Math.max(...r.data.map(price))}`]
      },
    },
    {
      sec: '1.1', title: 'Sắp xếp theo giá tăng dần / giảm dần',
      input: 'sort = price_asc, price_desc',
      steps: '1. GET /products?sort=price_asc\n2. GET /products?sort=price_desc',
      expected: 'Danh sách đúng thứ tự giá đang bán',
      async run() {
        const a = (await list('sort=price_asc&per_page=48')).json.data.map(price)
        const d = (await list('sort=price_desc&per_page=48')).json.data.map(price)
        const asc = a.every((v, i) => i === 0 || a[i - 1] <= v)
        const desc = d.every((v, i) => i === 0 || d[i - 1] >= v)
        return [asc && desc, `tăng dần đúng=${asc} (${a[0]}→${a.at(-1)}), giảm dần đúng=${desc}`]
      },
    },
    {
      sec: '1.1', title: 'Phân trang danh sách sản phẩm',
      input: 'per_page = 5, page = 1 và 2',
      steps: '1. Lấy trang 1 và trang 2',
      expected: 'Mỗi trang 5 sản phẩm, không trùng nhau; meta.last_page = ceil(total/5)',
      async run() {
        const p1 = (await list('per_page=5&page=1')).json; const p2 = (await list('per_page=5&page=2')).json
        const dup = p1.data.filter((x) => p2.data.some((y) => y.id === x.id)).length
        const ok = p1.data.length === 5 && p2.data.length === 5 && dup === 0 && p1.meta.last_page === Math.ceil(p1.meta.total / 5)
        return [ok, `trang1=${p1.data.length}, trang2=${p2.data.length}, trùng=${dup}, total=${p1.meta.total}, last_page=${p1.meta.last_page}`]
      },
    },
    {
      sec: '1.1', title: 'Xem chi tiết sản phẩm',
      input: 'slug = nike-air-force-1-07',
      steps: '1. GET /products/nike-air-force-1-07',
      expected: 'Có tên, giá, mô tả, chất liệu, hướng dẫn size, ảnh, danh sách biến thể (size, màu, tồn kho) và sản phẩm tương tự',
      async run() {
        const p = (await L.get('/products/nike-air-force-1-07')).json.data
        const v = p.variants[0]
        const ok = p.name && p.description && p.material && p.size_guide && p.images.length > 0 && p.variants.length > 0 && v.size && v.color_name && typeof v.stock === 'number' && p.related.length > 0
        return [ok, `${p.name}: ${p.images.length} ảnh, ${p.variants.length} biến thể, ${p.related.length} sp tương tự, chất liệu="${p.material}"`]
      },
    },
    {
      sec: '1.1', title: 'Sản phẩm bị ẩn không hiển thị với khách',
      input: 'Sản phẩm id=5 chuyển status=hidden',
      steps: '1. Ẩn sản phẩm\n2. Xem chi tiết và tìm kiếm sản phẩm đó',
      expected: 'Chi tiết trả 404; sản phẩm không xuất hiện trong danh sách',
      async run() {
        const slug = L.sql('SELECT slug FROM products WHERE id=5')
        L.sql("UPDATE products SET status='hidden' WHERE id=5")
        const d = await L.get('/products/' + slug)
        const all = (await list('per_page=48')).json.data
        L.sql("UPDATE products SET status='active' WHERE id=5")
        return [d.status === 404 && !all.some((p) => p.id === 5), `chi tiết ${d.status}; có trong danh sách=${all.some((p) => p.id === 5)}`]
      },
    },

    // ---------------- 1.2 Validation ----------------
    {
      sec: '1.2', title: 'Tham số phân trang không hợp lệ',
      input: 'page = -3, per_page = 1000',
      steps: '1. GET /products?page=-3&per_page=1000',
      expected: 'Không lỗi; tự đưa về page = 1 và per_page tối đa 48',
      async run() {
        const r = await list('page=-3&per_page=1000')
        return [r.status === 200 && r.json.meta.page === 1 && r.json.meta.per_page === 48, `HTTP ${r.status}, page=${r.json?.meta?.page}, per_page=${r.json?.meta?.per_page}`]
      },
    },
    {
      sec: '1.2', title: 'Kiểu sắp xếp không hợp lệ',
      input: 'sort = abc',
      steps: '1. GET /products?sort=abc',
      expected: 'Không lỗi, dùng mặc định (mới nhất)',
      async run() {
        const r = await list('sort=abc&per_page=48')
        const d = r.json.data
        const ok = r.status === 200 && d.every((p, i) => i === 0 || d[i - 1].created_at >= p.created_at)
        return [ok, `HTTP ${r.status}, sắp xếp theo ngày tạo giảm dần=${ok}`]
      },
    },
    {
      sec: '1.2', title: 'Xem sản phẩm không tồn tại',
      input: 'slug = khong-ton-tai-xyz',
      steps: '1. GET /products/khong-ton-tai-xyz',
      expected: 'HTTP 404 với thông báo tiếng Việt',
      async run() {
        const r = await L.get('/products/khong-ton-tai-xyz')
        return [r.status === 404 && r.json?.success === false, `HTTP ${r.status} "${r.json?.message}"`]
      },
    },
    {
      sec: '1.2', title: 'Từ khóa chứa ký tự đặc biệt % _',
      input: 'q = "%" và q = "_"',
      steps: '1. GET /products?q=%25\n2. GET /products?q=_',
      expected: 'Không lỗi; ký tự được hiểu theo nghĩa đen (không khớp tất cả sản phẩm)',
      async run() {
        const a = await list('q=%25'); const b = await list('q=_')
        return [a.status === 200 && b.status === 200 && a.json.meta.total === 0 && b.json.meta.total === 0, `"%": ${a.status} / ${a.json?.meta?.total} kq; "_": ${b.status} / ${b.json?.meta?.total} kq`]
      },
    },
    {
      sec: '1.2', title: 'Gợi ý tìm kiếm với từ khóa quá ngắn',
      input: 'q = "a" (1 ký tự)',
      steps: '1. GET /products/suggest?q=a',
      expected: 'Trả danh sách rỗng (chỉ gợi ý từ 2 ký tự)',
      async run() {
        const r = await L.get('/products/suggest?q=a')
        return [r.status === 200 && r.json.data.length === 0, `HTTP ${r.status}, ${r.json?.data?.length} gợi ý`]
      },
    },

    // ---------------- 1.3 GUI ----------------
    {
      sec: '1.3', gui: true, title: 'Giao diện trang chủ',
      input: 'Mở http://localhost:5173/',
      steps: '1. Mở trang chủ trên Chrome 1366×800',
      expected: 'Hiển thị banner, “Danh mục nổi bật”, “Sản phẩm mới”, “Bán chạy nhất”, ≥ 8 thẻ sản phẩm; không có lỗi JavaScript',
      async run() {
        const p = await L.openPage('/')
        const sec = []
        for (const t of ['Danh mục nổi bật', 'Sản phẩm mới', 'Bán chạy nhất']) sec.push(await p.getByRole('heading', { name: t }).isVisible())
        const banner = await p.getByRole('link', { name: 'Mua ngay' }).isVisible()
        const cards = await p.locator('a[href^="/products/"]').count()
        const errs = p.jsErrors.length; await p.closeAll()
        return [sec.every(Boolean) && banner && cards >= 8 && errs === 0, `banner=${banner}, mục=${sec.join('/')}, ${cards} thẻ sản phẩm, lỗi JS=${errs}`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Bộ lọc trên giao diện cập nhật URL và kết quả',
      input: 'Chọn size 42 trong bộ lọc',
      steps: '1. Mở /products\n2. Bấm nút size “42”',
      expected: 'URL có ?sizes=42, danh sách và số lượng sản phẩm cập nhật',
      async run() {
        const p = await L.openPage('/products')
        const before = await p.getByText(/\d+ sản phẩm$/).first().textContent()
        await p.locator('aside').getByRole('button', { name: '42', exact: true }).click()
        await p.waitForURL(/sizes=42/, { timeout: 5000 })
        await p.waitForTimeout(800)
        const after = await p.getByText(/\d+ sản phẩm$/).first().textContent()
        const url = p.url(); await p.closeAll()
        return [url.includes('sizes=42') && before !== after, `URL=${url.replace(L.WEB, '')}; trước: "${before}", sau: "${after}"`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Chi tiết sản phẩm: size hết hàng bị vô hiệu hóa',
      input: 'Nike Air Force 1 – màu Đen – size 40 có tồn kho = 0',
      steps: '1. Đặt tồn size 40 màu Đen = 0\n2. Mở trang chi tiết\n3. Kiểm tra nút size 40, chọn size 41',
      expected: 'Nút size 40 bị disable (gạch ngang); chọn size còn hàng hiển thị trạng thái tồn kho ngay',
      async run() {
        const old = L.sql("SELECT stock FROM product_variants WHERE product_id=1 AND size_id=5 AND color_id=1")
        L.sql('UPDATE product_variants SET stock=0 WHERE product_id=1 AND size_id=5 AND color_id=1')
        L.sql('UPDATE product_variants SET stock=20 WHERE product_id=1 AND size_id=6 AND color_id=1')
        const p = await L.openPage('/products/nike-air-force-1-07')
        const dis = await p.getByRole('button', { name: '40', exact: true }).isDisabled()
        await p.getByRole('button', { name: '41', exact: true }).click()
        const stockMsg = await L.visible(p.getByText('✔ Còn hàng'), 3000)
        await p.closeAll()
        L.sql(`UPDATE product_variants SET stock=${old} WHERE product_id=1 AND size_id=5 AND color_id=1`)
        return [dis && stockMsg, `size 40 disabled=${dis}; chọn 41 hiện "Còn hàng"=${stockMsg}`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Ô tìm kiếm hiển thị gợi ý',
      input: 'Gõ “conv” vào ô tìm kiếm trên header',
      steps: '1. Mở trang chủ\n2. Gõ “conv” và chờ 0,5 giây',
      expected: 'Hiện danh sách gợi ý có sản phẩm Converse và dòng “Xem tất cả kết quả”',
      async run() {
        const p = await L.openPage('/')
        await p.locator('header input[type=search]').first().fill('conv')
        const ok = await L.visible(p.getByText('Converse Chuck Taylor All Star Classic').first(), 5000)
        const all = await p.getByText(/Xem tất cả kết quả/).isVisible().catch(() => false)
        await p.closeAll()
        return [ok && all, `gợi ý Converse=${ok}, "Xem tất cả kết quả"=${all}`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Giao diện responsive trên điện thoại (375px)',
      input: 'Viewport 375×812 (iPhone)',
      steps: '1. Mở /products ở kích thước điện thoại\n2. Bấm “Bộ lọc”',
      expected: 'Sidebar lọc ẩn, có nút “Bộ lọc” mở ngăn kéo; lưới 2 cột; không cuộn ngang',
      async run() {
        const p = await L.openPage('/products', { viewport: { width: 375, height: 812 } })
        const asideHidden = !(await p.locator('aside').isVisible())
        await p.getByRole('button', { name: /^Bộ lọc/ }).click()
        const drawer = await p.getByRole('heading', { name: 'Bộ lọc' }).isVisible()
        const noHScroll = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
        await p.closeAll()
        return [asideHidden && drawer && noHScroll, `sidebar ẩn=${asideHidden}, ngăn kéo mở=${drawer}, không cuộn ngang=${noHScroll}`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Trang không tồn tại (404)',
      input: 'URL /trang-khong-co',
      steps: '1. Mở /trang-khong-co',
      expected: 'Hiển thị “404”, thông báo không tìm thấy và nút “Về trang chủ”',
      async run() {
        const p = await L.openPage('/trang-khong-co')
        const ok = (await p.getByText('404').isVisible()) && (await p.getByRole('link', { name: 'Về trang chủ' }).isVisible())
        await p.closeAll()
        return [ok, `hiển thị trang 404=${ok}`]
      },
    },
    {
      sec: '1.3', gui: true, title: 'Trang Liên hệ có bản đồ Google Maps',
      input: 'Mở /contact',
      steps: '1. Mở trang Liên hệ',
      expected: 'Hiển thị địa chỉ, hotline, iframe Google Maps theo địa chỉ cửa hàng, nút “Chỉ đường”',
      async run() {
        const p = await L.openPage('/contact')
        const src = await p.locator('iframe[title="Bản đồ cửa hàng"]').getAttribute('src')
        const dir = await p.getByRole('link', { name: 'Chỉ đường tới cửa hàng' }).getAttribute('href')
        await p.closeAll()
        return [src?.startsWith('https://www.google.com/maps') && dir?.includes('google.com/maps/dir'), `iframe=${src?.slice(0, 60)}…; chỉ đường=${!!dir}`]
      },
    },

    // ---------------- 1.4 Security ----------------
    {
      sec: '1.4', title: 'Chống SQL injection ở từ khóa tìm kiếm',
      input: "q = ' OR 1=1 -- ",
      steps: "1. GET /products?q=' OR 1=1 -- ",
      expected: 'HTTP 200, 0 kết quả (chuỗi được xử lý như văn bản), không lỗi SQL',
      async run() {
        const r = await list("q=" + encodeURIComponent("' OR 1=1 -- ") + '&per_page=48')
        return [r.status === 200 && r.json.meta.total === 0, `HTTP ${r.status}, ${r.json?.meta?.total} kết quả`]
      },
    },
    {
      sec: '1.4', title: 'Chống SQL injection qua tham số sắp xếp và lọc',
      input: "sort = 'p.id; DROP TABLE users', colors = '1) OR (1=1'",
      steps: '1. Gọi /products với tham số độc hại\n2. Kiểm tra bảng users',
      expected: 'Không lỗi; tham số bị bỏ qua/ép kiểu; bảng users vẫn còn nguyên',
      async run() {
        const r = await list('sort=' + encodeURIComponent('p.id; DROP TABLE users') + '&colors=' + encodeURIComponent('1) OR (1=1'))
        const users = L.sqlNum('SELECT COUNT(*) FROM users')
        return [r.status === 200 && users > 0, `HTTP ${r.status}; bảng users còn ${users} dòng`]
      },
    },
    {
      sec: '1.4', title: 'Không truy cập được file cấu hình, CSDL, mã nguồn qua trình duyệt',
      input: '/backend/.env, /database/seed.sql, /backend/src/routes.php, /.git/config, /backups/',
      steps: '1. Gọi trực tiếp các đường dẫn qua Apache',
      expected: 'Tất cả trả HTTP 403; riêng API vẫn hoạt động (200)',
      async run() {
        const urls = ['backend/.env', 'database/seed.sql', 'backend/src/routes.php', '.git/config', 'backups/', 'frontend/.env']
        const codes = []
        for (const u of urls) codes.push((await fetch(`${L.SITE}/${u}`)).status)
        const apiOk = (await L.get('/health')).status
        return [codes.every((c) => c === 403) && apiOk === 200, urls.map((u, i) => `${u}=${codes[i]}`).join(', ') + `; API=${apiOk}`]
      },
    },

    // ---------------- 1.5 Performance ----------------
    {
      sec: '1.5', title: 'Thời gian tìm kiếm + lọc sản phẩm (NFR01)',
      input: '50 lượt GET /products với lọc size, màu, giá, sắp xếp',
      steps: '1. Gửi 50 request tuần tự\n2. Tính phân vị 95 (p95)',
      expected: '95% yêu cầu phản hồi ≤ 3 giây',
      async run() {
        const qs = ['q=nike', 'sizes=42&colors=1', 'min_price=500000&max_price=2000000&sort=price_asc', 'categories=sneaker&brands=vans', 'sort=best_selling&page=2']
        const ms = []
        for (let i = 0; i < 50; i++) ms.push((await list(qs[i % qs.length])).ms)
        const p95 = L.percentile(ms, 95)
        return [p95 <= 3000, `p95=${p95} ms, trung bình=${Math.round(ms.reduce((a, b) => a + b) / ms.length)} ms, lớn nhất=${Math.max(...ms)} ms`]
      },
    },
    {
      sec: '1.5', title: 'Chịu tải 20 người xem cùng lúc',
      input: '20 request đồng thời tới /products và /home',
      steps: '1. Gửi 20 request song song',
      expected: 'Tất cả HTTP 200, toàn bộ hoàn thành trong ≤ 5 giây',
      async run() {
        const t0 = performance.now()
        const rs = await Promise.all(Array.from({ length: 20 }, (_, i) => (i % 2 ? L.get('/home') : list('sizes=41&sort=price_desc'))))
        const total = Math.round(performance.now() - t0)
        const ok200 = rs.filter((r) => r.status === 200).length
        return [ok200 === 20 && total <= 5000, `${ok200}/20 thành công, tổng ${total} ms, chậm nhất ${Math.max(...rs.map((r) => r.ms))} ms`]
      },
    },
    {
      sec: '1.5', gui: true, title: 'Thời gian tải trang chủ trên trình duyệt',
      input: 'Chrome, cache trống',
      steps: '1. Mở trang chủ, đo đến khi hiển thị “Sản phẩm mới”',
      expected: 'Trang hiển thị đầy đủ trong ≤ 3 giây',
      async run() {
        const b = await L.getBrowser(); const ctx = await b.newContext(); const p = await ctx.newPage()
        const t0 = performance.now()
        await p.goto(L.WEB + '/')
        await p.getByRole('heading', { name: 'Sản phẩm mới' }).waitFor()
        const ms = Math.round(performance.now() - t0); await ctx.close()
        return [ms <= 3000, `${ms} ms`]
      },
    },

    // ---------------- 1.6 Data ----------------
    {
      sec: '1.6', title: 'Tổng tồn kho hiển thị khớp CSDL',
      input: 'Toàn bộ sản phẩm đang bán',
      steps: '1. Lấy danh sách sản phẩm\n2. So sánh total_stock với SUM(stock) các biến thể trong CSDL',
      expected: 'total_stock của mọi sản phẩm bằng tổng tồn kho các biến thể',
      async run() {
        const d = (await list('per_page=48')).json.data
        const db = Object.fromEntries(L.sql('SELECT product_id, SUM(stock) FROM product_variants GROUP BY product_id').split('\n').map((l) => l.split('\t').map(Number)))
        const wrong = d.filter((p) => p.total_stock !== (db[p.id] || 0))
        return [wrong.length === 0, `${d.length} sản phẩm kiểm tra, sai lệch ${wrong.length}`]
      },
    },
    {
      sec: '1.6', title: 'Giá biến thể dùng giá khuyến mãi khi có',
      input: 'Nike Air Max 90: giá gốc 3.519.000, giá KM 3.199.000',
      steps: '1. Xem chi tiết sản phẩm\n2. Kiểm tra giá của các biến thể',
      expected: 'Giá mỗi biến thể = 3.199.000 (giá KM)',
      async run() {
        const p = (await L.get('/products/nike-air-max-90')).json.data
        const prices = [...new Set(p.variants.map((v) => v.price))]
        return [prices.length === 1 && prices[0] === 3199000, `giá gốc=${p.base_price}, giá KM=${p.sale_price}, giá biến thể=${prices.join(',')}`]
      },
    },
  ],
}
