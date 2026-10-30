import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api, { imageUrl } from '../api/client'
import ProductCard, { PriceTag } from '../components/ProductCard'
import Spinner from '../components/Spinner'
import { Alert } from '../components/ui'
import { useCart } from '../context/CartContext'

export default function ProductDetailPage() {
  const { slug } = useParams()
  const [p, setP] = useState(null)
  const [error, setError] = useState('')
  const [colorId, setColorId] = useState(null)
  const [sizeId, setSizeId] = useState(null)
  const [qty, setQty] = useState(1)
  const [imgIdx, setImgIdx] = useState(0)
  const [zoom, setZoom] = useState(false)
  const [tab, setTab] = useState('desc')
  const [notice, setNotice] = useState({ type: 'info', text: '' })
  const [adding, setAdding] = useState(false)
  const { add, canShop, MAX_QTY } = useCart()

  useEffect(() => {
    setP(null); setError(''); setSizeId(null); setQty(1); setImgIdx(0); setNotice({ text: '' })
    api.get(`/products/${slug}`)
      .then((r) => {
        setP(r.data)
        // Mặc định chọn màu đầu tiên còn hàng
        const first = r.data.variants.find((v) => v.stock > 0) || r.data.variants[0]
        setColorId(first?.color_id ?? null)
      })
      .catch((e) => setError(e.message))
  }, [slug])

  const colors = useMemo(() => {
    const m = new Map()
    p?.variants.forEach((v) => {
      const c = m.get(v.color_id) || { id: v.color_id, name: v.color_name, hex: v.hex_code, stock: 0 }
      c.stock += v.stock
      m.set(v.color_id, c)
    })
    return [...m.values()]
  }, [p])

  // Size theo màu đang chọn, kèm tồn kho tức thì
  const sizes = useMemo(() => (p ? p.variants.filter((v) => v.color_id === colorId) : []), [p, colorId])
  const variant = sizes.find((v) => v.size_id === sizeId)

  // Ảnh của màu đang chọn trước, ảnh chung sau
  const images = useMemo(() => {
    if (!p) return []
    const own = p.images.filter((i) => i.color_id === colorId)
    const common = p.images.filter((i) => i.color_id === null)
    const list = [...own, ...common]
    return list.length ? list : p.images
  }, [p, colorId])

  if (error) return <div className="mx-auto max-w-7xl px-4 py-12"><Alert>{error}</Alert><Link to="/products" className="btn-outline mt-4">← Xem sản phẩm khác</Link></div>
  if (!p) return <Spinner full />

  const chooseColor = (id) => { setColorId(id); setSizeId(null); setImgIdx(0); setQty(1) }
  const addToCart = async () => {
    if (!canShop) return setNotice({ type: 'warning', text: 'Tài khoản quản trị/nhân viên không thể mua hàng.' })
    if (!variant) return setNotice({ type: 'warning', text: 'Vui lòng chọn size' })
    setAdding(true)
    try {
      await add(variant.id, qty)
      setNotice({ type: 'success', text: 'Đã thêm vào giỏ hàng!' })
    } catch (e) {
      setNotice({ type: 'error', text: e.message })
    } finally {
      setAdding(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <nav className="mb-4 text-sm text-gray-500">
        <Link to="/" className="hover:underline">Trang chủ</Link> / <Link to={`/products?categories=${p.category_slug}`} className="hover:underline">{p.category_name}</Link> / <span className="text-gray-900">{p.name}</span>
      </nav>

      <div className="grid gap-8 md:grid-cols-2">
        {/* Album ảnh */}
        <div>
          <button className="block aspect-square w-full overflow-hidden rounded-xl bg-gray-100" onClick={() => setZoom(true)} aria-label="Phóng to ảnh">
            <img src={imageUrl(images[imgIdx]?.path)} alt={p.name} className="h-full w-full object-cover" />
          </button>
          {images.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2">
              {images.map((im, k) => (
                <button key={im.id} onClick={() => setImgIdx(k)}
                  className={`aspect-square overflow-hidden rounded-lg border-2 ${k === imgIdx ? 'border-gray-900' : 'border-transparent'}`}>
                  <img src={imageUrl(im.path)} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Thông tin & chọn biến thể */}
        <div className="space-y-5">
          <div>
            <p className="text-sm uppercase tracking-wide text-gray-500">{p.brand_name}</p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{p.name}</h1>
            <p className="mt-1 text-xs text-gray-500">Mã: {p.sku} · Đã bán {p.sold_count}</p>
          </div>
          <PriceTag base={p.base_price} sale={variant?.price_override ?? p.sale_price} className="text-2xl" />

          <div>
            <p className="mb-2 text-sm font-medium">Màu sắc: <span className="font-normal">{colors.find((c) => c.id === colorId)?.name}</span></p>
            <div className="flex flex-wrap gap-2">
              {colors.map((c) => (
                <button key={c.id} onClick={() => chooseColor(c.id)} title={c.name}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${c.id === colorId ? 'border-gray-900 ring-1 ring-gray-900' : 'border-gray-300'} ${c.stock === 0 ? 'opacity-50' : ''}`}>
                  <span className="h-4 w-4 rounded-full border border-gray-300" style={{ background: c.hex }} />{c.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-medium">Kích cỡ</p>
              <button className="text-sm text-brand-600 hover:underline" onClick={() => setTab('size')}>Hướng dẫn chọn size</button>
            </div>
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
              {sizes.map((v) => (
                <button key={v.id} disabled={v.stock === 0} onClick={() => { setSizeId(v.size_id); setQty(1); setNotice({ text: '' }) }}
                  className={`rounded-lg border py-2 text-sm ${v.size_id === sizeId ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300 hover:border-gray-900'} disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400 disabled:line-through`}>
                  {v.size}
                </button>
              ))}
            </div>
            <p className="mt-2 text-sm">
              {variant ? (
                variant.stock > 5 ? <span className="text-green-700">✔ Còn hàng</span>
                  : <span className="text-orange-600">Chỉ còn {variant.stock} sản phẩm</span>
              ) : sizes.every((v) => v.stock === 0) ? <span className="text-red-600">Màu này đã hết hàng</span>
                : <span className="text-gray-500">Chọn size để kiểm tra tồn kho</span>}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center rounded-lg border border-gray-300">
              <button className="px-3 py-2" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Giảm">−</button>
              <span className="w-10 text-center">{qty}</span>
              <button className="px-3 py-2" onClick={() => setQty(Math.min(variant?.stock || 1, MAX_QTY, qty + 1))} aria-label="Tăng">+</button>
            </div>
            <button className="btn-accent flex-1 py-3" disabled={p.total_stock === 0 || adding} onClick={addToCart}>
              {p.total_stock === 0 ? 'Hết hàng' : 'Thêm vào giỏ hàng'}
            </button>
          </div>
          {notice.text && <Alert type={notice.type}>{notice.text}{notice.type === 'success' && <Link to="/cart" className="ml-2 font-semibold underline">Xem giỏ hàng</Link>}</Alert>}

          {p.material && <p className="text-sm"><span className="font-medium">Chất liệu:</span> {p.material}</p>}
        </div>
      </div>

      {/* Mô tả / hướng dẫn size */}
      <section className="mt-10">
        <div className="flex gap-6 border-b border-gray-200">
          {[['desc', 'Mô tả sản phẩm'], ['size', 'Hướng dẫn chọn size']].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 py-2 text-sm font-medium ${tab === k ? 'border-gray-900' : 'border-transparent text-gray-500'}`}>{l}</button>
          ))}
        </div>
        <div className="whitespace-pre-line py-4 text-sm leading-relaxed text-gray-700">
          {tab === 'desc' ? (p.description || 'Đang cập nhật.') : (p.size_guide || 'Đang cập nhật.')}
        </div>
      </section>

      {p.related?.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-4 text-xl font-bold">Sản phẩm tương tự</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            {p.related.map((r) => <ProductCard key={r.id} p={r} />)}
          </div>
        </section>
      )}

      {zoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={() => setZoom(false)}>
          <img src={imageUrl(images[imgIdx]?.path)} alt={p.name} className="max-h-full max-w-full object-contain" />
          <button className="absolute right-4 top-4 text-4xl text-white" aria-label="Đóng">×</button>
        </div>
      )}
    </div>
  )
}
