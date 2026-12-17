# ShoeStore – Website cửa hàng giày dép

> Đồ án môn **Công nghệ phần mềm** – **Nhóm 8**

ShoeStore là website bán giày dép cho một cửa hàng quy mô nhỏ/vừa, gồm hai phân hệ:

- **Khách hàng**: xem, tìm kiếm, lọc sản phẩm theo loại/size/màu/giá/thương hiệu, giỏ hàng, đặt hàng (COD hoặc chuyển khoản), theo dõi và hủy đơn.
- **Quản trị** (nhân viên & quản trị viên): quản lý sản phẩm, tồn kho theo từng size + màu, đơn hàng, khách hàng, nhân viên, phân quyền và dashboard doanh thu.

| Thành phần | Công nghệ |
|---|---|
| Frontend | ReactJS 19 (Vite), Tailwind CSS 4, React Router, Axios, Recharts |
| Backend | PHP 8 thuần (không framework, không Composer) – REST API trả JSON, PDO + prepared statements |
| Cơ sở dữ liệu | MySQL / MariaDB (XAMPP), charset `utf8mb4` |
| Xác thực | Token ngẫu nhiên (bảng `api_tokens`), mật khẩu băm `password_hash()` |
| Môi trường | XAMPP (Apache + MariaDB + PHP), Node.js |
| Quản lý mã nguồn | Git |

---

## Mục lục
1. [Thành viên nhóm](#1-thành-viên-nhóm)
2. [Chức năng](#2-chức-năng)
3. [Cài đặt từ đầu (lần đầu tiên)](#3-cài-đặt-từ-đầu-lần-đầu-tiên)
4. [Chạy hằng ngày](#4-chạy-hằng-ngày)
5. [Tài khoản & dữ liệu mẫu](#5-tài-khoản--dữ-liệu-mẫu)
6. [Hướng dẫn sử dụng nhanh](#6-hướng-dẫn-sử-dụng-nhanh)
7. [Cấu hình (.env)](#7-cấu-hình-env)
8. [Email, Google Maps, Google Analytics](#8-email-google-maps-google-analytics)
9. [Sao lưu & phục hồi](#9-sao-lưu--phục-hồi)
10. [Cấu trúc thư mục](#10-cấu-trúc-thư-mục)
11. [Cơ sở dữ liệu](#11-cơ-sở-dữ-liệu)
12. [API](#12-api)
13. [Bảo mật & toàn vẹn dữ liệu](#13-bảo-mật--toàn-vẹn-dữ-liệu)
14. [Kết quả kiểm thử](#14-kết-quả-kiểm-thử)
15. [Xử lý lỗi thường gặp](#15-xử-lý-lỗi-thường-gặp)
16. [Triển khai thật](#16-triển-khai-thật)
17. [Lịch sử phát triển](#17-lịch-sử-phát-triển)

---

## 1. Thành viên nhóm
| Họ tên | Vai trò |
|---|---|
| Nguyễn Lại Nguyệt Linh | Giám đốc dự án – triển khai & quản lý dự án |
| Vũ Như Quỳnh | BA – phân tích nghiệp vụ |
| Phạm Minh Tuấn Anh | Developer – lập trình backend, frontend |
| Lương Đức Nghĩa | Developer – lập trình backend, frontend |
| Nguyễn Ngọc Ánh | Tester – kiểm thử hệ thống |

Tài liệu gốc (đặc tả yêu cầu, slide đề xuất, kế hoạch/WBS) nằm trong thư mục [`docs/`](docs/).

---

## 2. Chức năng

### 2.1 Tác nhân & phân quyền
| Tác nhân | Được phép |
|---|---|
| Khách vãng lai | Xem, tìm kiếm, lọc sản phẩm; thêm vào giỏ (lưu trên trình duyệt); đăng ký |
| Khách hàng | Mọi quyền của khách vãng lai + quản lý tài khoản/địa chỉ, đặt hàng, theo dõi & hủy đơn |
| Nhân viên | Quản lý sản phẩm, danh mục, tồn kho; xử lý đơn hàng; xem khách hàng |
| Quản trị viên | Toàn quyền: thêm nhân viên, phân quyền, khóa tài khoản, thống kê doanh thu |

Mọi kiểm tra quyền được thực hiện **ở server** (middleware), không chỉ ẩn nút trên giao diện.

### 2.2 Phân hệ khách hàng (WBS 2.1 – 2.4)
| Mã | Chức năng | Chi tiết |
|---|---|---|
| 2.1 | Đăng ký / đăng nhập | Đăng ký bằng email; đăng nhập/đăng xuất; quên mật khẩu qua link gửi email (hiệu lực 60 phút, dùng 1 lần); xác thực email |
| 2.2 | Tài khoản | Xem/sửa họ tên, SĐT (không sửa được email, vai trò); đổi mật khẩu (phải nhập mật khẩu cũ); sổ địa chỉ tối đa 10, chọn mặc định |
| 2.3 | Tìm kiếm & xem sản phẩm | Trang chủ: banner, danh mục nổi bật, sản phẩm mới, bán chạy. Ô tìm kiếm có gợi ý. Bộ lọc kết hợp: loại giày, size 36–45, màu, khoảng giá, thương hiệu; 5 kiểu sắp xếp; phân trang. Bộ lọc lưu trên URL nên chia sẻ link được |
| 2.3 | Chi tiết sản phẩm | Album ảnh (bấm để phóng to, đổi màu thì đổi ảnh), giá, mô tả, chất liệu, hướng dẫn chọn size; chọn màu + size là thấy còn/hết hàng ngay; sản phẩm tương tự |
| 2.4 | Giỏ hàng | Thêm/xóa/sửa số lượng, đổi size/màu ngay trong giỏ; không vượt tồn kho (tối đa 10 đôi/dòng); giỏ của khách vãng lai tự gộp vào tài khoản khi đăng nhập |
| 2.4 | Đặt hàng | Chọn địa chỉ đã lưu hoặc nhập mới, ghi chú, chọn COD hoặc chuyển khoản; phí ship 30.000đ, miễn phí từ 500.000đ (cấu hình được). Phải xác thực email trước khi đặt |
| 2.4 | Theo dõi đơn | Danh sách đơn theo trạng thái, thanh tiến trình, lịch sử trạng thái, hủy đơn khi còn **Chờ xác nhận** |
| 3.2 | Liên hệ | Thông tin cửa hàng + bản đồ Google Maps + nút chỉ đường |

### 2.3 Phân hệ quản trị (WBS 1.1 – 1.5)
| Mã | Chức năng | Nhân viên | Quản trị viên |
|---|---|:-:|:-:|
| 1.1 | Đăng nhập/đăng xuất nội bộ (tài khoản khách hàng bị từ chối) | ✔ | ✔ |
| 1.2 | Tài khoản của tôi: xem, sửa thông tin cơ bản (không sửa quyền/mã NV), đổi mật khẩu | ✔ | ✔ |
| 1.3 | Sản phẩm: danh sách (ảnh, giá, danh mục, trạng thái, tồn), tìm theo tên/SKU, lọc theo danh mục/giá/tình trạng tồn; thêm/sửa/ẩn/xóa; upload nhiều ảnh | ✔ | ✔ |
| 1.3 | Tồn kho: tạo biến thể hàng loạt (size × màu), sửa tồn từng biến thể, giá riêng theo biến thể, nhật ký nhập/xuất kho | ✔ | ✔ |
| 1.3 | Danh mục, thương hiệu, size, màu, banner | ✔ | ✔ |
| 1.4 | Đơn hàng: lọc theo mã/SĐT/tên, thời gian, trạng thái; xem chi tiết; đổi trạng thái; xác nhận đã nhận chuyển khoản | ✔ | ✔ |
| 1.5 | Khách hàng: danh sách, tổng chi tiêu, lịch sử mua của từng khách | ✔ | ✔ |
| 1.5 | Khóa / mở khóa tài khoản | – | ✔ |
| + | Nhân viên & phân quyền: tạo tài khoản (mã NV tự sinh), đổi vai trò, đặt lại mật khẩu | – | ✔ |
| 1.5 | Dashboard: doanh thu theo ngày/tuần/tháng (biểu đồ + bảng), số đơn hoàn thành/hủy, top bán chạy, hàng sắp hết | – | ✔ |

### 2.4 Trạng thái đơn hàng
```
Chờ xác nhận ──► Đã xác nhận ──► Đang chuẩn bị ──► Đang giao ──► Hoàn thành
     │                │                 │
     └────────────────┴─────────────────┴──► Đã hủy  (hoàn lại tồn kho)
```
- Khách hàng chỉ được hủy khi đơn đang **Chờ xác nhận**.
- Nhân viên/admin hủy được đến bước **Đang chuẩn bị** và phải nhập lý do.
- Mỗi lần đổi trạng thái đều lưu **ai đổi, lúc nào, ghi chú** và gửi email cho khách.
- Đơn COD khi **Hoàn thành** tự đánh dấu đã thanh toán; số lượng bán được cộng vào thống kê.

---

## 3. Cài đặt từ đầu (lần đầu tiên)

### 3.1 Phần mềm cần có
| Phần mềm | Phiên bản | Tải về |
|---|---|---|
| XAMPP | PHP ≥ 8.1 (khuyến nghị **8.2**) | https://www.apachefriends.org |
| Node.js | ≥ 18 (khuyến nghị bản LTS) | https://nodejs.org |
| Git (tùy chọn) | bất kỳ | https://git-scm.com |

Khi cài XAMPP: giữ nguyên thư mục **`C:\xampp`**, chọn đủ Apache, MySQL, PHP, phpMyAdmin.

PHP cần các extension `pdo_mysql`, `mbstring`, `fileinfo`, `openssl`. XAMPP 8.2 đã bật sẵn. Kiểm tra:
```cmd
C:\xampp\php\php.exe -m | findstr "pdo_mysql mbstring fileinfo openssl"
```

### 3.2 Bước 1 – Đưa dự án vào htdocs
Mở **Command Prompt bằng quyền Administrator** (chuột phải → *Run as administrator*) rồi tạo liên kết, để code vẫn nằm ở thư mục hiện tại:
```cmd
mklink /J C:\xampp\htdocs\shoestore C:\Users\ADMIN\Desktop\SportSell
```
> Đổi `C:\Users\ADMIN\Desktop\SportSell` thành đường dẫn thực tế của dự án trên máy bạn.
> Cách khác: copy cả thư mục dự án thành `C:\xampp\htdocs\shoestore`.

### 3.3 Bước 2 – Bật Apache và MySQL
Mở **XAMPP Control Panel** (`C:\xampp\xampp-control.exe`) → bấm **Start** ở dòng **Apache** và **MySQL** (chữ chuyển nền xanh là chạy).

### 3.4 Bước 3 – Tạo cơ sở dữ liệu
Chọn **một** trong hai cách:

**Cách A – dùng script (nhanh nhất):** chạy file `scripts\reset-db.bat`, gõ `YES` để xác nhận.

**Cách B – dùng phpMyAdmin:**
1. Mở http://localhost/phpmyadmin
2. Tab **Import** → chọn `database/schema.sql` → **Import**
3. Tab **Import** → chọn `database/seed.sql` → **Import**

> ⚠️ `schema.sql` **xóa database `shoestore` cũ nếu có**.
> Nếu bạn đã có dữ liệu từ trước giai đoạn 6 và muốn giữ lại, chỉ chạy thêm `database/migrations/001_rate_limits.sql`.
> Để nâng cấp CSDL đã có mà không mất dữ liệu cho chức năng vận đơn, chạy `database/migrations/004_order_tracking_code.sql` sau khi đã áp dụng các migration trước đó.

### 3.5 Bước 4 – Cấu hình backend
```cmd
cd C:\Users\ADMIN\Desktop\SportSell
copy backend\.env.example backend\.env
```
Mặc định dùng tài khoản MySQL `root` không mật khẩu của XAMPP. Nếu MySQL có mật khẩu, mở `backend\.env` sửa `DB_PASS`.

Kiểm tra: mở http://localhost/shoestore/backend/public/api/health – phải thấy:
```json
{"success":true,"data":{"status":"ok","php":"8.2.12", "...":"...", "products":32}}
```

### 3.6 Bước 5 – Cài và chạy frontend
```cmd
cd C:\Users\ADMIN\Desktop\SportSell\frontend
copy .env.example .env
npm install
npm run dev
```
Mở **http://localhost:5173** – trang chủ hiện banner và sản phẩm là thành công.

---

## 4. Chạy hằng ngày
Sau khi đã cài đặt, mỗi lần làm việc chỉ cần:
1. Mở **XAMPP Control Panel** → **Start** Apache và MySQL.
2. Mở terminal:
   ```cmd
   cd C:\Users\ADMIN\Desktop\SportSell\frontend
   npm run dev
   ```
3. Mở http://localhost:5173

Dừng: `Ctrl + C` ở terminal, bấm **Stop** Apache/MySQL trong XAMPP Control Panel.

| Địa chỉ | Dùng để |
|---|---|
| http://localhost:5173 | Website khách hàng |
| http://localhost:5173/admin | Trang quản trị |
| http://localhost/shoestore/backend/public/api | API |
| http://localhost/phpmyadmin | Xem/sửa cơ sở dữ liệu |

---

## 5. Tài khoản & dữ liệu mẫu
Mật khẩu **tất cả** tài khoản mẫu: **`password`**

| Vai trò | Email | Mã NV | Đăng nhập tại |
|---|---|---|---|
| Quản trị viên | `admin@shoestore.vn` | NV001 | `/admin/login` |
| Nhân viên | `staff@shoestore.vn` | NV002 | `/admin/login` |
| Nhân viên | `staff2@shoestore.vn` | NV003 | `/admin/login` |
| Khách hàng | `customer@shoestore.vn` | – | `/login` |
| Khách hàng | `binh@example.com` | – | `/login` |
| Khách hàng | `cuc@example.com` | – | `/login` |

Dữ liệu mẫu có sẵn:
- **32 sản phẩm**, **615 biến thể** (size 36–45 × nhiều màu, một số biến thể hết hàng để thử)
- 6 loại giày: Sneaker, Sandal, Giày công sở, Giày chạy bộ, Dép, Boot
- 7 thương hiệu: Nike, Adidas, Converse, Vans, Biti's, Puma, Ananas
- 8 màu, 3 banner, 10 đơn hàng ở đủ các trạng thái (để dashboard có số liệu)
- Ảnh sản phẩm mẫu là ảnh minh họa từ placehold.co (cần Internet để hiển thị)

Muốn sinh lại dữ liệu mẫu sau khi sửa `database/generate-seed.js`:
```cmd
node database\generate-seed.js database\seed.sql
```
Muốn đưa CSDL về trạng thái mẫu ban đầu: chạy `scripts\reset-db.bat`.

---

## 6. Hướng dẫn sử dụng nhanh

### Khách hàng – mua một đôi giày
1. Vào http://localhost:5173 → gõ “nike” vào ô tìm kiếm hoặc vào **Sản phẩm** và lọc size 42, màu Đen.
2. Mở sản phẩm → chọn màu, chọn size (size gạch ngang là hết hàng) → **Thêm vào giỏ hàng**.
3. Bấm **Giỏ hàng** → chỉnh số lượng hoặc đổi size → **Tiến hành đặt hàng** (chưa đăng nhập sẽ được chuyển tới trang đăng nhập).
4. Chọn địa chỉ, phương thức thanh toán → **Xác nhận đặt hàng**.
5. Theo dõi đơn ở **Tài khoản → Đơn hàng của tôi**; có thể hủy khi đơn còn *Chờ xác nhận*.

> Tài khoản mới đăng ký phải **xác thực email** mới đặt hàng được. Khi chưa cấu hình SMTP, link xác thực nằm trong file `backend/storage/logs/mail.log`.

### Nhân viên – xử lý đơn và nhập kho
1. Đăng nhập http://localhost:5173/admin/login bằng `staff@shoestore.vn`.
2. **Đơn hàng** → tab *Chờ xác nhận* → mở đơn → **Xác nhận đơn** → **Bắt đầu chuẩn bị** → **Giao cho vận chuyển** → **Hoàn thành**.
3. **Sản phẩm** → **+ Thêm sản phẩm** → điền thông tin → **Tạo sản phẩm** → tải ảnh → mở *Tạo biến thể hàng loạt*, chọn size và màu → **Tạo**.
4. Sửa số tồn trong bảng biến thể (ô đổi màu vàng) → nhập ghi chú (vd “nhập hàng đợt 3”) → **Lưu thay đổi tồn kho**. Lịch sử kho hiện ngay bên dưới.

### Quản trị viên – thống kê và nhân sự
1. Đăng nhập bằng `admin@shoestore.vn` → trang **Tổng quan** hiện dashboard. Chọn 7 ngày / 30 ngày / 12 tuần / 12 tháng hoặc khoảng ngày tùy ý; bấm *Xem dạng bảng* để xem số liệu chi tiết.
2. **Nhân viên & phân quyền** → **+ Thêm nhân viên** (mã NV tự cấp) → *Sửa / phân quyền* để đổi vai trò, *Đặt lại MK*, *Khóa*.
3. **Khách hàng** → mở khách → xem lịch sử mua, **Khóa tài khoản** nếu cần (khách bị đăng xuất ngay).

---

## 7. Cấu hình (.env)
File `.env` **không được commit** lên Git. Luôn copy từ `.env.example`.

### `backend/.env`
| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `APP_ENV` | `local` | Môi trường |
| `APP_DEBUG` | `true` | `true`: trả chi tiết lỗi khi dev. **Đặt `false` khi chạy thật** |
| `APP_URL` | `http://localhost/shoestore/backend/public` | URL backend |
| `FRONTEND_URL` | `http://localhost:5173` | Dùng tạo link trong email |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Các địa chỉ frontend được gọi API |
| `DB_HOST`, `DB_PORT` | `127.0.0.1`, `3306` | Máy chủ MySQL |
| `DB_NAME` | `shoestore` | Tên CSDL |
| `DB_USER`, `DB_PASS` | `root`, *(trống)* | Tài khoản MySQL |
| `TOKEN_TTL_HOURS` | `72` | Thời hạn phiên đăng nhập (giờ) |
| `PASSWORD_RESET_TTL_MINUTES` | `60` | Hạn link đặt lại mật khẩu (phút) |
| `SHIPPING_FEE` | `30000` | Phí vận chuyển (đ) |
| `FREE_SHIPPING_THRESHOLD` | `500000` | Đơn từ mức này được miễn phí ship |
| `BANK_INFO` | `Vietcombank - STK ...` | Thông tin chuyển khoản hiện cho khách |
| `UPLOAD_MAX_MB` | `3` | Dung lượng tối đa mỗi ảnh |
| `SMTP_HOST` … `MAIL_FROM_NAME` | *(trống)* | Gửi email – xem mục 8 |

### `frontend/.env`
| Biến | Ý nghĩa |
|---|---|
| `VITE_API_URL` | URL API, mặc định `http://localhost/shoestore/backend/public/api` |
| `VITE_GA_ID` | Mã Google Analytics 4 (`G-XXXXXXXXXX`); để trống = tắt |
| `VITE_STORE_NAME` | Tên cửa hàng |
| `VITE_STORE_ADDRESS` | Địa chỉ – dùng để hiển thị bản đồ Google Maps |
| `VITE_STORE_PHONE`, `VITE_STORE_EMAIL`, `VITE_STORE_HOURS` | Thông tin liên hệ |

> Sửa `frontend/.env` xong phải tắt (`Ctrl + C`) và chạy lại `npm run dev`.

---

## 8. Email, Google Maps, Google Analytics

### 8.1 Email
Hệ thống gửi email khi: đăng ký (xác thực tài khoản), quên mật khẩu, đặt hàng thành công, mỗi lần đơn đổi trạng thái.

- **Khi chưa cấu hình** (`SMTP_HOST` để trống – mặc định): email **không được gửi** mà ghi vào `backend/storage/logs/mail.log`. Mở file này để lấy link xác thực / đặt lại mật khẩu khi chạy thử.
- **Gửi thật qua Gmail:**
  1. Bật *Xác minh 2 bước* cho tài khoản Google.
  2. Vào https://myaccount.google.com/apppasswords tạo *App Password* (16 ký tự).
  3. Sửa `backend/.env`:
     ```env
     SMTP_HOST=smtp.gmail.com
     SMTP_PORT=587
     SMTP_SECURE=tls
     SMTP_USER=tenban@gmail.com
     SMTP_PASS=abcdabcdabcdabcd
     MAIL_FROM=tenban@gmail.com
     MAIL_FROM_NAME=ShoeStore
     ```
  - Dùng cổng 465 thì đặt `SMTP_SECURE=ssl`.
  - Gửi lỗi sẽ ghi dòng `FAILED` vào `mail.log` kèm lý do, **không** làm hỏng việc đặt hàng/đăng ký.

### 8.2 Google Maps
Trang **Liên hệ** (`/contact`) nhúng bản đồ theo `VITE_STORE_ADDRESS`, **không cần API key**, kèm nút *Chỉ đường tới cửa hàng*.

### 8.3 Google Analytics 4
1. Tạo property tại https://analytics.google.com → *Data streams* → *Web* → lấy **Measurement ID** dạng `G-XXXXXXXXXX`.
2. Đặt vào `frontend/.env`: `VITE_GA_ID=G-XXXXXXXXXX` → chạy lại `npm run dev`.

Website gửi: `page_view` mỗi lần chuyển trang (không theo dõi khu `/admin`), `add_to_cart` khi thêm giỏ, `purchase` khi đặt hàng thành công (không đếm trùng).

---

## 9. Sao lưu & phục hồi
| Lệnh | Tác dụng |
|---|---|
| `scripts\backup-db.bat` | Xuất CSDL ra `backups\shoestore_YYYYMMDD_HHMMSS.sql`; tự giữ **14 bản mới nhất** |
| `scripts\restore-db.bat` | Phục hồi từ bản sao lưu **mới nhất** (phải gõ `YES` xác nhận) |
| `scripts\restore-db.bat D:\duong\dan\file.sql` | Phục hồi từ file chỉ định |
| `scripts\reset-db.bat` | Xóa CSDL và nạp lại dữ liệu mẫu |

Nếu XAMPP không nằm ở `C:\xampp` hoặc MySQL có mật khẩu: mở các file `.bat`, sửa `MYSQL_BIN` và `DB_PASS` ở đầu file.

**Tự động sao lưu mỗi ngày lúc 23:00** (yêu cầu NFR09) – mở cmd quyền Administrator:
```cmd
schtasks /create /tn "ShoeStore Backup" /tr "C:\xampp\htdocs\shoestore\scripts\backup-db.bat" /sc daily /st 23:00
```
Xem/xóa lịch: mở *Task Scheduler* của Windows, tìm “ShoeStore Backup”.

Ngoài CSDL, cần sao lưu cả thư mục ảnh đã upload `backend/public/uploads/`. Khi vận hành thật nên copy thư mục `backups` sang máy khác hoặc lưu trữ đám mây.

---

## 10. Cấu trúc thư mục
```
SportSell/
├── .htaccess                   Chặn mọi truy cập web trừ backend/public
├── README.md                   Tài liệu này
├── backend/                    API PHP
│   ├── .env.example            Mẫu cấu hình
│   ├── public/                 THƯ MỤC DUY NHẤT truy cập được từ web
│   │   ├── index.php           Entry point – mọi request API đi qua đây
│   │   ├── .htaccess           Rewrite về index.php, chuyển tiếp header Authorization
│   │   └── uploads/            Ảnh upload (cấm chạy script)
│   ├── src/
│   │   ├── bootstrap.php       Autoload, nạp .env, xử lý lỗi
│   │   ├── routes.php          Khai báo toàn bộ endpoint
│   │   ├── Core/               Router, Request, Response (JSON chuẩn), Database (PDO), HttpException
│   │   ├── Middleware/         Cors, AuthMiddleware, OptionalAuthMiddleware, RoleMiddleware
│   │   ├── Controllers/        API khách hàng (Auth, Account, Catalog, Cart, Order)
│   │   │   └── Admin/          API quản trị (Product, Catalog, Order, Customer, Staff, Report)
│   │   ├── Models/             Truy vấn & nghiệp vụ (User, Token, Address, Product, Cart, Order…)
│   │   └── Helpers/            Env, Validator, Upload, Mailer, SmtpClient, RateLimiter, Str, Logger
│   └── storage/logs/           error.log, mail.log
├── frontend/                   React (Vite)
│   ├── .env.example
│   └── src/
│       ├── api/client.js       Axios: gắn token, chuẩn hóa lỗi, đường dẫn ảnh
│       ├── context/            AuthContext (đăng nhập), CartContext (giỏ hàng)
│       ├── layouts/            ShopLayout (khách), AdminLayout (quản trị)
│       ├── pages/              Trang khách hàng: Home, ProductList, ProductDetail, Cart, Checkout, Contact
│       │   ├── auth/           Đăng nhập, đăng ký, quên/đặt lại mật khẩu, xác thực email
│       │   ├── account/        Thông tin, mật khẩu, sổ địa chỉ, đơn hàng
│       │   └── admin/          Dashboard, sản phẩm, danh mục, đơn hàng, khách hàng, nhân viên
│       ├── components/         ui (Alert, Field, useSubmit), ProductCard, Pagination, SearchBox, order/…
│       └── utils/              format (tiền, ngày, trạng thái), analytics (GA4)
├── database/
│   ├── schema.sql              Tạo 21 bảng + index + khóa ngoại
│   ├── seed.sql                Dữ liệu mẫu
│   ├── generate-seed.js        Script sinh seed.sql
│   └── migrations/             Nâng cấp CSDL đã có
├── scripts/                    backup-db.bat, restore-db.bat, reset-db.bat
├── backups/                    Nơi lưu file sao lưu (không commit)
└── docs/                       Tài liệu gốc của đồ án (.docx, .pptx, .xlsx)
```

---

## 11. Cơ sở dữ liệu
21 bảng, charset `utf8mb4`, engine InnoDB.

| Nhóm | Bảng | Ghi chú |
|---|---|---|
| Tài khoản | `roles`, `users` | 3 vai trò: admin, staff, customer; `employee_code` chỉ cho nhân viên |
| | `api_tokens` | Token đăng nhập (chỉ lưu SHA-256) |
| | `password_resets`, `email_verifications` | Token dùng 1 lần, có hạn |
| | `addresses` | Sổ địa chỉ của khách |
| | `rate_limits` | Đếm số lần thử (chống dò mật khẩu) |
| Sản phẩm | `categories`, `brands`, `sizes`, `colors` | Danh mục & thuộc tính |
| | `products` | Thông tin chung, giá gốc/giá KM, trạng thái, xóa mềm `deleted_at` |
| | `product_images` | Nhiều ảnh, có thể gắn theo màu |
| | `product_variants` | **Biến thể = size + màu**, tồn kho nằm ở đây; `UNIQUE(product_id, size_id, color_id)` |
| | `stock_movements` | Nhật ký nhập/xuất kho (nhập, điều chỉnh, bán, hoàn khi hủy) |
| | `banners` | Banner trang chủ |
| Bán hàng | `carts`, `cart_items` | Giỏ hàng của khách đã đăng nhập |
| | `orders` | Đơn hàng; `UNIQUE(user_id, idempotency_key)` chống đơn trùng |
| | `order_items` | Lưu **bản chụp** tên/size/màu/giá lúc đặt (sửa sản phẩm sau không ảnh hưởng đơn cũ) |
| | `order_status_histories` | Lịch sử trạng thái: từ → đến, ai đổi, lúc nào, ghi chú |

Quan hệ chính: `roles 1–N users 1–N addresses / orders`; `categories, brands 1–N products 1–N product_variants, product_images`; `sizes, colors 1–N product_variants`; `orders 1–N order_items N–1 product_variants`; `orders 1–N order_status_histories`.

Có index cho các cột tìm kiếm/lọc: tên sản phẩm, danh mục + trạng thái, thương hiệu, giá, ngày tạo, số lượng bán, size/màu của biến thể, trạng thái + ngày của đơn hàng.

---

## 12. API
Mọi endpoint có tiền tố `http://localhost/shoestore/backend/public/api`.

### 12.1 Định dạng phản hồi
```jsonc
// Thành công
{ "success": true, "data": { ... }, "message": "Đã thêm vào giỏ hàng" }
// Danh sách có phân trang
{ "success": true, "data": [ ... ], "meta": { "page": 1, "per_page": 12, "total": 32, "last_page": 3 } }
// Lỗi
{ "success": false, "message": "Dữ liệu không hợp lệ", "errors": { "email": ["Email không hợp lệ"] } }
```
Mã HTTP: `200` OK · `201` tạo mới · `400` yêu cầu sai · `401` chưa đăng nhập · `403` không đủ quyền · `404` không tìm thấy · `409` xung đột (hết hàng, trạng thái không hợp lệ) · `422` dữ liệu không hợp lệ · `429` thử quá nhiều lần · `500` lỗi máy chủ.

Xác thực: gửi header `Authorization: Bearer <token>` (token nhận được khi đăng nhập).

### 12.2 Danh sách endpoint
| Nhóm | Method & đường dẫn | Quyền |
|---|---|---|
| Hệ thống | `GET /health` | công khai |
| Xác thực | `POST /auth/register` · `POST /auth/login` · `POST /auth/forgot-password` · `POST /auth/reset-password` · `POST /auth/verify-email` | công khai |
| | `GET /auth/me` · `POST /auth/logout` · `POST /auth/resend-verification` | đăng nhập |
| | `POST /admin/auth/login` | admin, staff |
| Tài khoản | `PUT /account/profile` · `PUT /account/password` | đăng nhập |
| | `GET, POST /account/addresses` · `PUT, DELETE /account/addresses/{id}` · `PATCH /account/addresses/{id}/default` | customer |
| Sản phẩm | `GET /home` · `GET /filters` · `GET /products` · `GET /products/suggest?q=` · `GET /products/{slug}` | công khai |
| Giỏ hàng | `POST /cart/preview` | công khai |
| | `GET /cart` · `POST /cart/items` · `PUT, DELETE /cart/items/{id}` · `POST /cart/merge` | customer |
| Đơn hàng | `POST /orders` (header `Idempotency-Key`) · `GET /orders` · `GET /orders/{code}` · `POST /orders/{code}/cancel` | customer |
| QT – sản phẩm | `GET, POST /admin/products` · `GET, PUT, DELETE /admin/products/{id}` · `PATCH /admin/products/{id}/status` | admin, staff |
| QT – ảnh | `POST /admin/products/{id}/images` · `PATCH /admin/products/{id}/images/{imageId}/primary` · `DELETE /admin/products/{id}/images/{imageId}` | admin, staff |
| QT – tồn kho | `POST /admin/products/{id}/variants` · `PATCH /admin/products/{id}/stock` · `DELETE /admin/variants/{id}` · `GET /admin/stock-movements` | admin, staff |
| QT – danh mục | `GET, POST /admin/catalog/{type}` · `PUT, DELETE /admin/catalog/{type}/{id}` · `POST /admin/uploads` | admin, staff |
| QT – đơn hàng | `GET /admin/orders` · `GET /admin/orders/{id}` · `PATCH /admin/orders/{id}/status` · `PATCH /admin/orders/{id}/payment` | admin, staff |
| QT – khách hàng | `GET /admin/customers` · `GET /admin/customers/{id}` · `GET /admin/customers/{id}/orders` | admin, staff |
| QT – nhân viên | `GET, POST /admin/staff` · `PUT /admin/staff/{id}` · `POST /admin/staff/{id}/reset-password` · `PATCH /admin/users/{id}/status` | admin |
| Báo cáo | `GET /admin/reports/summary` · `/revenue?group=day\|week\|month` · `/top-products` · `/low-stock` | admin |

`{type}` của danh mục: `categories`, `brands`, `sizes`, `colors`, `banners`.

### 12.3 Tham số lọc sản phẩm (`GET /products`)
| Tham số | Ví dụ | Ý nghĩa |
|---|---|---|
| `q` | `nike` | Tìm theo tên sản phẩm / thương hiệu |
| `categories` | `sneaker,sandal` | Slug loại giày |
| `brands` | `nike,adidas` | Slug thương hiệu |
| `sizes` | `41,42` | Size (chỉ lấy sản phẩm có size đó **còn hàng**) |
| `colors` | `1,2` | ID màu (size + màu phải cùng một biến thể còn hàng) |
| `min_price`, `max_price` | `500000`, `2000000` | Khoảng giá (theo giá đang bán) |
| `sort` | `newest`, `best_selling`, `price_asc`, `price_desc`, `name` | Sắp xếp |
| `page`, `per_page` | `1`, `12` | Phân trang (tối đa 48/trang) |

### 12.4 Ví dụ gọi API bằng curl
```bash
# Đăng nhập
curl -X POST http://localhost/shoestore/backend/public/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"customer@shoestore.vn","password":"password"}'

# Thêm vào giỏ (thay <TOKEN>)
curl -X POST http://localhost/shoestore/backend/public/api/cart/items \
  -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" \
  -d '{"variant_id":1,"quantity":2}'

# Đặt hàng
curl -X POST http://localhost/shoestore/backend/public/api/orders \
  -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" \
  -H "Idempotency-Key: 6f1c2a7e-0001" \
  -d '{"recipient_name":"Nguyen Van A","phone":"0912345678","address_text":"1 Xuan Thuy, Cau Giay, Ha Noi","payment_method":"cod"}'
```

---

## 13. Bảo mật & toàn vẹn dữ liệu
| Hạng mục | Cách làm |
|---|---|
| Mật khẩu | `password_hash()` (bcrypt); tối thiểu 8 ký tự gồm chữ và số; tự băm lại khi thuật toán đổi |
| Phiên đăng nhập | Token ngẫu nhiên 256 bit, DB chỉ lưu SHA-256, có hạn; bị thu hồi khi đăng xuất, đổi/đặt lại mật khẩu, đổi vai trò, khóa tài khoản |
| Phân quyền | Middleware `auth` + `role:` kiểm tra ở server cho mọi API; dữ liệu cá nhân luôn lọc theo người đang đăng nhập |
| SQL injection | PDO prepared statements thật (tắt emulate); tên bảng/cột/sắp xếp chỉ lấy từ danh sách cho phép |
| XSS | React tự escape khi hiển thị; server loại bỏ thẻ HTML trong dữ liệu văn bản; email escape bằng `htmlspecialchars`; API gửi kèm `Content-Security-Policy`, `X-Content-Type-Options` |
| Kiểm tra dữ liệu | Lớp `Validator` ở server cho mọi form (kiểu, độ dài, email, SĐT, giá trị cho phép), từ chối mảng ở trường đơn |
| Upload ảnh | Kiểm tra loại file thật (`finfo` + `getimagesize`), chỉ JPG/PNG/WEBP/GIF, tối đa 3MB và 12 ảnh/sản phẩm, đổi tên ngẫu nhiên, thư mục upload cấm chạy script |
| Chống dò mật khẩu / spam | Đăng nhập sai 5 lần/15 phút, quên mật khẩu 3 lần/15 phút, đăng ký 5 lần/giờ/IP, gửi lại email xác thực 3 lần/15 phút → trả `429` |
| Không lộ thông tin | Quên mật khẩu luôn trả cùng một thông báo; đăng nhập có thời gian xử lý tương đương dù email có tồn tại hay không |
| CORS | Chỉ cho phép địa chỉ trong `CORS_ALLOWED_ORIGINS` |
| Truy cập file | `.htaccess` ở gốc chặn toàn bộ, chỉ mở `backend/public`: `.env`, `database/`, `backups/`, `.git/` đều trả `403` |
| Đặt hàng | Toàn bộ trong **transaction**: khóa giỏ hàng → khóa dòng tồn kho `SELECT … FOR UPDATE` → tính lại giá ở server → trừ tồn có điều kiện `stock >= số lượng` → ghi nhật ký kho, lịch sử → xóa giỏ |
| Chống đơn trùng | Mỗi lần thanh toán gửi một `Idempotency-Key` cố định; server trả lại đơn cũ nếu trùng; CSDL có `UNIQUE(user_id, idempotency_key)` làm lớp bảo vệ thứ hai |
| Hủy đơn | Hoàn tồn kho trong transaction, ghi nhật ký kho |
| Bảo toàn lịch sử | Sản phẩm đã có trong đơn chỉ bị **xóa mềm**; đơn lưu bản chụp tên/giá/size/màu lúc đặt |
| Quản trị | Admin không tự hạ quyền/khóa chính mình; hệ thống luôn còn ít nhất 1 admin hoạt động |

---

## 14. Kết quả kiểm thử
Đã kiểm thử API thực tế trên **XAMPP 8.2.12 (PHP 8.2.12, MariaDB 10.4.32)**:

| Kịch bản | Kết quả |
|---|---|
| Đăng ký → đặt hàng khi chưa xác thực email | Bị chặn (403) ✔ |
| Dùng lại link xác thực / đặt lại mật khẩu lần 2 | Bị từ chối ✔ |
| Nhập sai mật khẩu 6 lần | Lần 6 bị khóa 15 phút (429) ✔ |
| Đặt hàng 2 đôi | Tồn kho 15 → 13, giỏ được làm trống, có email ✔ |
| Gửi lại đúng `Idempotency-Key` | Trả lại đơn cũ, không tạo đơn mới ✔ |
| **5 request đặt hàng song song** cùng key | Chỉ 1 đơn, trừ kho 1 lần ✔ |
| **2 khách đặt cùng lúc chiếc cuối cùng** (tồn = 1) | 1 thành công, 1 báo hết hàng; tồn = 0, không âm ✔ |
| Khách hủy đơn đã xác nhận | Bị chặn (403) ✔ |
| Chuyển trạng thái sai luồng (Đã xác nhận → Hoàn thành) | Bị chặn (409) ✔ |
| Nhân viên hủy đơn | Tồn kho hoàn về 15, có lịch sử & nhật ký kho ✔ |
| Nhân viên gọi API báo cáo / khách gọi API quản trị / không có token | 403 / 403 / 401 ✔ |
| Tài khoản khách đăng nhập trang quản trị | Bị từ chối ✔ |
| Upload ảnh PNG thật / file PHP đổi đuôi .png | Nhận / từ chối ✔ |
| Gọi file `.php` trong thư mục uploads | 403 ✔ |
| Đọc `backend/.env`, `database/seed.sql`, `.git/config` qua trình duyệt | 403 ✔ |
| Mô tả sản phẩm chứa `<script>` | Bị loại bỏ ✔ |
| Trùng SKU, xóa thương hiệu đang được dùng | Báo lỗi rõ ràng ✔ |
| Xóa sản phẩm đã có đơn | Chuyển sang xóa mềm ✔ |
| Admin tự hạ quyền mình | Bị chặn ✔ |
| Khóa khách hàng | Khách không đăng nhập được ✔ |
| CORS từ `localhost:5173` / từ trang lạ | Cho phép / không cho phép ✔ |

---

## 15. Xử lý lỗi thường gặp
| Hiện tượng | Nguyên nhân & cách xử lý |
|---|---|
| Trang web báo *Không kết nối được máy chủ* | Apache chưa chạy → Start Apache trong XAMPP Control Panel. Kiểm tra `VITE_API_URL` trong `frontend/.env` |
| Apache không Start được | Cổng 80/443 bị chiếm (Skype, IIS, VMware…). Tắt phần mềm đó, hoặc XAMPP → *Config* → `httpd.conf` đổi `Listen 80` thành `Listen 8080` rồi sửa `VITE_API_URL`, `APP_URL` cho khớp |
| MySQL không Start được | Cổng 3306 bị chiếm bởi MySQL khác đã cài → tắt dịch vụ đó trong *Services* |
| Mọi API trả 404 | Chưa tạo liên kết `C:\xampp\htdocs\shoestore` (bước 3.2), hoặc `mod_rewrite` / `AllowOverride All` chưa bật trong `httpd.conf` |
| Mọi API trả 403 | Thiếu hoặc sai file `backend/public/.htaccess` |
| *Lỗi cơ sở dữ liệu* | Chưa import `schema.sql` hoặc sai `DB_*` trong `backend/.env`; xem chi tiết ở `backend/storage/logs/error.log` |
| Lỗi CORS trong Console trình duyệt | Thêm địa chỉ frontend đang dùng vào `CORS_ALLOWED_ORIGINS` |
| Đã đăng nhập nhưng vẫn bị đẩy ra | Token hết hạn (72 giờ) hoặc tài khoản bị khóa/đổi quyền → đăng nhập lại |
| Không đặt được hàng | Tài khoản chưa xác thực email → lấy link trong `backend/storage/logs/mail.log` |
| *Bạn đã nhập sai quá nhiều lần* | Đợi 15 phút; khi chạy thử có thể xóa dữ liệu bảng `rate_limits` trong phpMyAdmin |
| Upload ảnh lỗi | File không phải ảnh hoặc > 3MB; kiểm tra `upload_max_filesize`, `post_max_size` trong `C:\xampp\php\php.ini` |
| Ảnh sản phẩm mẫu không hiện | Ảnh mẫu lấy từ placehold.co, cần kết nối Internet |
| Dashboard không có biểu đồ | Doanh thu chỉ tính đơn **Hoàn thành** trong khoảng thời gian đang chọn → chọn *12 tháng* |
| `npm` không nhận lệnh | Chưa cài Node.js hoặc chưa mở lại terminal sau khi cài |
| Email gửi thật không đi | Xem dòng `FAILED` trong `mail.log`; với Gmail phải dùng *App Password*, không dùng mật khẩu thường |

---

## 16. Triển khai thật
Trước khi đưa lên máy chủ thật:
1. `backend/.env`: đặt `APP_DEBUG=false`, sửa `APP_URL`, `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS` theo tên miền thật.
2. Đặt mật khẩu cho MySQL và cập nhật `DB_PASS`.
3. **Đổi mật khẩu tất cả tài khoản mẫu** hoặc không nạp `seed.sql`.
4. Bật **HTTPS**.
5. Build frontend:
   ```cmd
   cd frontend
   npm run build
   ```
   Đưa thư mục `frontend/dist` lên web server và cấu hình mọi đường dẫn trả về `index.html` (ứng dụng 1 trang).
6. Chỉ để thư mục `backend/public` được truy cập từ Internet.
7. Bật lịch sao lưu hằng ngày (mục 9) và lưu bản sao ra ngoài máy chủ.

---

## 17. Lịch sử phát triển
Dự án được làm theo từng giai đoạn, mỗi giai đoạn một commit:

| Giai đoạn | Nội dung |
|---|---|
| GĐ 0 | Đọc tài liệu, liệt kê điểm mâu thuẫn/thiếu, đề xuất ERD và danh sách API |
| GĐ 1 | Cấu trúc dự án, `schema.sql`, `seed.sql`, khung backend (router, PDO, middleware, JSON chuẩn), khung frontend |
| GĐ 2 | Xác thực và quản lý tài khoản (cả hai phân hệ) |
| GĐ 3 | Sản phẩm, danh mục, biến thể, tồn kho; trang chủ, tìm kiếm, lọc, chi tiết sản phẩm |
| GĐ 4 | Giỏ hàng, đặt hàng, theo dõi đơn; quản lý đơn hàng |
| GĐ 5 | Quản lý khách hàng, nhân viên, phân quyền, dashboard thống kê |
| GĐ 6 | Email SMTP, Google Maps, Google Analytics, sao lưu/phục hồi, rà soát bảo mật |
| Kiểm thử | Chạy thực tế trên XAMPP, sửa lỗi lộ file `.env` qua web |

Xem chi tiết: `git log --oneline`
