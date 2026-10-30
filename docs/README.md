# ShoeStore – Hướng dẫn cài đặt & vận hành (XAMPP)

Website cửa hàng giày dép – Nhóm 8, môn Công nghệ phần mềm.
ReactJS (Vite + Tailwind CSS) · PHP 8 thuần (REST API, PDO) · MySQL/MariaDB (XAMPP).

---

## 1. Yêu cầu
| Thành phần | Phiên bản |
|---|---|
| XAMPP | có PHP ≥ 8.1 (khuyến nghị 8.2), MySQL/MariaDB ≥ 10.4, `mod_rewrite` bật (mặc định) |
| Node.js | ≥ 18 (để chạy frontend) |
| Trình duyệt | Chrome, Edge, Firefox, Safari bản mới |

PHP cần các extension: `pdo_mysql`, `mbstring`, `fileinfo`, `openssl` (XAMPP đã bật sẵn; nếu thiếu `fileinfo` thì bỏ dấu `;` trước `extension=fileinfo` trong `C:\xampp\php\php.ini` rồi restart Apache).

## 2. Cài đặt nhanh

### 2.1 Đặt mã nguồn vào htdocs
Mở **cmd quyền Administrator** và tạo liên kết (giữ code ở thư mục hiện tại):
```cmd
mklink /J C:\xampp\htdocs\shoestore C:\Users\ADMIN\Desktop\SportSell
```
(Hoặc copy cả thư mục dự án thành `C:\xampp\htdocs\shoestore`.)

### 2.2 Tạo cơ sở dữ liệu
Start **Apache** và **MySQL** trong XAMPP Control Panel, sau đó **một trong hai cách**:
- Chạy `scripts\reset-db.bat` (gõ `YES` để xác nhận), hoặc
- phpMyAdmin (http://localhost/phpmyadmin) → Import `database/schema.sql` → Import `database/seed.sql`.

> `schema.sql` **xóa database `shoestore` cũ nếu có**. Nếu đã import schema trước giai đoạn 6 và muốn giữ dữ liệu, chỉ cần chạy `database/migrations/001_rate_limits.sql`.

### 2.3 Cấu hình backend
```cmd
copy backend\.env.example backend\.env
```
Sửa `DB_USER`, `DB_PASS` nếu MySQL có mật khẩu. Kiểm tra: http://localhost/shoestore/backend/public/api/health → `"success": true`.

### 2.4 Chạy frontend
```cmd
cd frontend
copy .env.example .env
npm install
npm run dev
```
Mở http://localhost:5173

### 2.5 Build bản triển khai (tùy chọn)
```cmd
cd frontend && npm run build
```
Thư mục `frontend/dist` là web tĩnh. Khi đặt lên Apache cần rewrite mọi đường dẫn về `index.html` (SPA) và thêm domain vào `CORS_ALLOWED_ORIGINS`.

## 3. Địa chỉ & tài khoản mẫu
| Thành phần | URL |
|---|---|
| Website khách hàng | http://localhost:5173 |
| Trang quản trị | http://localhost:5173/admin |
| API | http://localhost/shoestore/backend/public/api |
| phpMyAdmin | http://localhost/phpmyadmin |

Mật khẩu mọi tài khoản mẫu: **`password`**
| Vai trò | Email | Mã NV |
|---|---|---|
| Quản trị viên | admin@shoestore.vn | NV001 |
| Nhân viên | staff@shoestore.vn, staff2@shoestore.vn | NV002, NV003 |
| Khách hàng | customer@shoestore.vn, binh@example.com, cuc@example.com | – |

Dữ liệu mẫu: 32 sản phẩm, 615 biến thể (size 36–45 × màu), 7 thương hiệu, 6 loại giày, 3 banner, 10 đơn hàng. Sinh lại: `node database/generate-seed.js database/seed.sql`.

## 4. Cấu hình (`.env`)

### backend/.env
| Biến | Ý nghĩa |
|---|---|
| `APP_DEBUG` | `true` khi dev (trả chi tiết lỗi). **Đặt `false` khi triển khai thật.** |
| `FRONTEND_URL` | Dùng tạo link trong email (đặt lại mật khẩu, xác thực, đơn hàng) |
| `CORS_ALLOWED_ORIGINS` | Các origin được gọi API, phân tách bằng dấu phẩy |
| `DB_*` | Kết nối MySQL |
| `TOKEN_TTL_HOURS` | Thời hạn token đăng nhập (mặc định 72 giờ) |
| `PASSWORD_RESET_TTL_MINUTES` | Hạn link đặt lại mật khẩu (mặc định 60 phút) |
| `SHIPPING_FEE`, `FREE_SHIPPING_THRESHOLD` | Phí ship và ngưỡng miễn phí |
| `BANK_INFO` | Thông tin chuyển khoản hiển thị cho khách |
| `UPLOAD_MAX_MB` | Dung lượng tối đa mỗi ảnh |
| `SMTP_*`, `MAIL_FROM*` | Gửi email (xem mục 6) |

### frontend/.env
| Biến | Ý nghĩa |
|---|---|
| `VITE_API_URL` | URL API |
| `VITE_GA_ID` | Google Analytics 4 Measurement ID (`G-XXXXXXX`), để trống = tắt |
| `VITE_STORE_*` | Tên, địa chỉ (dùng cho Google Maps), SĐT, email, giờ mở cửa |

Sau khi sửa `frontend/.env` cần tắt và chạy lại `npm run dev`.

## 5. Chức năng

### Phân hệ khách hàng
- Đăng ký, đăng nhập/đăng xuất, quên mật khẩu (link có hạn, dùng 1 lần), xác thực email
- Tài khoản: sửa thông tin, đổi mật khẩu (nhập mật khẩu cũ), sổ địa chỉ (tối đa 10, có mặc định)
- Trang chủ: banner, danh mục nổi bật, sản phẩm mới, bán chạy, gợi ý
- Tìm kiếm có gợi ý; lọc kết hợp loại giày / size / màu / khoảng giá / thương hiệu; sắp xếp; phân trang
- Chi tiết sản phẩm: album ảnh (phóng to, ảnh theo màu), chất liệu, hướng dẫn chọn size, chọn màu/size thấy tồn kho ngay
- Giỏ hàng (cả khi chưa đăng nhập), đổi size/màu trong giỏ, không vượt tồn kho
- Đặt hàng: người nhận, SĐT, địa chỉ, ghi chú, COD hoặc chuyển khoản; theo dõi trạng thái, lịch sử, hủy đơn khi còn chờ xác nhận
- Trang Liên hệ với Google Maps

### Phân hệ quản trị
| Chức năng | Nhân viên | Quản trị viên |
|---|:-:|:-:|
| Đăng nhập nội bộ, tài khoản của tôi, đổi mật khẩu | ✔ | ✔ |
| Sản phẩm, ảnh, biến thể, tồn kho, nhật ký kho | ✔ | ✔ |
| Danh mục, thương hiệu, size, màu, banner | ✔ | ✔ |
| Đơn hàng: lọc, chi tiết, đổi trạng thái, xác nhận chuyển khoản | ✔ | ✔ |
| Khách hàng & lịch sử mua | ✔ | ✔ |
| Khóa/mở khóa tài khoản | – | ✔ |
| Nhân viên & phân quyền | – | ✔ |
| Dashboard doanh thu, top bán chạy, sắp hết hàng | – | ✔ |

Luồng trạng thái đơn: `Chờ xác nhận → Đã xác nhận → Đang chuẩn bị → Đang giao → Hoàn thành`; hủy được từ 3 trạng thái đầu. Mọi lần đổi đều lưu lịch sử (ai đổi, lúc nào, ghi chú).

## 6. Email
- **Chưa cấu hình** (`SMTP_HOST` trống): toàn bộ email được ghi vào `backend/storage/logs/mail.log` – mở file này để lấy link xác thực/đặt lại mật khẩu khi dev.
- **Gửi thật** – ví dụ Gmail (cần bật xác minh 2 bước và tạo *App Password*):
  ```
  SMTP_HOST=smtp.gmail.com
  SMTP_PORT=587
  SMTP_SECURE=tls
  SMTP_USER=tenban@gmail.com
  SMTP_PASS=<app password 16 ký tự>
  MAIL_FROM=tenban@gmail.com
  ```
  Cổng 465 dùng `SMTP_SECURE=ssl`. Gửi lỗi sẽ ghi `FAILED` vào `mail.log`, không làm hỏng đơn hàng/đăng ký.
- Các email: xác thực tài khoản, đặt lại mật khẩu, đặt hàng thành công, mỗi lần đổi trạng thái đơn.

## 7. Google Maps & Google Analytics
- **Maps**: trang `/contact` nhúng bản đồ theo `VITE_STORE_ADDRESS` (dạng embed, không cần API key) + nút “Chỉ đường”.
- **Analytics (GA4)**: tạo property tại analytics.google.com → lấy Measurement ID → đặt `VITE_GA_ID`. Website gửi `page_view` mỗi lần chuyển trang (không theo dõi khu `/admin`), cùng sự kiện `add_to_cart` và `purchase`.

## 8. Sao lưu & phục hồi
| Lệnh | Tác dụng |
|---|---|
| `scripts\backup-db.bat` | Xuất `backups\shoestore_YYYYMMDD_HHMMSS.sql`, giữ 14 bản mới nhất |
| `scripts\restore-db.bat` | Phục hồi từ bản mới nhất (hoặc `restore-db.bat duong\dan\file.sql`), yêu cầu gõ `YES` |
| `scripts\reset-db.bat` | Xóa và nạp lại dữ liệu mẫu |

Nếu XAMPP không ở `C:\xampp` hoặc MySQL có mật khẩu: sửa `MYSQL_BIN`, `DB_PASS` ở đầu các file `.bat`.

**Sao lưu tự động hằng ngày (NFR09)** – mở cmd quyền Administrator:
```cmd
schtasks /create /tn "ShoeStore Backup" /tr "C:\xampp\htdocs\shoestore\scripts\backup-db.bat" /sc daily /st 23:00
```
Khi vận hành thật nên copy thêm thư mục `backups` sang ổ/máy khác hoặc cloud. Ảnh sản phẩm upload nằm ở `backend/public/uploads/` – sao lưu kèm.

## 9. Bảo mật đã áp dụng
| Hạng mục | Cách làm |
|---|---|
| Mật khẩu | `password_hash()` (bcrypt), tối thiểu 8 ký tự gồm chữ và số; tự rehash khi thuật toán đổi |
| Token đăng nhập | Chuỗi ngẫu nhiên 256 bit, DB chỉ lưu SHA-256, có hạn; thu hồi khi đăng xuất, đổi/đặt lại mật khẩu, đổi quyền, khóa tài khoản |
| Phân quyền | Middleware `auth` + `role:` kiểm tra ở server cho mọi API; dữ liệu cá nhân (địa chỉ, đơn) luôn lọc theo `user_id` |
| SQL injection | PDO prepared statements (tắt emulate); tên bảng/cột/sắp xếp chỉ lấy từ whitelist |
| XSS | React tự escape; server `strip_tags` dữ liệu văn bản; email escape bằng `htmlspecialchars`; API trả JSON + CSP `default-src 'none'`, `nosniff` |
| Validate input | `Validator` phía server cho mọi form (kiểu, độ dài, email, SĐT, enum), chặn mảng ở field đơn |
| Upload | Kiểm tra MIME thật (`finfo` + `getimagesize`), chỉ JPG/PNG/WEBP/GIF, giới hạn dung lượng & số ảnh, tên file ngẫu nhiên, thư mục upload cấm thực thi script |
| Chống dò mật khẩu/spam | Giới hạn: đăng nhập sai 5 lần/15 phút, quên mật khẩu 3 lần/15 phút, đăng ký 5 lần/giờ/IP, gửi lại xác thực 3 lần/15 phút (HTTP 429) |
| Không lộ thông tin | Quên mật khẩu trả cùng thông báo dù email có tồn tại hay không; đăng nhập có thời gian xử lý tương đương |
| CORS | Chỉ cho phép origin trong `CORS_ALLOWED_ORIGINS` |
| Toàn vẹn đơn hàng | Transaction; khóa giỏ + `SELECT … FOR UPDATE` tồn kho; trừ tồn có điều kiện `stock >= qty`; giá tính lại ở server; `Idempotency-Key` + `UNIQUE(user_id, key)` chống đơn trùng; hủy đơn hoàn kho trong transaction |
| Bí mật | `.env` không commit (`.gitignore`); `.htaccess` ở thư mục gốc chặn toàn bộ truy cập web, chỉ mở `backend/public` (đã kiểm tra: `.env`, `database/`, `backups/`, `.git/` đều trả 403) |

Lưu ý khi triển khai thật: bật HTTPS, `APP_DEBUG=false`, đổi mật khẩu các tài khoản mẫu, đặt mật khẩu MySQL, chỉ public thư mục `backend/public`.

## 10. Cấu trúc mã nguồn
```
backend/
  public/index.php          entry point duy nhất (+ .htaccess rewrite)
  public/uploads/           ảnh upload
  src/Core/                 Router, Request, Response (JSON chuẩn), Database (PDO), HttpException
  src/Middleware/           Cors, AuthMiddleware, OptionalAuthMiddleware, RoleMiddleware
  src/Controllers/          API khách hàng; Controllers/Admin/ cho quản trị
  src/Models/               truy vấn & nghiệp vụ (Product, Cart, Order, User, Token…)
  src/Helpers/              Env, Validator, Upload, Mailer, SmtpClient, RateLimiter, Str, Logger
  src/routes.php            khai báo toàn bộ endpoint
  storage/logs/             error.log, mail.log
frontend/src/
  api/client.js             axios + token + chuẩn hóa lỗi
  context/                  AuthContext, CartContext
  layouts/                  ShopLayout, AdminLayout
  pages/ pages/account/ pages/admin/ pages/auth/
  components/               ui, ProductCard, Pagination, SearchBox, order/…
database/                   schema.sql, seed.sql, generate-seed.js, migrations/
scripts/                    backup-db.bat, restore-db.bat, reset-db.bat
```

Chuẩn response API:
```json
{ "success": true, "data": {...}, "message": "...", "meta": { "page": 1, "per_page": 12, "total": 32, "last_page": 3 } }
{ "success": false, "message": "Dữ liệu không hợp lệ", "errors": { "email": ["Email không hợp lệ"] } }
```

## 11. Danh sách API (tiền tố `/api`)
| Nhóm | Endpoint | Quyền |
|---|---|---|
| Hệ thống | `GET /health` | công khai |
| Xác thực | `POST /auth/register`, `/auth/login`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/verify-email` | công khai |
| | `POST /auth/logout`, `GET /auth/me`, `POST /auth/resend-verification` | đăng nhập |
| | `POST /admin/auth/login` | admin/staff |
| Tài khoản | `PUT /account/profile`, `PUT /account/password` | đăng nhập |
| | `GET/POST /account/addresses`, `PUT/DELETE /account/addresses/{id}`, `PATCH /account/addresses/{id}/default` | customer |
| Sản phẩm | `GET /home`, `/filters`, `/products`, `/products/suggest`, `/products/{slug}` | công khai |
| Giỏ hàng | `POST /cart/preview` | công khai |
| | `GET /cart`, `POST /cart/items`, `PUT/DELETE /cart/items/{id}`, `POST /cart/merge` | customer |
| Đơn hàng | `POST /orders` (header `Idempotency-Key`), `GET /orders`, `GET /orders/{code}`, `POST /orders/{code}/cancel` | customer |
| QT sản phẩm | `GET/POST /admin/products`, `GET/PUT/DELETE /admin/products/{id}`, `PATCH /admin/products/{id}/status`, `POST /admin/products/{id}/images`, `PATCH /admin/products/{id}/images/{imageId}/primary`, `DELETE /admin/products/{id}/images/{imageId}`, `POST /admin/products/{id}/variants`, `PATCH /admin/products/{id}/stock`, `DELETE /admin/variants/{id}`, `GET /admin/stock-movements` | admin/staff |
| QT danh mục | `GET/POST /admin/catalog/{type}`, `PUT/DELETE /admin/catalog/{type}/{id}` (type: categories, brands, sizes, colors, banners), `POST /admin/uploads` | admin/staff |
| QT đơn hàng | `GET /admin/orders`, `GET /admin/orders/{id}`, `PATCH /admin/orders/{id}/status`, `PATCH /admin/orders/{id}/payment` | admin/staff |
| QT khách hàng | `GET /admin/customers`, `GET /admin/customers/{id}`, `GET /admin/customers/{id}/orders` | admin/staff |
| QT nhân viên | `GET/POST /admin/staff`, `PUT /admin/staff/{id}`, `POST /admin/staff/{id}/reset-password`, `PATCH /admin/users/{id}/status` | admin |
| Báo cáo | `GET /admin/reports/summary`, `/revenue?group=day\|week\|month`, `/top-products`, `/low-stock` (đều nhận `from`, `to`) | admin |

## 12. Lỗi thường gặp
| Hiện tượng | Cách xử lý |
|---|---|
| Mọi API trả 404 | Bật `mod_rewrite`; trong `httpd.conf` thư mục htdocs phải có `AllowOverride All` |
| Lỗi CORS trên trình duyệt | Thêm origin frontend vào `CORS_ALLOWED_ORIGINS` |
| Đã đăng nhập vẫn 401 | Apache bỏ header Authorization – đảm bảo `.htaccess` được đọc (AllowOverride All) |
| “Lỗi cơ sở dữ liệu” | Xem `backend/storage/logs/error.log`; kiểm tra `DB_*` và đã import schema |
| Upload ảnh báo lỗi | Bật extension `fileinfo`; kiểm tra `upload_max_filesize`/`post_max_size` trong php.ini ≥ 3M |
| Không đặt được hàng | Tài khoản phải xác thực email (link trong `mail.log` khi chưa cấu hình SMTP) |
| 429 khi đăng nhập | Sai quá 5 lần – đợi 15 phút hoặc xóa bảng `rate_limits` khi dev |
| Biểu đồ dashboard trống | Doanh thu chỉ tính đơn **hoàn thành** trong khoảng thời gian chọn |
