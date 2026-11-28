import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import ChatWidget from '../components/ChatWidget'
import Logo from '../components/Logo'
import SearchBox from '../components/SearchBox'
import { Icon } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { formatPrice } from '../utils/format'

const env = import.meta.env
const STORE_PHONE = env.VITE_STORE_PHONE || ''
const STORE_EMAIL = env.VITE_STORE_EMAIL || ''
const STORE_ADDRESS = env.VITE_STORE_ADDRESS || ''

// Các trang xác thực: không hiện nút chat AI
const AUTH_PATHS = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email']

// match: hàm xác định link đang active theo pathname + query (?sort=)
const nav = [
  { to: '/', label: 'Trang chủ', match: (l) => l.pathname === '/' },
  { to: '/products', label: 'Tất cả giày', match: (l, sort) => l.pathname === '/products' && !['newest', 'best_selling'].includes(sort) },
  { to: '/products?sort=newest', label: 'Hàng mới', match: (l, sort) => l.pathname === '/products' && sort === 'newest' },
  { to: '/products?sort=best_selling', label: 'Bán chạy', hot: true, match: (l, sort) => l.pathname === '/products' && sort === 'best_selling' },
  { to: '/contact', label: 'Liên hệ', match: (l) => l.pathname === '/contact' },
]

export default function ShopLayout() {
  const { user, isStaff } = useAuth()
  const { cart, count } = useCart()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const sort = new URLSearchParams(location.search).get('sort')

  useEffect(() => setOpen(false), [location.pathname, location.search])

  const threshold = cart?.free_shipping_threshold
  const linkCls = (active) =>
    `flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-display text-xs font-bold uppercase tracking-[0.12em] transition-colors ${active ? 'bg-gray-900 text-white' : 'text-gray-700 hover:text-gray-900'}`

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <header className="sticky top-0 z-40 bg-white/90 shadow-[0_1px_8px_rgba(0,0,0,0.04)] backdrop-blur-xl">
        {/* Thanh thông báo */}
        <div className="bg-gray-900 text-white">
          <div className="container-page flex items-center justify-between gap-4 py-1.5 font-display text-[11px] font-bold uppercase tracking-[0.12em]">
            <p className="flex-1 truncate text-center lg:text-left">
              <span className="mr-1.5">⚡</span>
              {threshold
                ? <>Miễn phí vận chuyển cho đơn từ <span className="text-brand-200">{formatPrice(threshold)}</span> · Giày dép chính hãng</>
                : 'Giày dép chính hãng · Giao hàng toàn quốc'}
            </p>
            {STORE_PHONE && (
              <a href={`tel:${STORE_PHONE.replace(/\s/g, '')}`} className="hidden shrink-0 items-center gap-1 text-gray-300 hover:text-white md:flex">
                <Icon name="call" className="text-sm" /> Hotline {STORE_PHONE}
              </a>
            )}
          </div>
        </div>

        <div className="container-page flex h-[72px] items-center justify-between gap-4 lg:gap-6">
          <div className="flex items-center gap-2">
            <button className="-ml-2 flex p-2 xl:hidden" onClick={() => setOpen(!open)} aria-label="Mở menu">
              <Icon name={open ? 'close' : 'menu'} className="text-2xl" />
            </button>
            <Logo />
          </div>

          <nav className="hidden items-center gap-1 xl:flex">
            {nav.map((n) => (
              <Link key={n.to} to={n.to} className={linkCls(n.match(location, sort))}>
                {n.label}
                {n.hot && <span className="rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] leading-none text-white shadow-[0_0_8px_rgba(233,79,11,0.6)]">Hot</span>}
              </Link>
            ))}
          </nav>

          <SearchBox className="mx-2 hidden max-w-md flex-1 md:block" />

          <div className="flex shrink-0 items-center gap-1">
            {isStaff && (
              <Link to="/admin" className="mr-1 hidden items-center gap-1 rounded-lg bg-brand-50 px-3 py-2 font-display text-[11px] font-bold uppercase tracking-[0.12em] text-brand-700 hover:bg-brand-100 sm:flex">
                <Icon name="dashboard" className="text-base" /> Quản trị
              </Link>
            )}
            <Link to={user ? '/account' : '/login'} className="flex items-center gap-2 rounded-lg p-2 text-gray-900 hover:bg-gray-100" title={user ? 'Tài khoản' : 'Đăng nhập'}>
              {user ? (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-900 font-display text-sm font-bold text-white">
                  {user.full_name.trim().split(' ').pop().charAt(0).toUpperCase()}
                </span>
              ) : <Icon name="person" className="text-2xl" />}
              <span className="hidden font-display text-xs font-bold uppercase tracking-wider lg:inline">
                {user ? user.full_name.split(' ').pop() : 'Đăng nhập'}
              </span>
            </Link>
            {user && (
              <Link to="/cart" className="relative rounded-lg p-2 text-gray-900 hover:bg-gray-100" aria-label="Giỏ hàng">
                <Icon name="shopping_bag" className="text-2xl" />
                {count > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-600 px-1 font-display text-[10px] font-bold text-white">
                    {count}
                  </span>
                )}
              </Link>
            )}
          </div>
        </div>

        {/* Menu mobile */}
        {open && (
          <div className="border-t border-gray-200 bg-white xl:hidden">
            <div className="container-page space-y-1 py-3">
              <SearchBox className="mb-3 md:hidden" />
              {nav.map((n) => (
                <Link key={n.to} to={n.to} className={`${linkCls(n.match(location, sort))} py-2.5`}>
                  {n.label}
                </Link>
              ))}
              {isStaff && <Link to="/admin" className={`${linkCls(false)} py-2.5 text-brand-700`}>Quản trị</Link>}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 bg-gray-100 pt-10 text-gray-900 lg:pt-12">
        <div className="container-page">
          {/* Khối kêu gọi */}
          <div className="mb-10 flex flex-col items-center justify-between gap-6 rounded-[10px] bg-white p-6 shadow-soft lg:flex-row lg:p-10">
            <div className="max-w-xl text-center lg:text-left">
              <p className="eyebrow mb-1">{user ? 'Dành riêng cho bạn' : 'Thành viên ShoeStore'}</p>
              <h3 className="font-display text-2xl font-semibold uppercase tracking-tight">
                {user ? 'Khám phá những mẫu giày mới nhất' : 'Tạo tài khoản để mua sắm nhanh hơn'}
              </h3>
              <p className="mt-1 text-gray-600">
                {user ? 'Hàng mới được cập nhật liên tục, đủ size và nhiều màu sắc.' : 'Lưu sổ địa chỉ, theo dõi đơn hàng và giữ giỏ hàng trên mọi thiết bị.'}
              </p>
            </div>
            <Link to={user ? '/products?sort=newest' : '/register'} className="btn-primary shrink-0 px-8">
              {user ? 'Xem hàng mới' : 'Đăng ký ngay'} <Icon name="arrow_forward" className="text-lg" />
            </Link>
          </div>

          <div className="grid gap-8 pb-10 md:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2 lg:pr-8">
              <Logo className="mb-4" />
              <p className="max-w-sm text-[13px] leading-5 text-gray-600">
                Giày dép chính hãng – đủ size, nhiều màu, giao hàng toàn quốc. Chọn đúng đôi giày cho từng bước chân của bạn.
              </p>
            </div>
            <FooterCol title="Mua sắm" links={[['/products', 'Tất cả sản phẩm'], ['/products?sort=newest', 'Hàng mới về'], ['/products?sort=best_selling', 'Bán chạy nhất']]} />
            <FooterCol title="Hỗ trợ khách hàng" links={[['/account/orders', 'Tra cứu đơn hàng'], ['/account', 'Tài khoản của tôi'], ['/contact', 'Liên hệ cửa hàng']]} />
            <div>
              <h4 className="mb-4 font-display text-xs font-bold uppercase tracking-[0.12em]">Liên hệ</h4>
              <ul className="space-y-2.5 text-[13px] text-gray-600">
                {STORE_PHONE && <li className="flex gap-2"><Icon name="call" className="text-base" />{STORE_PHONE}</li>}
                {STORE_EMAIL && <li className="flex gap-2"><Icon name="mail" className="text-base" /><span className="break-all">{STORE_EMAIL}</span></li>}
                {STORE_ADDRESS && <li className="flex gap-2"><Icon name="location_on" className="text-base" />{STORE_ADDRESS}</li>}
              </ul>
            </div>
          </div>

          <div className="flex flex-col items-center justify-between gap-2 border-t border-gray-200 py-6 text-[11px] font-medium text-gray-500 md:flex-row">
            <p>© {new Date().getFullYear()} ShoeStore – Nhóm 8. Bảo lưu mọi quyền.</p>
            <p>Giày dép chính hãng · Giao hàng toàn quốc</p>
          </div>
        </div>
      </footer>

      {!AUTH_PATHS.includes(location.pathname) && <ChatWidget />}
    </div>
  )
}

function FooterCol({ title, links }) {
  return (
    <div>
      <h4 className="mb-4 font-display text-xs font-bold uppercase tracking-[0.12em]">{title}</h4>
      <ul className="space-y-2.5 text-[13px]">
        {links.map(([to, label]) => (
          <li key={to}><Link to={to} className="text-gray-600 transition-colors hover:text-gray-900">{label}</Link></li>
        ))}
      </ul>
    </div>
  )
}
