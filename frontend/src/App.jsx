import { Route, Routes } from 'react-router-dom'
import GuestOnly from './components/GuestOnly'
import RequireRole from './components/RequireRole'
import { useAuth } from './context/AuthContext'
import AdminLayout from './layouts/AdminLayout'
import ShopLayout from './layouts/ShopLayout'
import AccountLayout from './pages/account/AccountLayout'
import AddressesPage from './pages/account/AddressesPage'
import OrdersPage from './pages/account/OrdersPage'
import PasswordPage from './pages/account/PasswordPage'
import ProfilePage from './pages/account/ProfilePage'
import AdminAccountPage from './pages/admin/AdminAccountPage'
import DashboardPage from './pages/admin/DashboardPage'
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage'
import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import ResetPasswordPage from './pages/auth/ResetPasswordPage'
import VerifyEmailPage from './pages/auth/VerifyEmailPage'
import HomePage from './pages/HomePage'
import NotFoundPage from './pages/NotFoundPage'

/** Dashboard chỉ dành cho admin; staff vào /admin sẽ thấy trang tài khoản (GĐ3 đổi thành trang sản phẩm). */
function AdminHome() {
  const { user } = useAuth()
  return user.role === 'admin' ? <DashboardPage /> : <AdminAccountPage />
}

export default function App() {
  return (
    <Routes>
      {/* Phân hệ khách hàng */}
      <Route element={<ShopLayout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<GuestOnly><LoginPage /></GuestOnly>} />
        <Route path="register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
        <Route path="forgot-password" element={<GuestOnly><ForgotPasswordPage /></GuestOnly>} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="verify-email" element={<VerifyEmailPage />} />
        <Route path="account" element={<RequireRole><AccountLayout /></RequireRole>}>
          <Route index element={<ProfilePage />} />
          <Route path="password" element={<PasswordPage />} />
          <Route path="addresses" element={<RequireRole roles={['customer']}><AddressesPage /></RequireRole>} />
          <Route path="orders" element={<RequireRole roles={['customer']}><OrdersPage /></RequireRole>} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Phân hệ quản trị – chỉ admin/staff */}
      <Route path="/admin/login" element={<GuestOnly redirect="/admin"><LoginPage admin /></GuestOnly>} />
      <Route
        path="/admin"
        element={
          <RequireRole roles={['admin', 'staff']} loginPath="/admin/login">
            <AdminLayout />
          </RequireRole>
        }
      >
        <Route index element={<AdminHome />} />
        <Route path="account" element={<AdminAccountPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
