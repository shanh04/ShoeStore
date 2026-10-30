import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import SearchBox from '../components/SearchBox'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'

const nav = [
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/products', label: 'Sản phẩm' },
  { to: '/contact', label: 'Liên hệ' },
]

export default function ShopLayout() {
  const { user, isStaff } = useAuth()
  const { count } = useCart()
  const [open, setOpen] = useState(false)
  const linkCls = ({ isActive }) => `py-2 text-sm font-medium ${isActive ? 'text-brand-600' : 'text-gray-700 hover:text-gray-900'}`

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4">
          <button className="md:hidden" onClick={() => setOpen(!open)} aria-label="Mở menu">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <Link to="/" className="text-xl font-extrabold tracking-tight">
            Shoe<span className="text-brand-500">Store</span>
          </Link>
          <nav className="hidden gap-6 md:flex">
            {nav.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={linkCls}>{n.label}</NavLink>)}
          </nav>
          <SearchBox className="hidden max-w-sm flex-1 md:block" />
          <div className="ml-auto flex items-center gap-4 text-sm">
            {isStaff && <Link to="/admin" className="hidden font-medium text-brand-600 sm:inline">Quản trị</Link>}
            {user ? (
              <Link to="/account" className="font-medium">Xin chào, {user.full_name.split(' ').pop()}</Link>
            ) : (
              <Link to="/login" className="font-medium">Đăng nhập</Link>
            )}
            <Link to="/cart" className="relative font-medium">
              Giỏ hàng
              {count > 0 && <span className="absolute -right-4 -top-2 rounded-full bg-brand-500 px-1.5 text-xs text-white">{count}</span>}
            </Link>
          </div>
        </div>
        {open && (
          <nav className="flex flex-col border-t border-gray-100 px-4 py-2 md:hidden">
            <SearchBox className="my-2" />
            {nav.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={linkCls} onClick={() => setOpen(false)}>{n.label}</NavLink>)}
          </nav>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-12 bg-gray-900 text-gray-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-3">
          <div>
            <p className="text-lg font-bold text-white">ShoeStore</p>
            <p className="mt-2 text-sm">Giày dép chính hãng – đủ size 36–45, giao hàng toàn quốc.</p>
          </div>
          <div className="text-sm">
            <p className="font-semibold text-white">Hỗ trợ</p>
            <ul className="mt-2 space-y-1">
              <li><Link to="/contact">Liên hệ</Link></li>
              <li><Link to="/account/orders">Tra cứu đơn hàng</Link></li>
            </ul>
          </div>
          <div className="text-sm">
            <p className="font-semibold text-white">Liên hệ</p>
            <p className="mt-2">Hotline: 1900 1234</p>
            <p>Email: hotro@shoestore.vn</p>
          </div>
        </div>
        <p className="border-t border-gray-800 py-4 text-center text-xs">© 2026 ShoeStore – Nhóm 8</p>
      </footer>
    </div>
  )
}
