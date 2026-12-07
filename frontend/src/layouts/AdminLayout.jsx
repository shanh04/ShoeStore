import { Suspense, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import Spinner from '../components/Spinner'
import { Icon } from '../components/ui'
import { useAuth } from '../context/AuthContext'

// adminOnly: chỉ hiển thị với admin (server vẫn kiểm tra lại quyền)
const menu = [
  { to: '/admin', label: 'Tổng quan', icon: 'monitoring', end: true, adminOnly: true },
  { to: '/admin/products', label: 'Sản phẩm', icon: 'steps' },
  { to: '/admin/catalog', label: 'Danh mục & thuộc tính', icon: 'category' },
  { to: '/admin/orders', label: 'Đơn hàng', icon: 'receipt_long' },
  { to: '/admin/customers', label: 'Khách hàng', icon: 'group' },
  { to: '/admin/staff', label: 'Nhân viên & phân quyền', icon: 'badge', adminOnly: true },
  { to: '/admin/account', label: 'Tài khoản của tôi', icon: 'manage_accounts' },
]

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const items = menu.filter((m) => !m.adminOnly || user?.role === 'admin')

  const doLogout = async () => {
    await logout()
    navigate('/admin/login')
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 transform flex-col bg-gray-900 text-gray-300 transition md:sticky md:top-0 md:h-screen md:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="px-6 py-6">
          <Logo light to="/admin" suffix="Admin" />
        </div>
        <p className="px-6 pb-2 font-display text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500">Quản lý cửa hàng</p>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3" onClick={() => setOpen(false)}>
          {items.map((m) => (
            <NavLink
              key={m.to}
              to={m.to}
              end={m.end}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-lg px-3 py-2.5 font-display text-[14px] font-medium tracking-[-0.005em] transition-colors ${isActive ? 'bg-white/10 text-white' : 'hover:bg-white/5 hover:text-white'}`}
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute inset-y-2 left-0 w-1 rounded-r bg-brand-500" />}
                  <Icon name={m.icon} className={`text-xl ${isActive ? 'text-brand-500' : 'text-gray-500 group-hover:text-gray-300'}`} />
                  {m.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/10 p-3">
          <Link to="/" className="flex items-center gap-3 rounded-lg px-3 py-2.5 font-display text-[14px] font-medium tracking-[-0.005em] hover:bg-white/5 hover:text-white">
            <Icon name="storefront" className="text-xl text-gray-500" /> Xem cửa hàng
          </Link>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-gray-900/60 backdrop-blur-sm md:hidden" onClick={() => setOpen(false)} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-gray-900/[0.06] bg-white/90 px-4 backdrop-blur-xl md:px-8">
          <button className="flex md:hidden" onClick={() => setOpen(true)} aria-label="Mở menu">
            <Icon name="menu" className="text-2xl" />
          </button>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-900 font-display text-sm font-bold text-white">
              {user?.full_name?.trim().split(' ').pop().charAt(0).toUpperCase()}
            </span>
            <span className="hidden leading-tight sm:block">
              <span className="block font-semibold">{user?.full_name}</span>
              <span className="font-display text-[11px] font-semibold uppercase tracking-[0.06em] text-brand-600">{user?.role_name}</span>
            </span>
            <button onClick={doLogout} className="btn-outline ml-2 min-h-9 px-3 text-[11px]">
              <Icon name="logout" className="text-base" /><span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-8">
          <Suspense fallback={<Spinner full />}><Outlet /></Suspense>
        </main>
      </div>
    </div>
  )
}
