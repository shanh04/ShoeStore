# ShoeStore – Website cửa hàng giày dép (Nhóm 8)

ReactJS (Vite + Tailwind) · PHP 8 thuần (REST API, PDO) · MySQL (XAMPP)

**Hướng dẫn cài đặt, cấu hình, tài khoản mẫu, danh sách API, bảo mật, sao lưu: [docs/README.md](docs/README.md)**

## Chạy nhanh
```cmd
mklink /J C:\xampp\htdocs\shoestore %CD%
scripts\reset-db.bat
copy backend\.env.example backend\.env
cd frontend && copy .env.example .env && npm install && npm run dev
```
Website: http://localhost:5173 · Quản trị: http://localhost:5173/admin · Tài khoản `admin@shoestore.vn` / `password`

| Thư mục     | Nội dung |
|-------------|----------|
| `frontend/` | React – khu khách hàng và khu quản trị `/admin` |
| `backend/`  | API PHP, entry point `public/index.php` |
| `database/` | `schema.sql`, `seed.sql`, script sinh dữ liệu mẫu, migrations |
| `scripts/`  | Sao lưu / phục hồi / nạp lại CSDL |
| `docs/`     | Tài liệu gốc + hướng dẫn |
