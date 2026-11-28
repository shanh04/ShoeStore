import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../api/client'
import Pagination from '../components/Pagination'
import ProductCard from '../components/ProductCard'
import Spinner from '../components/Spinner'
import { Alert, Icon, PageHeader } from '../components/ui'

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

  const chip = (active) => (active ? 'chip-active' : 'chip')
  const groupTitle = 'mb-3 font-display text-[11px] font-bold uppercase tracking-[0.14em] text-gray-900'

  const filterPanel = filters && (
    <div className="space-y-6">
      <div>
        <h3 className={groupTitle}>Loại giày</h3>
        <div className="flex flex-wrap gap-2">
          {filters.categories.map((c) => (
            <button key={c.id} className={chip(listOf('categories').includes(c.slug))} onClick={() => toggle('categories', c.slug)}>{c.name}</button>
          ))}
        </div>
      </div>
      <div>
        <h3 className={groupTitle}>Size (EU)</h3>
        <div className="grid grid-cols-5 gap-1.5">
          {filters.sizes.map((s) => (
            <button key={s.id} className={`${chip(listOf('sizes').includes(s.value))} h-11 px-0 text-sm tracking-normal`} onClick={() => toggle('sizes', s.value)}>{s.value}</button>
          ))}
        </div>
      </div>
      <div>
        <h3 className={groupTitle}>Màu sắc</h3>
        <div className="flex flex-wrap gap-2">
          {filters.colors.map((c) => {
            const active = listOf('colors').includes(String(c.id))
            return (
              <button key={c.id} title={c.name} onClick={() => toggle('colors', String(c.id))}
                className={`flex items-center gap-2 rounded-lg border bg-white px-2.5 py-1.5 text-[13px] transition-colors ${active ? 'border-gray-900 ring-1 ring-gray-900' : 'border-gray-900/10 hover:border-gray-900'}`}>
                <span className="h-3.5 w-3.5 rounded-full ring-1 ring-gray-900/15" style={{ background: c.hex_code }} />{c.name}
              </button>
            )
          })}
        </div>
      </div>
      <div>
        <h3 className={groupTitle}>Khoảng giá</h3>
        <div className="space-y-2">
          {PRICE_PRESETS.map(([min, max, label]) => {
            const active = (params.get('min_price') || '') === min && (params.get('max_price') || '') === max
            return (
              <label key={label} className="flex cursor-pointer items-center gap-2.5 text-sm">
                <input type="radio" name="price" checked={active} onChange={() => update({ min_price: min, max_price: max })} />{label}
              </label>
            )
          })}
        </div>
        <PriceRange params={params} onApply={(min, max) => update({ min_price: min, max_price: max })} />
      </div>
      <div>
        <h3 className={groupTitle}>Thương hiệu</h3>
        <div className="space-y-2">
          {filters.brands.map((b) => (
            <label key={b.id} className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input type="checkbox" checked={listOf('brands').includes(b.slug)} onChange={() => toggle('brands', b.slug)} />{b.name}
            </label>
          ))}
        </div>
      </div>
      {activeCount > 0 && (
        <button className="btn-outline w-full" onClick={() => setParams(params.get('q') ? { q: params.get('q') } : {})}>
          <Icon name="filter_alt_off" className="text-base" /> Xóa bộ lọc
        </button>
      )}
    </div>
  )

  return (
    <div className="container-page py-8">
      <PageHeader
        eyebrow={result ? `${result.meta.total} sản phẩm` : 'Cửa hàng'}
        title={params.get('q') ? `Kết quả cho “${params.get('q')}”` : 'Tất cả sản phẩm'}
      >
        <div className="flex items-center gap-2">
          <button className="btn-outline lg:hidden" onClick={() => setShowFilter(true)}>
            <Icon name="tune" className="text-base" /> Bộ lọc {activeCount > 0 && `(${activeCount})`}
          </button>
          <div className="relative">
            <select className="appearance-none rounded-lg bg-sand py-2.5 pl-3 pr-9 font-display text-[11px] font-bold uppercase tracking-[0.12em] text-gray-900 outline-none focus:ring-1 focus:ring-gray-900"
              value={params.get('sort') || 'newest'} onChange={(e) => update({ sort: e.target.value })} aria-label="Sắp xếp">
              {SORTS.map(([v, l]) => <option key={v} value={v}>Sắp xếp: {l}</option>)}
            </select>
            <Icon name="expand_more" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-base" />
          </div>
        </div>
      </PageHeader>

      <div className="mt-8 grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="hidden h-fit rounded-[10px] bg-white p-5 shadow-soft lg:sticky lg:top-32 lg:block">{filterPanel}</aside>

        {/* Bộ lọc dạng ngăn kéo trên mobile/tablet */}
        {showFilter && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="flex-1 bg-gray-900/60 backdrop-blur-sm" onClick={() => setShowFilter(false)} />
            <div className="h-full w-80 max-w-[85%] overflow-y-auto bg-white/95 p-5 shadow-[-10px_0_40px_rgba(18,18,18,0.12)] backdrop-blur-xl">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="font-display text-xl font-bold uppercase">Bộ lọc</h2>
                <button onClick={() => setShowFilter(false)} className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-200 hover:bg-gray-900 hover:text-white" aria-label="Đóng">
                  <Icon name="close" className="text-lg" />
                </button>
              </div>
              {filterPanel}
            </div>
          </div>
        )}

        <div>
          <Alert>{error}</Alert>
          {!result && !error && <Spinner full />}
          {result && result.data.length === 0 && (
            <div className="flex flex-col items-center gap-3 rounded-[10px] bg-white py-16 text-center shadow-soft">
              <Icon name="search_off" className="text-5xl text-gray-300" />
              <p className="text-gray-600">Không tìm thấy sản phẩm phù hợp. Hãy thử bỏ bớt bộ lọc.</p>
            </div>
          )}
          {result && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3">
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
      <input className="input min-h-10 px-3 text-sm" type="number" min="0" step="10000" placeholder="Từ" value={min} onChange={(e) => setMin(e.target.value)} />
      <span className="text-gray-400">–</span>
      <input className="input min-h-10 px-3 text-sm" type="number" min="0" step="10000" placeholder="Đến" value={max} onChange={(e) => setMax(e.target.value)} />
      <button className="btn-primary min-h-10 px-3">OK</button>
    </form>
  )
}
