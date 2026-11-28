import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { imageUrl } from '../api/client'
import { formatPrice } from '../utils/format'
import { Icon } from './ui'

/** Ô tìm kiếm có gợi ý (debounce 300ms). Enter -> trang danh sách với ?q= */
export default function SearchBox({ className = '' }) {
  const [q, setQ] = useState('')
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const boxRef = useRef(null)

  useEffect(() => {
    if (q.trim().length < 2) return setItems([])
    const t = setTimeout(() => {
      api.get('/products/suggest', { params: { q: q.trim() } }).then((r) => setItems(r.data)).catch(() => setItems([]))
    }, 300)
    return () => clearTimeout(t)
  }, [q])

  useEffect(() => {
    const close = (e) => !boxRef.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const submit = (e) => {
    e.preventDefault()
    setOpen(false)
    navigate(`/products?q=${encodeURIComponent(q.trim())}`)
  }

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      <form onSubmit={submit} className="relative flex items-center">
        <button className="absolute left-3 flex text-gray-600 hover:text-gray-900" aria-label="Tìm kiếm">
          <Icon name="search" className="text-xl" />
        </button>
        <input type="search" value={q} placeholder="Tìm theo tên giày, thương hiệu…"
          className="w-full rounded-lg bg-gray-100 py-2.5 pl-10 pr-4 text-[13px] text-gray-900 outline-none transition placeholder:text-gray-600 focus:bg-white focus:ring-1 focus:ring-gray-900"
          onChange={(e) => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)} />
      </form>
      {open && items.length > 0 && (
        <ul className="absolute z-50 mt-2 w-full overflow-hidden rounded-[10px] border border-gray-900/[0.06] bg-white/95 shadow-lift backdrop-blur-xl">
          {items.map((p) => (
            <li key={p.id}>
              <Link to={`/products/${p.slug}`} onClick={() => { setOpen(false); setQ('') }}
                className="flex items-center gap-3 px-3 py-2 hover:bg-gray-100">
                <img src={imageUrl(p.image)} alt="" className="h-11 w-11 rounded-lg bg-gray-100 object-cover" />
                <div className="min-w-0 text-sm">
                  <p className="truncate font-display font-semibold uppercase tracking-tight">{p.name}</p>
                  <p className="font-display text-xs font-semibold text-gray-600">{formatPrice(p.sale_price ?? p.base_price)}</p>
                </div>
              </Link>
            </li>
          ))}
          <li>
            <button onClick={submit} className="flex w-full items-center justify-between bg-gray-100 px-3 py-2.5 text-left font-display text-xs font-bold uppercase tracking-wider text-gray-900 hover:bg-gray-900 hover:text-white">
              <span className="truncate">Xem tất cả kết quả cho “{q}”</span>
              <Icon name="arrow_forward" className="text-base" />
            </button>
          </li>
        </ul>
      )}
    </div>
  )
}
