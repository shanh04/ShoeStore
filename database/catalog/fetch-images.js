// Tìm ảnh thực tế (giấy phép tự do) trên Wikimedia Commons cho từng mẫu giày.
// Chạy: node database/catalog/fetch-images.js  -> ghi database/catalog/images.json (có cache, chạy lại được)
const fs = require('fs');
const path = require('path');
const models = require('./models');
const OUT = path.join(__dirname, 'images.json');
const cache = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};

// Truy vấn tiếng Anh cho các mẫu chung (không có thương hiệu)
const EN = {
  'Giày Oxford Nam Da Bò': 'oxford shoes', 'Giày Derby Nam Da Bò': 'derby shoes', 'Giày Brogue Nam': 'brogue shoes',
  'Giày Monk Strap Nam': 'monk strap shoes', 'Giày Lười Penny Loafer': 'penny loafer', 'Giày Lười Horsebit Loafer': 'horsebit loafer',
  'Giày Cao Gót Nữ Mũi Nhọn': 'pumps high heels', 'Giày Cao Gót Slingback': 'slingback shoes', 'Giày Búp Bê Ballet Flat': 'ballet flats',
  'Giày Mary Jane Nữ': 'mary jane shoes', 'Giày Espadrille': 'espadrilles', 'Giày Mule Nữ': 'mules shoes',
  'Giày Moccasin Lái Xe': 'moccasins', 'Giày Boat Shoe Nam': 'boat shoes', 'Giày Chelsea Boot Da Lộn': 'chelsea boots',
  'Combat Boot Nữ': 'combat boots', 'Boot Cao Cổ Nữ Over-the-Knee': 'thigh high boots', 'Boot Cowboy': 'cowboy boots',
  'Boot Bảo Hộ Mũi Thép': 'steel toe boots', 'Ủng Cao Su Đi Mưa': 'rubber boots wellington', 'Boot Đi Tuyết': 'snow boots',
  'Sandal Thể Thao Unisex': 'sport sandals', 'Sandal Gladiator Nữ': 'gladiator sandals', 'Sandal Đế Xuồng Nữ': 'wedge sandals',
  'Dép Tông Xỏ Ngón': 'flip-flops', 'Dép Đi Trong Nhà': 'slippers', 'Dép Sục Nữ': 'clogs',
  'Giày Trượt Patin Inline': 'inline skates', 'Giày Leo Núi Đá Climbing': 'climbing shoes', 'Giày Khiêu Vũ Latin': 'dance shoes',
  'Giày Múa Ballet': 'pointe shoes', 'Giày Golf Nam': 'golf shoes', 'Giày Cầu Lông': 'badminton shoes', 'Giày Tennis': 'tennis shoes',
  'Giày Đạp Xe Có Can': 'cycling shoes', 'Giày Bóng Chuyền': 'volleyball shoes', 'Giày Tập Gym Cross Training': 'training shoes',
  'Giày Lội Nước Aqua': 'water shoes', 'Giày Trẻ Em Phát Sáng': 'light-up sneakers', 'Giày Tập Đi Cho Bé': 'baby shoes',
  'Thượng Đình Giày Vải Trắng': 'canvas shoes white', 'Thượng Đình Giày Đá Bóng': 'football boots',
  'Biti\'s Sandal Nam Quai Dù': 'sandals', 'Biti\'s Sandal Nữ Quai Mảnh': 'women sandals', 'Biti\'s Giày Tây Nam Da Bò': 'leather dress shoes',
  'Biti\'s Giày Búp Bê Nữ': 'ballet flats', 'Biti\'s Dép Lê Nam': 'slide sandals', 'Biti\'s Dép Kẹp Nữ': 'flip-flops',
};
const FREE = /^(CC0|CC BY|CC BY-SA|Public domain|PD)/i;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function search(q, n = 4) {
  const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6'
    + `&gsrlimit=12&gsrsearch=${encodeURIComponent(q + ' filetype:bitmap')}`
    + '&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=800&iiextmetadatafilter=LicenseShortName|Artist';
  for (let t = 0; t < 3; t++) {
    try {
      const res = await fetch(u, { headers: { 'User-Agent': 'ShoeStoreSeed/1.0 (educational project)' } });
      if (!res.ok) throw new Error(res.status);
      const j = await res.json();
      return Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index)
        .map(p => ({ p, ii: p.imageinfo?.[0] }))
        .filter(({ p, ii }) => ii?.thumburl && /\.(jpe?g|png|webp)$/i.test(p.title)
          && FREE.test(ii.extmetadata?.LicenseShortName?.value || ''))
        .slice(0, n)
        .map(({ p, ii }) => ({
          url: ii.thumburl.split('?')[0], title: p.title,
          license: ii.extmetadata.LicenseShortName.value,
          author: (ii.extmetadata.Artist?.value || '').replace(/<[^>]+>/g, '').trim().slice(0, 120),
          source: ii.descriptionurl,
        }));
    } catch (e) { await sleep(2000 * (t + 1)); }
  }
  return [];
}

(async () => {
  let all = Object.entries(models).flatMap(([b, list]) => list.map(s => [b, s.split('|')[1], s.split('|')[0]]));
  const only = process.argv.slice(2); // ưu tiên: chỉ tìm các tên được truyền vào
  if (only.length) all = all.filter(([, n]) => only.includes(n));
  let i = 0;
  const GEN = { S: 'sneakers', SD: 'sandals', CS: 'leather shoes', RUN: 'running shoes', D: 'slide sandals', B: 'leather boots', FB: 'football boots', BB: 'basketball shoes', HK: 'hiking shoes' };
  for (const [brand, name, cat] of all) {
    i++;
    if (cache[name]?.length) continue;
    const tries = EN[name] ? [EN[name]]
      : [name, name.replace(/\b(Retro|OG|Classic|Low|High|Mid|Pro|GTX)\b/g, '').trim(), name.split(' ').slice(0, 3).join(' '), brand + ' ' + GEN[cat], GEN[cat]];
    let imgs = [];
    for (const q of tries) { imgs = await search(q); if (imgs.length) break; await sleep(1500); }
    cache[name] = imgs;
    console.log(`${i}/${all.length} ${name}: ${imgs.length}`);
    fs.writeFileSync(OUT, JSON.stringify(cache, null, 1));
    await sleep(1500);
  }
  const miss = all.filter(([, n]) => !cache[n]?.length).map(([, n]) => n);
  console.log('Tổng:', all.length, 'Không có ảnh:', miss.length, miss.join('; '));
})();
