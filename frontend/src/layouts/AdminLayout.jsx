import { Suspense, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import Spinner from '../components/Spinner'
import { useAuth } from '../context/AuthContext'

// adminOnly: chỉ hiển thị với admin (server vẫn kiểm tra lại quyền)
const menu = [
  { to: '/admin', label: 'Tổng quan', end: true, adminOnly: true },
  { to: '/admin/products', label: 'Sản phẩm' },
  { to: '/admin/catalog', label: 'Danh mục & thuộc tính' },
  { to: '/admin/orders', label: 'Đơn hàng' },
  { to: '/admin/customers', label: 'Khách hàng' },
  { to: '/admin/staff', label: 'Nhân viên & phân quyền', adminOnly: true },
  { to: '/admin/account', label: 'Tài khoản của tôi' },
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
    <div className="flex min-h-screen bg-gray-100">
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 transform bg-gray-900 text-gray-300 transition md:static md:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <Link to="/" className="block px-6 py-5 text-xl font-extrabold text-white">
          Shoe<span className="text-brand-500">Store</span> <span className="text-xs font-normal text-gray-400">Admin</span>
        </Link>
        <nav className="space-y-1 px-3" onClick={() => setOpen(false)}>
          {items.map((m) => (
            <NavLink
              key={m.to}
              to={m.to}
              end={m.end}
              className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-gray-800 text-white' : 'hover:bg-gray-800 hover:text-white'}`}
            >
              {m.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center gap-4 border-b border-gray-200 bg-white px-4">
          <button className="md:hidden" onClick={() => setOpen(true)} aria-label="Mở menu">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <div className="ml-auto flex items-center gap-4 text-sm">
            <span>
              {user?.full_name} <span className="rounded bg-gray-100 px-2 py-0.5 text-xs">{user?.role_name}</span>
            </span>
            <button onClick={doLogout} className="btn-outline">Đăng xuất</button>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6">
          <Suspense fallback={<Spinner full />}><Outlet /></Suspense>
        </main>
      </div>
    </div>
  )
}
