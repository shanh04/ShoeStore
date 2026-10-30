import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { imageUrl } from '../api/client'
import { formatPrice } from '../utils/format'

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
      <form onSubmit={submit}>
        <input type="search" value={q} placeholder="Tìm giày, thương hiệu…" className="input pr-10"
          onChange={(e) => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)} />
        <button className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500" aria-label="Tìm kiếm">
          <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </button>
      </form>
      {open && items.length > 0 && (
        <ul className="absolute z-50 mt-1 w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg">
          {items.map((p) => (
            <li key={p.id}>
              <Link to={`/products/${p.slug}`} onClick={() => { setOpen(false); setQ('') }}
                className="flex items-center gap-3 px-3 py-2 hover:bg-gray-50">
                <img src={imageUrl(p.image)} alt="" className="h-10 w-10 rounded object-cover" />
                <div className="min-w-0 text-sm">
                  <p className="truncate">{p.name}</p>
                  <p className="text-xs text-red-600">{formatPrice(p.sale_price ?? p.base_price)}</p>
                </div>
              </Link>
            </li>
          ))}
          <li>
            <button onClick={submit} className="w-full bg-gray-50 px-3 py-2 text-left text-sm text-brand-600 hover:bg-gray-100">
              Xem tất cả kết quả cho “{q}”
            </button>
          </li>
        </ul>
      )}
    </div>
  )
}
