// Gom test case theo TỪNG TRANG (mỗi trang = 1 sheet theo mẫu Template_Testcase_v0.1).
// Mỗi case có level: 'IT' (kiểm thử tích hợp) hoặc 'ST' (kiểm thử hệ thống).
const IT = require('../cases-it-st/01-integration').cases
const ST = require('../cases-it-st/02-system').cases
const X = require('./extra')

const it = (i) => ({ ...IT[i - 1], level: 'IT' })
const st = (i) => ({ ...ST[i - 1], level: 'ST' })
const PRE_CUS = 'Đã bật XAMPP + Vite; tài khoản khách customer@shoestore.vn / password'
const PRE_ADM = 'Đã bật XAMPP + Vite; tài khoản quản trị admin@shoestore.vn, nhân viên staff@shoestore.vn (mật khẩu: password)'

module.exports = [
  { sheetName: 'TrangChu', name: 'Trang chủ', url: '/', pre: 'Đã bật XAMPP + Vite', cases: [...X.TrangChu, st(1), st(2), st(11), st(12)] },
  { sheetName: 'DanhSachSP', name: 'Danh sách sản phẩm', url: '/products', pre: 'Đã bật XAMPP + Vite; CSDL ~350 sản phẩm', cases: [it(2), st(3), ...X.DanhSachSP] },
  { sheetName: 'ChiTietSP', name: 'Chi tiết sản phẩm', url: '/products/:slug', pre: 'Đã bật XAMPP + Vite; sản phẩm có ảnh thật', cases: [it(3), it(16), st(4)] },
  { sheetName: 'GioHang', name: 'Giỏ hàng', url: '/cart', pre: PRE_CUS, cases: [it(4), ...X.GioHang] },
  { sheetName: 'ThanhToan', name: 'Thanh toán / Đặt hàng', url: '/checkout', pre: PRE_CUS + '; có địa chỉ mặc định', cases: [it(5), it(6), st(5)] },
  { sheetName: 'DangNhap', name: 'Đăng nhập', url: '/login', pre: PRE_CUS, cases: X.DangNhap },
  { sheetName: 'DangKy', name: 'Đăng ký & Xác thực email', url: '/register, /verify-email', pre: 'Đã bật XAMPP + Vite; email chưa tồn tại', cases: [it(1), st(7)] },
  { sheetName: 'QuenMatKhau', name: 'Quên & Đặt lại mật khẩu', url: '/forgot-password, /reset-password', pre: 'Khách đã đăng ký và xác thực email', cases: X.QuenMatKhau },
  { sheetName: 'TaiKhoan', name: 'Tài khoản (thông tin, mật khẩu, sổ địa chỉ)', url: '/account', pre: 'Khách đã đăng nhập', cases: X.TaiKhoan },
  { sheetName: 'DonHangCuaToi', name: 'Đơn hàng của tôi', url: '/account/orders', pre: PRE_CUS + '; đã có đơn hàng', cases: [it(10), st(6), ...X.DonHangCuaToi] },
  { sheetName: 'LienHe', name: 'Liên hệ & Trợ lý chat', url: '/contact', pre: 'Đã bật XAMPP + Vite', cases: X.LienHe },
  { sheetName: 'QT_Dashboard', name: 'Quản trị – Đăng nhập & Tổng quan', url: '/admin/login, /admin', pre: PRE_ADM, cases: [it(9), st(8)] },
  { sheetName: 'QT_SanPham', name: 'Quản trị – Sản phẩm & Tồn kho', url: '/admin/products', pre: PRE_ADM, cases: [it(11), it(12), it(13), st(10), ...X.QT_SanPham] },
  { sheetName: 'QT_DanhMuc', name: 'Quản trị – Danh mục & Thuộc tính', url: '/admin/catalog', pre: PRE_ADM, cases: [it(14), ...X.QT_DanhMuc] },
  { sheetName: 'QT_DonHang', name: 'Quản trị – Đơn hàng', url: '/admin/orders', pre: PRE_ADM + '; có đơn của khách', cases: [it(7), it(8), st(9), ...X.QT_DonHang] },
  { sheetName: 'QT_KhachHang', name: 'Quản trị – Khách hàng', url: '/admin/customers', pre: PRE_ADM, cases: [it(15), ...X.QT_KhachHang] },
  { sheetName: 'QT_NhanVien', name: 'Quản trị – Nhân viên & Phân quyền', url: '/admin/staff', pre: PRE_ADM, cases: X.QT_NhanVien },
]
