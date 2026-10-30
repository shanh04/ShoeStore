import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import api from '../../api/client'
import { Alert, useSubmit } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'

const tabs = [
  { to: '/account', label: 'Thông tin tài khoản', end: true },
  { to: '/account/orders', label: 'Đơn hàng của tôi', customerOnly: true },
  { to: '/account/addresses', label: 'Sổ địa chỉ', customerOnly: true },
  { to: '/account/password', label: 'Đổi mật khẩu' },
]

export default function AccountLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const flash = useLocation().state?.flash
  const resend = useSubmit()

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold">Tài khoản của tôi</h1>
      <div className="mt-4 space-y-3">
        <Alert type="success">{flash}</Alert>
        {!user.email_verified_at && (
          <Alert type="warning">
            Email của bạn chưa được xác thực. Vui lòng xác thực trước khi đặt hàng.{' '}
            <button className="font-semibold underline" disabled={resend.loading}
              onClick={() => resend.run(() => api.post('/auth/resend-verification'))}>
              Gửi lại email xác thực
            </button>
            {resend.success && <span className="ml-2">✔ {resend.success}</span>}
          </Alert>
        )}
      </div>
      <div className="mt-6 grid gap-6 md:grid-cols-[220px_1fr]">
        <nav className="flex gap-2 overflow-x-auto md:flex-col">
          {tabs.filter((t) => !t.customerOnly || user.role === 'customer').map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end}
              className={({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-gray-900 text-white' : 'hover:bg-gray-200'}`}>
              {t.label}
            </NavLink>
          ))}
          <button onClick={async () => { await logout(); navigate('/') }}
            className="whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50">
            Đăng xuất
          </button>
        </nav>
        <section className="card p-4 sm:p-6"><Outlet /></section>
      </div>
    </div>
  )
}
