// Thư viện dùng chung cho các test case: gọi API, truy vấn CSDL, đọc mail.log, mở trình duyệt.
const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '..', '..')
const API = process.env.API_URL || 'http://localhost/shoestore/backend/public/api'
const WEB = process.env.WEB_URL || 'http://localhost:5173'
const SITE = 'http://localhost/shoestore'
const MYSQL = process.env.MYSQL_BIN || 'C:/xampp/mysql/bin/mysql.exe'
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const MAIL_LOG = path.join(ROOT, 'backend', 'storage', 'logs', 'mail.log')

/** Gọi API, trả {status, json, ms}. body: object -> JSON; form: FormData. */
async function api(method, url, { token, body, headers = {}, form } = {}) {
  const h = { ...headers }
  let payload
  if (form) payload = form
  else if (body !== undefined) {
    h['Content-Type'] = 'application/json'
    payload = typeof body === 'string' ? body : JSON.stringify(body)
  }
  if (token) h.Authorization = `Bearer ${token}`
  const t0 = performance.now()
  const res = await fetch(API + url, { method, headers: h, body: payload })
  const text = await res.text()
  const ms = Math.round(performance.now() - t0)
  let json = null
  try { json = JSON.parse(text) } catch { /* không phải JSON */ }
  return { status: res.status, json, text, ms, headers: res.headers }
}

const get = (u, o) => api('GET', u, o)
const post = (u, b, o = {}) => api('POST', u, { ...o, body: b })
const put = (u, b, o = {}) => api('PUT', u, { ...o, body: b })
const patch = (u, b, o = {}) => api('PATCH', u, { ...o, body: b })
const del = (u, o) => api('DELETE', u, o)

async function login(email, password = 'password', admin = false) {
  const r = await post(admin ? '/admin/auth/login' : '/auth/login', { email, password })
  if (!r.json?.data?.token) throw new Error(`Không đăng nhập được ${email}: ${r.status} ${r.json?.message}`)
  return r.json.data.token
}

/** Chạy SQL, trả chuỗi kết quả (tab-separated, không header). */
function sql(query) {
  return execFileSync(MYSQL, ['-u', 'root', '-N', '-B', '--default-character-set=utf8mb4', 'shoestore', '-e', query], { encoding: 'utf8' }).trim()
}
const sqlNum = (q) => Number(sql(q))

function resetDb() {
  for (const f of ['schema.sql', 'seed.sql']) {
    execFileSync(MYSQL, ['-u', 'root', '--default-character-set=utf8mb4'], { input: fs.readFileSync(path.join(ROOT, 'database', f)) })
  }
}

/** Lấy token mới nhất trong mail.log cho đường dẫn (verify-email | reset-password). */
function lastMailToken(kind) {
  const log = fs.existsSync(MAIL_LOG) ? fs.readFileSync(MAIL_LOG, 'utf8') : ''
  const m = [...log.matchAll(new RegExp(`${kind}\\?token=([a-f0-9]{64})`, 'g'))]
  return m.length ? m.at(-1)[1] : null
}
const mailCount = (text) => (fs.existsSync(MAIL_LOG) ? fs.readFileSync(MAIL_LOG, 'utf8').split(text).length - 1 : 0)

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
const idem = () => `tc-${uid()}-${uid()}`

const ORDER_INFO = {
  recipient_name: 'Nguyễn Ngọc Ánh', phone: '0912000001',
  address_text: '136 Xuân Thủy, Dịch Vọng Hậu, Cầu Giấy, Hà Nội', payment_method: 'cod',
}

/** Làm trống giỏ và đặt 1 đơn cho user, trả {order, variantId, qty}. */
async function placeOrder(token, { variantId, qty = 1, info = {}, key = idem() } = {}) {
  const userId = sqlNum(`SELECT u.id FROM api_tokens t JOIN users u ON u.id=t.user_id WHERE t.token_hash=SHA2('${token}',256)`)
  sql(`DELETE ci FROM cart_items ci JOIN carts c ON c.id=ci.cart_id WHERE c.user_id=${userId}`)
  const vid = variantId ?? sqlNum('SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.stock>=5 AND p.status=\'active\' AND p.deleted_at IS NULL ORDER BY v.id LIMIT 1')
  const add = await post('/cart/items', { variant_id: vid, quantity: qty }, { token })
  if (add.status !== 200) throw new Error('Thêm giỏ thất bại: ' + add.json?.message)
  const r = await post('/orders', { ...ORDER_INFO, ...info }, { token, headers: { 'Idempotency-Key': key } })
  if (r.status !== 201) throw new Error('Đặt hàng thất bại: ' + r.status + ' ' + r.json?.message)
  return { order: r.json.data, variantId: vid, qty }
}

/** Ảnh PNG 1x1 hợp lệ. */
const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
function fileForm(field, files) {
  const fd = new FormData()
  for (const [name, buf, type] of files) fd.append(field, new Blob([buf], { type }), name)
  return fd
}

let browser = null
async function getBrowser() {
  if (!browser) {
    const { chromium } = require('playwright-core')
    browser = await chromium.launch({ executablePath: CHROME, headless: true })
  }
  return browser
}
async function closeBrowser() { if (browser) await browser.close(); browser = null }

/** Mở trang mới; nếu có token thì đặt sẵn vào localStorage (đã đăng nhập). */
async function openPage(urlPath, { token, viewport = { width: 1366, height: 800 } } = {}) {
  const b = await getBrowser()
  const ctx = await b.newContext({ viewport, locale: 'vi-VN' })
  if (token) await ctx.addInitScript((t) => localStorage.setItem('shoestore_token', t), token)
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(WEB + urlPath, { waitUntil: 'networkidle' })
  page.jsErrors = errors
  page.closeAll = () => ctx.close()
  return page
}

/** Đăng nhập qua giao diện. */
async function uiLogin(page, email, password = 'password') {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
}

/** Chờ phần tử hiển thị (tối đa ms), trả true/false. */
const visible = (locator, ms = 5000) => locator.waitFor({ state: 'visible', timeout: ms }).then(() => true, () => false)

const percentile = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)] }

module.exports = {
  API, WEB, SITE, ROOT, MAIL_LOG, api, get, post, put, patch, del, login, sql, sqlNum, resetDb, lastMailToken, mailCount,
  uid, idem, ORDER_INFO, placeOrder, PNG_1PX, fileForm, getBrowser, closeBrowser, openPage, uiLogin, percentile, visible,
}
