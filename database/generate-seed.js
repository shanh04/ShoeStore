// Sinh database/seed.sql – chạy: node database/generate-seed.js database/seed.sql
const fs = require('fs');
const out = [];
const q = s => s === null ? 'NULL' : "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "''") + "'";
// bcrypt của "password" (tương thích password_verify của PHP)
const HASH = '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi';
const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

out.push('-- Dữ liệu mẫu ShoeStore (sinh tự động). Mật khẩu mọi tài khoản mẫu: password');
out.push('USE shoestore;\nSET NAMES utf8mb4;\n');
out.push("INSERT INTO roles (id, code, name) VALUES (1,'admin','Quản trị viên'),(2,'staff','Nhân viên'),(3,'customer','Khách hàng');");

const users = [
  [1, 'NV001', 'Nguyễn Lại Nguyệt Linh', 'admin@shoestore.vn', '0901000001'],
  [2, 'NV002', 'Phạm Minh Tuấn Anh', 'staff@shoestore.vn', '0901000002'],
  [2, 'NV003', 'Vũ Như Quỳnh', 'staff2@shoestore.vn', '0901000003'],
  [3, null, 'Nguyễn Ngọc Ánh', 'customer@shoestore.vn', '0912000001'],
  [3, null, 'Trần Văn Bình', 'binh@example.com', '0912000002'],
  [3, null, 'Lê Thị Cúc', 'cuc@example.com', '0912000003'],
];
out.push('INSERT INTO users (role_id, employee_code, full_name, email, phone, password_hash, email_verified_at) VALUES\n' +
  users.map(u => `(${u[0]}, ${q(u[1])}, ${q(u[2])}, ${q(u[3])}, ${q(u[4])}, ${q(HASH)}, NOW())`).join(',\n') + ';');
out.push(`INSERT INTO addresses (user_id, recipient_name, phone, province, district, ward, street, is_default) VALUES
(4, 'Nguyễn Ngọc Ánh', '0912000001', 'Hà Nội', 'Cầu Giấy', 'Dịch Vọng Hậu', '136 Xuân Thủy', 1),
(5, 'Trần Văn Bình', '0912000002', 'TP. Hồ Chí Minh', 'Quận 1', 'Bến Nghé', '12 Lê Lợi', 1),
(6, 'Lê Thị Cúc', '0912000003', 'Đà Nẵng', 'Hải Châu', 'Thạch Thang', '45 Bạch Đằng', 1);`);

const cats = ['Sneaker', 'Sandal', 'Giày công sở', 'Giày chạy bộ', 'Dép', 'Boot'];
out.push('INSERT INTO categories (id, name, slug, is_featured, sort_order) VALUES\n' +
  cats.map((c, i) => `(${i + 1}, ${q(c)}, ${q(slug(c))}, ${i < 4 ? 1 : 0}, ${i})`).join(',\n') + ';');
const brands = ['Nike', 'Adidas', 'Converse', 'Vans', 'Biti\'s', 'Puma', 'Ananas'];
out.push('INSERT INTO brands (id, name, slug) VALUES\n' + brands.map((b, i) => `(${i + 1}, ${q(b)}, ${q(slug(b))})`).join(',\n') + ';');
const sizes = []; for (let s = 36; s <= 45; s++) sizes.push(s);
out.push('INSERT INTO sizes (id, value, sort_order) VALUES\n' + sizes.map((s, i) => `(${i + 1}, '${s}', ${i})`).join(',\n') + ';');
const colors = [['Đen', '#111111'], ['Trắng', '#FFFFFF'], ['Xám', '#9CA3AF'], ['Đỏ', '#DC2626'], ['Xanh dương', '#2563EB'], ['Xanh lá', '#16A34A'], ['Nâu', '#92400E'], ['Be', '#E7D8B8']];
out.push('INSERT INTO colors (id, name, hex_code) VALUES\n' + colors.map((c, i) => `(${i + 1}, ${q(c[0])}, ${q(c[1])})`).join(',\n') + ';');

// [tên, danh mục, thương hiệu, giá, giá KM, chất liệu, màu(id), size từ, size đến]
const P = [
  ['Nike Air Force 1 \'07', 1, 1, 2929000, null, 'Da thật, đế cao su', [1, 2], 36, 45],
  ['Nike Air Max 90', 1, 1, 3519000, 3199000, 'Da lộn, lưới, đệm Air', [2, 3, 4], 38, 45],
  ['Nike Pegasus 41', 4, 1, 3829000, null, 'Lưới Engineered, đệm ReactX', [1, 5], 38, 45],
  ['Nike Revolution 7', 4, 1, 1759000, 1499000, 'Lưới thoáng khí', [1, 2, 3], 36, 44],
  ['Nike Victori One Slide', 5, 1, 829000, null, 'Xốp tổng hợp', [1, 2], 36, 45],
  ['Adidas Stan Smith', 1, 2, 2600000, null, 'Da tổng hợp', [2, 6], 36, 45],
  ['Adidas Superstar', 1, 2, 2700000, 2290000, 'Da bò, mũi vỏ sò cao su', [2, 1], 36, 45],
  ['Adidas Ultraboost Light', 4, 2, 5000000, 4200000, 'Primeknit, đế Boost', [1, 2, 3], 38, 45],
  ['Adidas Adilette Comfort', 5, 2, 900000, null, 'EVA êm', [1, 5], 36, 45],
  ['Adidas Samba OG', 1, 2, 2800000, null, 'Da, đế gum', [1, 2], 36, 44],
  ['Converse Chuck Taylor All Star Classic', 1, 3, 1500000, null, 'Vải canvas', [1, 2, 4], 36, 45],
  ['Converse Chuck 70 High', 1, 3, 2100000, 1890000, 'Canvas dày, đế cao su', [1, 8], 36, 44],
  ['Converse Run Star Hike', 1, 3, 2600000, null, 'Canvas, đế răng cưa', [1, 2], 36, 41],
  ['Vans Old Skool', 1, 4, 1850000, null, 'Da lộn & canvas', [1, 2, 5], 36, 45],
  ['Vans Authentic', 1, 4, 1450000, 1290000, 'Canvas', [1, 4], 36, 44],
  ['Vans Slip-On Checkerboard', 1, 4, 1550000, null, 'Canvas caro', [1, 2], 36, 44],
  ['Biti\'s Hunter X Festive', 1, 5, 999000, 849000, 'Lưới Liteknit, đế Phylon', [1, 2, 4], 36, 45],
  ['Biti\'s Hunter Street', 1, 5, 899000, null, 'Vải dệt, đế cao su', [3, 7], 38, 44],
  ['Biti\'s Sandal Nam Quai Dù', 2, 5, 450000, null, 'Quai dù, đế EVA', [1, 7], 38, 44],
  ['Biti\'s Sandal Nữ Quai Mảnh', 2, 5, 390000, 329000, 'Quai PU, đế cao su', [2, 8], 36, 40],
  ['Biti\'s Giày Tây Nam Da Bò', 3, 5, 1290000, null, 'Da bò nguyên tấm', [1, 7], 38, 44],
  ['Biti\'s Giày Búp Bê Nữ', 3, 5, 520000, null, 'Da PU mềm', [1, 8, 4], 36, 40],
  ['Puma Suede Classic XXI', 1, 6, 2100000, 1690000, 'Da lộn', [1, 4, 5], 36, 45],
  ['Puma Velocity Nitro 3', 4, 6, 3500000, null, 'Lưới, đệm Nitro', [1, 5], 38, 45],
  ['Puma Leadcat 2.0 Slide', 5, 6, 750000, null, 'Xốp EVA', [1, 2], 36, 45],
  ['Ananas Track 6 Low Top', 1, 7, 990000, null, 'Canvas, đế cao su lưu hóa', [1, 2, 6], 36, 45],
  ['Ananas Urbas Retrospective', 1, 7, 650000, 520000, 'Canvas', [8, 7], 36, 44],
  ['Ananas Vintas Mule', 2, 7, 590000, null, 'Da lộn', [7, 1], 36, 43],
  ['Giày Chelsea Boot Da Lộn', 6, 5, 1590000, 1390000, 'Da lộn, chun co giãn', [7, 1], 38, 44],
  ['Dr. Style Combat Boot Nữ', 6, 6, 1890000, null, 'Da PU, đế răng cưa', [1], 36, 40],
  ['Giày Lười Công Sở Loafer', 3, 7, 1190000, null, 'Da bò, đế cao su', [1, 7], 38, 44],
  ['Sandal Thể Thao Unisex', 2, 2, 1100000, 950000, 'Quai dù, đế EVA', [1, 3], 36, 45],
];
const guide = 'Đo chiều dài bàn chân (cm) rồi đối chiếu: 36 ≈ 22.5cm, 37 ≈ 23.5cm, 38 ≈ 24cm, 39 ≈ 24.5cm, 40 ≈ 25cm, 41 ≈ 26cm, 42 ≈ 26.5cm, 43 ≈ 27.5cm, 44 ≈ 28cm, 45 ≈ 29cm. Bàn chân bè nên tăng 0.5–1 size.';
let rnd = 7; const r = n => (rnd = (rnd * 9301 + 49297) % 233280) % n;
const prodRows = [], imgRows = [], varRows = [];
P.forEach((p, i) => {
  const id = i + 1, sku = 'SP' + String(id).padStart(4, '0');
  const desc = `${p[0]} – mẫu giày ${cats[p[1] - 1].toLowerCase()} chính hãng ${brands[p[2] - 1]}, thiết kế thời trang, êm chân, phù hợp sử dụng hằng ngày.`;
  prodRows.push(`(${id}, ${p[1]}, ${p[2]}, ${q(p[0])}, ${q(slug(p[0]))}, ${q(sku)}, ${q(desc)}, ${q(p[5])}, ${q(guide)}, ${p[3]}, ${p[4] ?? 'NULL'}, ${id % 5 === 0 ? 1 : 0}, ${r(200)}, DATE_SUB(NOW(), INTERVAL ${r(90)} DAY))`);
  p[6].forEach((c, k) => {
    const text = encodeURIComponent(p[0].slice(0, 22));
    const bg = colors[c - 1][1].slice(1), fg = ['FFFFFF', 'E7D8B8'].includes(bg) ? '111111' : 'FFFFFF';
    imgRows.push(`(${id}, ${c}, ${q(`https://placehold.co/800x800/${bg}/${fg}/png?text=${text}`)}, ${k === 0 ? 1 : 0}, ${k})`);
    for (let s = p[7]; s <= p[8]; s++) {
      const stock = r(10) === 0 ? 0 : r(25); // một số biến thể hết hàng
      varRows.push(`(${id}, ${s - 35}, ${c}, ${q(`${sku}-${s}-${c}`)}, ${stock})`);
    }
  });
});
out.push('INSERT INTO products (id, category_id, brand_id, name, slug, sku, description, material, size_guide, base_price, sale_price, is_featured, sold_count, created_at) VALUES\n' + prodRows.join(',\n') + ';');
out.push('INSERT INTO product_images (product_id, color_id, path, is_primary, sort_order) VALUES\n' + imgRows.join(',\n') + ';');
out.push('INSERT INTO product_variants (product_id, size_id, color_id, sku, stock) VALUES\n' + varRows.join(',\n') + ';');
out.push(`INSERT INTO banners (title, subtitle, image, link, sort_order) VALUES
('Bộ sưu tập Sneaker 2026', 'Giảm đến 30% cho hàng mới về', 'https://placehold.co/1600x600/111111/FFFFFF/png?text=SNEAKER+2026', '/products?categories=sneaker', 0),
('Chạy bộ thật êm', 'Nike, Adidas, Puma – đủ size 36–45', 'https://placehold.co/1600x600/2563EB/FFFFFF/png?text=RUNNING', '/products?categories=giay-chay-bo', 1),
('Sandal mùa hè', 'Chỉ từ 329.000đ', 'https://placehold.co/1600x600/E7D8B8/111111/png?text=SANDAL', '/products?categories=sandal', 2);`);

// Một vài đơn hàng mẫu cho dashboard
const st = ['completed', 'completed', 'completed', 'shipping', 'pending', 'cancelled', 'completed', 'confirmed', 'completed', 'preparing'];
st.forEach((s, i) => {
  const oid = i + 1, uid = 4 + (i % 3), pid = (i * 3) % P.length + 1, p = P[pid - 1];
  const price = p[4] ?? p[3], qty = 1 + (i % 2), sub = price * qty, ship = sub >= 500000 ? 0 : 30000;
  const size = Math.min(p[8], Math.max(p[7], 40)), col = p[6][0], days = 2 + i * 3;
  const addr = ['136 Xuân Thủy, Dịch Vọng Hậu, Cầu Giấy, Hà Nội', '12 Lê Lợi, Bến Nghé, Quận 1, TP. Hồ Chí Minh', '45 Bạch Đằng, Thạch Thang, Hải Châu, Đà Nẵng'][i % 3];
  out.push(`INSERT INTO orders (id, code, user_id, recipient_name, phone, address_text, payment_method, payment_status, status, subtotal, shipping_fee, total, idempotency_key, created_at) VALUES
(${oid}, 'DH${String(260000 + oid)}', ${uid}, ${q(users[uid - 1][2])}, ${q(users[uid - 1][4])}, ${q(addr)}, '${i % 2 ? 'bank_transfer' : 'cod'}', '${s === 'completed' ? 'paid' : 'unpaid'}', '${s}', ${sub}, ${ship}, ${sub + ship}, 'seed-${oid}', DATE_SUB(NOW(), INTERVAL ${days} DAY));`);
  out.push(`INSERT INTO order_items (order_id, variant_id, product_id, product_name, sku, size_value, color_name, unit_price, quantity, line_total)
SELECT ${oid}, v.id, ${pid}, ${q(p[0])}, v.sku, '${size}', ${q(colors[col - 1][0])}, ${price}, ${qty}, ${sub} FROM product_variants v WHERE v.product_id=${pid} AND v.size_id=${size - 35} AND v.color_id=${col};`);
  out.push(`INSERT INTO order_status_histories (order_id, from_status, to_status, changed_by, created_at) VALUES (${oid}, NULL, 'pending', ${uid}, DATE_SUB(NOW(), INTERVAL ${days} DAY))${s !== 'pending' ? `, (${oid}, 'pending', '${s}', 2, DATE_SUB(NOW(), INTERVAL ${days - 1} DAY))` : ''};`);
});
fs.writeFileSync(process.argv[2], out.join('\n\n') + '\n', 'utf8');
console.log('products', P.length, 'variants', varRows.length);
