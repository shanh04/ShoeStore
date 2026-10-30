import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../api/client'
import Pagination from '../components/Pagination'
import ProductCard from '../components/ProductCard'
import Spinner from '../components/Spinner'
import { Alert } from '../components/ui'

const SORTS = [
  ['newest', 'Mới nhất'],
  ['best_selling', 'Bán chạy'],
  ['price_asc', 'Giá tăng dần'],
  ['price_desc', 'Giá giảm dần'],
  ['name', 'Tên A–Z'],
]
const PRICE_PRESETS = [
  ['', '500000', 'Dưới 500.000đ'],
  ['500000', '1000000', '500.000đ – 1 triệu'],
  ['1000000', '2000000', '1 – 2 triệu'],
  ['2000000', '3000000', '2 – 3 triệu'],
  ['3000000', '', 'Trên 3 triệu'],
]

/** Bộ lọc lưu trên URL -> có thể chia sẻ link / bấm Back không mất lọc. */
export default function ProductListPage() {
  const [params, setParams] = useSearchParams()
  const [filters, setFilters] = useState(null)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [showFilter, setShowFilter] = useState(false)

  const listOf = (k) => (params.get(k) ? params.get(k).split(',') : [])
  const queryKey = params.toString()

  useEffect(() => {
    api.get('/filters').then((r) => setFilters(r.data)).catch(() => {})
  }, [])

  useEffect(() => {
    setResult(null)
    api.get('/products', { params: { ...Object.fromEntries(params), per_page: 12 } })
      .then((r) => { setResult(r); setError('') })
      .catch((e) => setError(e.message))
    window.scrollTo({ top: 0, behavior: 'smooth' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey])

  /** Cập nhật 1 tham số, luôn quay lại trang 1. */
  const update = (changes) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([k, v]) => (v === '' || v == null || (Array.isArray(v) && !v.length) ? next.delete(k) : next.set(k, Array.isArray(v) ? v.join(',') : v)))
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }
  const toggle = (k, v) => {
    const cur = listOf(k)
    update({ [k]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] })
  }

  const activeCount = useMemo(
    () => ['categories', 'brands', 'sizes', 'colors'].reduce((n, k) => n + listOf(k).length, 0) + (params.get('min_price') || params.get('max_price') ? 1 : 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryKey],
  )

  const chip = (active) => `rounded-lg border px-3 py-1.5 text-sm ${active ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300 bg-white hover:border-gray-900'}`

  const filterPanel = filters && (
    <div className="space-y-6">
      <div>
        <h3 className="mb-2 font-semibold">Loại giày</h3>
        <div className="flex flex-wrap gap-2">
          {filters.categories.map((c) => (
            <button key={c.id} className={chip(listOf('categories').includes(c.slug))} onClick={() => toggle('categories', c.slug)}>{c.name}</button>
          ))}
        </div>
      </div>
      <div>
        <h3 className="mb-2 font-semibold">Size</h3>
        <div className="grid grid-cols-5 gap-2">
          {filters.sizes.map((s) => (
            <button key={s.id} className={chip(listOf('sizes').includes(s.value))} onClick={() => toggle('sizes', s.value)}>{s.value}</button>
          ))}
        </div>
      </div>
      <div>
        <h3 className="mb-2 font-semibold">Màu sắc</h3>
        <div className="flex flex-wrap gap-2">
          {filters.colors.map((c) => {
            const active = listOf('colors').includes(String(c.id))
            return (
              <button key={c.id} title={c.name} onClick={() => toggle('colors', String(c.id))}
                className={`flex items-center gap-2 rounded-lg border px-2 py-1 text-sm ${active ? 'border-gray-900 ring-1 ring-gray-900' : 'border-gray-300'}`}>
                <span className="h-4 w-4 rounded-full border border-gray-300" style={{ background: c.hex_code }} />{c.name}
              </button>
            )
          })}
        </div>
      </div>
      <div>
        <h3 className="mb-2 font-semibold">Khoảng giá</h3>
        <div className="space-y-1">
          {PRICE_PRESETS.map(([min, max, label]) => {
            const active = (params.get('min_price') || '') === min && (params.get('max_price') || '') === max
            return (
              <label key={label} className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="radio" name="price" checked={active} onChange={() => update({ min_price: min, max_price: max })} />{label}
              </label>
            )
          })}
        </div>
        <PriceRange params={params} onApply={(min, max) => update({ min_price: min, max_price: max })} />
      </div>
      <div>
        <h3 className="mb-2 font-semibold">Thương hiệu</h3>
        <div className="space-y-1">
          {filters.brands.map((b) => (
            <label key={b.id} className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={listOf('brands').includes(b.slug)} onChange={() => toggle('brands', b.slug)} />{b.name}
            </label>
          ))}
        </div>
      </div>
      {activeCount > 0 && (
        <button className="btn-outline w-full" onClick={() => setParams(params.get('q') ? { q: params.get('q') } : {})}>Xóa bộ lọc</button>
      )}
    </div>
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{params.get('q') ? `Kết quả cho “${params.get('q')}”` : 'Tất cả sản phẩm'}</h1>
          {result && <p className="text-sm text-gray-500">{result.meta.total} sản phẩm</p>}
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-outline lg:hidden" onClick={() => setShowFilter(true)}>Bộ lọc {activeCount > 0 && `(${activeCount})`}</button>
          <select className="input w-auto" value={params.get('sort') || 'newest'} onChange={(e) => update({ sort: e.target.value })}>
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block">{filterPanel}</aside>

        {/* Bộ lọc dạng ngăn kéo trên mobile/tablet */}
        {showFilter && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="flex-1 bg-black/40" onClick={() => setShowFilter(false)} />
            <div className="h-full w-80 max-w-[85%] overflow-y-auto bg-white p-4">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold">Bộ lọc</h2>
                <button onClick={() => setShowFilter(false)} className="text-2xl leading-none" aria-label="Đóng">×</button>
              </div>
              {filterPanel}
            </div>
          </div>
        )}

        <div>
          <Alert>{error}</Alert>
          {!result && !error && <Spinner full />}
          {result && result.data.length === 0 && (
            <p className="py-16 text-center text-gray-500">Không tìm thấy sản phẩm phù hợp. Hãy thử bỏ bớt bộ lọc.</p>
          )}
          {result && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
                {result.data.map((p) => <ProductCard key={p.id} p={p} />)}
              </div>
              <Pagination meta={result.meta} onChange={(page) => update({ page })} />
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function PriceRange({ params, onApply }) {
  const [min, setMin] = useState(params.get('min_price') || '')
  const [max, setMax] = useState(params.get('max_price') || '')
  return (
    <form className="mt-3 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); onApply(min, max) }}>
      <input className="input" type="number" min="0" step="10000" placeholder="Từ" value={min} onChange={(e) => setMin(e.target.value)} />
      <span>–</span>
      <input className="input" type="number" min="0" step="10000" placeholder="Đến" value={max} onChange={(e) => setMax(e.target.value)} />
      <button className="btn-outline px-3">OK</button>
    </form>
  )
}
