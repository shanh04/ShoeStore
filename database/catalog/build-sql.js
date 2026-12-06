// Sinh database/migrations/002_catalog_300.sql từ models.js + images.json
// Chạy: node database/catalog/build-sql.js  (chạy lại an toàn: dùng INSERT IGNORE theo slug/sku)
const fs = require('fs');
const path = require('path');
const models = require('./models');
const existing = new Set(require('child_process').execSync('C:/xampp/mysql/bin/mysql -uroot -N --default-character-set=utf8mb4 shoestore -e "SELECT slug FROM products"').toString().split(/\r?\n/).filter(Boolean));
const images = JSON.parse(fs.readFileSync(path.join(__dirname, 'images.json'), 'utf8'));

const q = s => s === null || s === undefined ? 'NULL' : "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "''") + "'";
const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
let seed = 20261207; const r = n => ((seed = (seed * 1103515245 + 12345) % 2147483648) % n);

const CAT = {
  S: ['Sneaker', 'sneaker'], SD: ['Sandal', 'sandal'], CS: ['Giày công sở', 'giay-cong-so'], RUN: ['Giày chạy bộ', 'giay-chay-bo'],
  D: ['Dép', 'dep'], B: ['Boot', 'boot'], FB: ['Giày bóng đá', 'giay-bong-da'], BB: ['Giày bóng rổ', 'giay-bong-ro'],
  HK: ['Giày leo núi', 'giay-leo-nui'],
};
const NEW_COLORS = [['Hồng', '#EC4899'], ['Vàng', '#EAB308'], ['Cam', '#F97316'], ['Tím', '#7C3AED'], ['Xanh navy', '#1E3A8A'], ['Bạc', '#C0C0C0']];
const COLORS = ['Đen', 'Trắng', 'Xám', 'Đỏ', 'Xanh dương', 'Xanh lá', 'Nâu', 'Be', ...NEW_COLORS.map(c => c[0])];
const PALETTE = { // màu hợp lý theo danh mục
  S: ['Trắng', 'Đen', 'Xám', 'Đỏ', 'Xanh dương', 'Be', 'Xanh navy', 'Hồng'], RUN: ['Đen', 'Trắng', 'Xanh dương', 'Cam', 'Xám', 'Vàng', 'Tím'],
  CS: ['Đen', 'Nâu', 'Be'], B: ['Đen', 'Nâu', 'Be', 'Xám'], SD: ['Đen', 'Nâu', 'Be', 'Xám', 'Xanh navy'], D: ['Đen', 'Trắng', 'Xám', 'Hồng', 'Xanh dương'],
  FB: ['Trắng', 'Đen', 'Đỏ', 'Cam', 'Xanh dương', 'Vàng'], BB: ['Trắng', 'Đen', 'Đỏ', 'Xanh dương', 'Tím'], HK: ['Nâu', 'Xám', 'Đen', 'Xanh lá', 'Cam'],
};
const GUIDE = 'Đo chiều dài bàn chân (cm) rồi đối chiếu: 35 ≈ 22cm, 36 ≈ 22.5cm, 37 ≈ 23.5cm, 38 ≈ 24cm, 39 ≈ 24.5cm, 40 ≈ 25cm, 41 ≈ 26cm, 42 ≈ 26.5cm, 43 ≈ 27.5cm, 44 ≈ 28cm, 45 ≈ 29cm, 46 ≈ 29.5cm. Bàn chân bè nên tăng 0.5–1 size.';
const USE = {
  S: 'phong cách đường phố, dễ phối đồ, phù hợp đi học, đi chơi hằng ngày', RUN: 'tối ưu cho chạy bộ, đệm êm, hoàn trả năng lượng tốt',
  CS: 'lịch sự, phù hợp môi trường công sở và sự kiện', B: 'cổ cao, bền bỉ, giữ ấm và bảo vệ cổ chân', SD: 'thoáng mát, quai chắc chắn, phù hợp đi chơi, du lịch',
  D: 'nhẹ, tiện lợi, mang ở nhà hoặc đi biển', FB: 'bám sân tốt, kiểm soát bóng chính xác', BB: 'ổn định cổ chân, bật nhảy và chuyển hướng tốt',
  HK: 'bám địa hình, chống trượt, phù hợp leo núi và trekking',
};

const out = ['-- Bổ sung ~300 mẫu giày thực tế, ảnh thật từ Wikimedia Commons (giấy phép CC/PD).',
  '-- Sinh bởi database/catalog/build-sql.js', 'SET NAMES utf8mb4;', ''];
out.push('INSERT IGNORE INTO categories (name, slug, sort_order) VALUES ' +
  Object.values(CAT).map(([n, s], i) => `(${q(n)}, ${q(s)}, ${i})`).join(', ') + ';');
out.push('INSERT IGNORE INTO colors (name, hex_code) VALUES ' + NEW_COLORS.map(c => `(${q(c[0])}, ${q(c[1])})`).join(', ') + ';');
out.push("INSERT IGNORE INTO sizes (value, sort_order) VALUES ('35', -1), ('46', 10);");
const brandName = b => b === 'Generic' ? 'Khác' : b;
out.push('INSERT IGNORE INTO brands (name, slug) VALUES ' + Object.keys(models).map(b => `(${q(brandName(b))}, ${q(slug(brandName(b)))})`).join(', ') + ';');
out.push('');

const sizeRange = c => c === 'CS' || c === 'D' || c === 'SD' ? [36, 44] : c === 'B' ? [36, 45] : [35, 46];
let n = 0, nImg = 0;
for (const [brand, list] of Object.entries(models)) {
  for (const line of list) {
    const [c, name, price, material] = line.split('|');
    const s = slug(name), sku = 'CT' + String(++n).padStart(4, '0');
    const imgs = images[name] || [];
    const sale = r(3) === 0 ? Math.round(+price * (0.75 + r(16) / 100) / 1000) * 1000 : null;
    const credits = imgs.length ? '\n\nẢnh: ' + [...new Set(imgs.map(i => `${i.author || 'Wikimedia Commons'} (${i.license})`))].join('; ') + ' – nguồn Wikimedia Commons.' : '';
    const desc = `${name} – mẫu ${CAT[c][0].toLowerCase()} ${brand === 'Generic' ? '' : 'chính hãng ' + brand + ', '}${USE[c]}. Chất liệu: ${material.toLowerCase()}.${credits}`;
    const pid = `(SELECT id FROM products WHERE slug=${q(s)})`;
    out.push(`INSERT IGNORE INTO products (category_id, brand_id, name, slug, sku, description, material, size_guide, base_price, sale_price, is_featured, sold_count, created_at) VALUES ((SELECT id FROM categories WHERE slug=${q(CAT[c][1])}), (SELECT id FROM brands WHERE slug=${q(slug(brandName(brand)))}), ${q(name)}, ${q(s)}, ${q(sku)}, ${q(desc)}, ${q(material)}, ${q(GUIDE)}, ${price}, ${sale ?? 'NULL'}, ${r(12) === 0 ? 1 : 0}, ${r(500)}, DATE_SUB(NOW(), INTERVAL ${r(180)} DAY));`);
    if (!existing.has(s)) {
    // Màu & biến thể
    const pal = PALETTE[c], k = 2 + r(2), cols = [];
    while (cols.length < Math.min(k, pal.length)) { const x = pal[r(pal.length)]; if (!cols.includes(x)) cols.push(x); }
    const [a, b] = sizeRange(c);
    const vals = [];
    cols.forEach((col, ci) => { for (let z = a; z <= b; z++) vals.push(`(${pid}, (SELECT id FROM sizes WHERE value='${z}'), (SELECT id FROM colors WHERE name=${q(col)}), ${q(`${sku}-${ci + 1}-${z}`)}, ${r(5) === 0 ? 0 : 3 + r(30)})`); });
    out.push(`INSERT IGNORE INTO product_variants (product_id, size_id, color_id, sku, stock) VALUES ${vals.join(', ')};`);
    }
    // Ảnh: chỉ thêm khi sản phẩm chưa có ảnh (tránh trùng khi chạy lại)
    if (imgs.length) {
      out.push(`INSERT INTO product_images (product_id, color_id, path, is_primary, sort_order) SELECT p.id, NULL, v.path, v.pr, v.so FROM products p JOIN (${imgs.map((im, i) => `SELECT ${q(im.url)} AS path, ${i === 0 ? 1 : 0} AS pr, ${i} AS so`).join(' UNION ALL ')}) v WHERE p.slug=${q(s)} AND NOT EXISTS (SELECT 1 FROM product_images x WHERE x.product_id=p.id AND x.path NOT LIKE 'https://placehold.co/%');`);
      // Thay ảnh placeholder cũ của sản phẩm trùng tên
      out.push(`DELETE x FROM product_images x JOIN products p ON p.id=x.product_id WHERE p.slug=${q(s)} AND x.path LIKE 'https://placehold.co/%';`);
      nImg += imgs.length;
    }
  }
}
fs.writeFileSync(path.join(__dirname, '..', 'migrations', '002_catalog_300.sql'), out.join('\n') + '\n');
console.log(`Đã sinh ${n} sản phẩm, ${nImg} ảnh.`);
