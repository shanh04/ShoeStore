import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import api from '../../api/client'
import { Alert, Icon, PageHeader, useSubmit } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'

const tabs = [
  { to: '/account', label: 'Thông tin tài khoản', icon: 'person', end: true },
  { to: '/account/orders', label: 'Đơn hàng của tôi', icon: 'inventory_2', customerOnly: true },
  { to: '/account/addresses', label: 'Sổ địa chỉ', icon: 'home_pin', customerOnly: true },
  { to: '/account/password', label: 'Đổi mật khẩu', icon: 'lock' },
]

export default function AccountLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const flash = useLocation().state?.flash
  const resend = useSubmit()

  return (
    <div className="container-page py-8">
      <PageHeader eyebrow={`Xin chào, ${user.full_name.split(' ').pop()}`} title="Tài khoản của tôi" />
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
      <div className="mt-8 grid gap-6 md:grid-cols-[260px_1fr]">
        <nav className="flex h-fit gap-1 overflow-x-auto rounded-[10px] bg-white p-2 shadow-soft md:flex-col">
          {tabs.filter((t) => !t.customerOnly || user.role === 'customer').map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end}
              className={({ isActive }) => `flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 font-display text-xs font-bold uppercase tracking-[0.1em] transition-colors ${isActive ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'}`}>
              <Icon name={t.icon} className="text-lg" />{t.label}
            </NavLink>
          ))}
          <button onClick={async () => { await logout(); navigate('/') }}
            className="flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-left font-display text-xs font-bold uppercase tracking-[0.1em] text-red-700 hover:bg-red-50 md:mt-2 md:border-t md:border-gray-100 md:pt-3">
            <Icon name="logout" className="text-lg" />Đăng xuất
          </button>
        </nav>
        <section className="card min-w-0 p-5 sm:p-8"><Outlet /></section>
      </div>
    </div>
  )
}
