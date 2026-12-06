// Gán ảnh thực tế (Wikimedia Commons) cho danh mục. Chạy: node database/catalog/category-images.js
const { execSync } = require('child_process');
const Q = { sneaker: 'sneakers', sandal: 'sandals', 'giay-cong-so': 'oxford shoes', 'giay-chay-bo': 'running shoes', dep: 'slide sandals',
  boot: 'leather boots', 'giay-bong-da': 'football boots', 'giay-bong-ro': 'basketball shoes', 'giay-leo-nui': 'hiking boots' };
(async () => {
  const sql = [];
  for (const [slug, q] of Object.entries(Q)) {
    const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=10'
      + `&gsrsearch=${encodeURIComponent(q + ' filetype:bitmap')}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=800&iiextmetadatafilter=LicenseShortName`;
    const j = await (await fetch(u, { headers: { 'User-Agent': 'ShoeStoreSeed/1.0 (educational project)' } })).json();
    const p = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index)
      .find(p => /\.jpe?g$/i.test(p.title) && /^(CC|Public domain|PD)/i.test(p.imageinfo?.[0]?.extmetadata?.LicenseShortName?.value || ''));
    if (p) { sql.push(`UPDATE categories SET image='${p.imageinfo[0].thumburl.split('?')[0].replace(/'/g, "''")}' WHERE slug='${slug}';`); console.log(slug, p.title); }
  }
  execSync('C:/xampp/mysql/bin/mysql -uroot shoestore', { input: sql.join('\n') });
})();
