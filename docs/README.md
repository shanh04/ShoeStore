# Hướng dẫn cài đặt ShoeStore trên XAMPP

## 1. Yêu cầu
- XAMPP có PHP ≥ 8.1 (khuyến nghị 8.2) và MySQL/MariaDB, đã bật module `mod_rewrite` (mặc định XAMPP đã bật).
- Node.js ≥ 18.

## 2. Đặt mã nguồn vào htdocs
Cách 1 – tạo liên kết (giữ code ở chỗ cũ), mở **cmd với quyền Administrator**:
```cmd
mklink /J C:\xampp\htdocs\shoestore C:\Users\ADMIN\Desktop\SportSell
```
Cách 2 – copy cả thư mục dự án vào `C:\xampp\htdocs\shoestore`.

## 3. Tạo cơ sở dữ liệu
1. Mở XAMPP Control Panel, Start **Apache** và **MySQL**.
2. Vào http://localhost/phpmyadmin → tab **Import** → chọn `database/schema.sql` → Import.
   (File này tự tạo database `shoestore`, **xóa database cũ nếu có**.)
3. Import tiếp `database/seed.sql`.

Hoặc bằng dòng lệnh:
```cmd
C:\xampp\mysql\bin\mysql -u root < database\schema.sql
C:\xampp\mysql\bin\mysql -u root < database\seed.sql
```
Muốn sinh lại dữ liệu mẫu: `node database/generate-seed.js database/seed.sql`.

## 4. Cấu hình backend
```cmd
copy backend\.env.example backend\.env
```
Sửa `DB_USER`, `DB_PASS` nếu MySQL của bạn có mật khẩu.
Kiểm tra: mở http://localhost/shoestore/backend/public/api/health → phải thấy `"success": true`.

## 5. Chạy frontend
```cmd
cd frontend
copy .env.example .env
npm install
npm run dev
```
Mở http://localhost:5173

## 6. Tài khoản mẫu (mật khẩu đều là `password`)
| Vai trò | Email |
|---|---|
| Quản trị viên | admin@shoestore.vn |
| Nhân viên | staff@shoestore.vn, staff2@shoestore.vn |
| Khách hàng | customer@shoestore.vn, binh@example.com, cuc@example.com |

## 7. URL
| Thành phần | URL |
|---|---|
| Website | http://localhost:5173 |
| Trang quản trị | http://localhost:5173/admin |
| API | http://localhost/shoestore/backend/public/api |
| phpMyAdmin | http://localhost/phpmyadmin |

## 8. Lỗi thường gặp
- **404 với mọi API** → kiểm tra `mod_rewrite` đã bật và `AllowOverride All` cho thư mục htdocs trong `httpd.conf`.
- **CORS error** → thêm origin của frontend vào `CORS_ALLOWED_ORIGINS` trong `backend/.env`.
- **401 dù đã đăng nhập** → Apache bỏ header Authorization; file `backend/public/.htaccess` đã xử lý, đảm bảo `.htaccess` được đọc (AllowOverride All).
