import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import api, { imageUrl } from '../api/client'
import ProductCard, { PriceTag } from '../components/ProductCard'
import Spinner from '../components/Spinner'
import { Alert, Icon } from '../components/ui'
import { useAuth } from '../context/AuthContext'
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
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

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

  if (error) return <div className="container-page space-y-4 py-12"><Alert>{error}</Alert><Link to="/products" className="btn-outline">← Xem sản phẩm khác</Link></div>
  if (!p) return <Spinner full />

  const chooseColor = (id) => { setColorId(id); setSizeId(null); setImgIdx(0); setQty(1) }
  const addToCart = async () => {
    // Bắt buộc đăng nhập trước khi thêm vào giỏ; đăng nhập xong quay lại trang sản phẩm này
    if (!user) return navigate('/login', { state: { from: { pathname: location.pathname } } })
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

  const discount = p.sale_price != null ? Math.round((1 - p.sale_price / p.base_price) * 100) : 0

  return (
    <div className="container-page py-6 lg:py-8">
      <nav className="mb-5 flex flex-wrap items-center gap-1.5 font-display text-[11px] font-bold uppercase tracking-[0.12em] text-gray-500">
        <Link to="/" className="hover:text-gray-900">Trang chủ</Link>
        <Icon name="chevron_right" className="text-sm" />
        <Link to={`/products?categories=${p.category_slug}`} className="hover:text-gray-900">{p.category_name}</Link>
        <Icon name="chevron_right" className="text-sm" />
        <span className="text-gray-900">{p.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Album ảnh */}
        <div className="lg:col-span-7">
          <button className="group relative block aspect-square w-full overflow-hidden rounded-xl bg-white shadow-soft" onClick={() => setZoom(true)} aria-label="Phóng to ảnh">
            <img src={imageUrl(images[imgIdx]?.path)} alt={p.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
            <span className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-md backdrop-blur"><Icon name="zoom_in" className="text-lg" /></span>
            {discount > 0 && <span className="badge absolute left-3 top-3 bg-brand-500 text-white">Giảm {discount}%</span>}
          </button>
          {images.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2 sm:gap-3">
              {images.map((im, k) => (
                <button key={im.id} onClick={() => setImgIdx(k)}
                  className={`aspect-square overflow-hidden rounded-lg bg-white transition ${k === imgIdx ? 'ring-2 ring-gray-900 ring-offset-2' : 'opacity-70 hover:opacity-100'}`}>
                  <img src={imageUrl(im.path)} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Thông tin & chọn biến thể */}
        <div className="space-y-6 lg:col-span-5">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="eyebrow">{p.brand_name}</span>
              <span className="h-[2px] w-8 bg-brand-600" />
            </div>
            <h1 className="font-display text-2xl font-semibold leading-tight tracking-[-0.02em] normal-case sm:text-[28px]">{p.name}</h1>
            <p className="mt-2 font-display text-[11px] font-bold uppercase tracking-[0.12em] text-gray-500">Mã: {p.sku} · Đã bán {p.sold_count}</p>
          </div>
          <PriceTag base={p.base_price} sale={variant?.price_override ?? p.sale_price} className="text-3xl" />

          <div className="rounded-[10px] bg-white p-4 shadow-soft sm:p-5">
            <p className="label">Màu sắc: <span className="normal-case tracking-normal text-gray-600">{colors.find((c) => c.id === colorId)?.name}</span></p>
            <div className="flex flex-wrap gap-2">
              {colors.map((c) => (
                <button key={c.id} onClick={() => chooseColor(c.id)} title={c.name}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition ${c.id === colorId ? 'border-gray-900 ring-1 ring-gray-900' : 'border-gray-900/10 hover:border-gray-900'} ${c.stock === 0 ? 'opacity-50' : ''}`}>
                  <span className="h-4 w-4 rounded-full ring-1 ring-gray-900/15" style={{ background: c.hex }} />{c.name}
                </button>
              ))}
            </div>

            <div className="mb-2 mt-5 flex items-center justify-between">
              <p className="label mb-0">Kích cỡ (EU)</p>
              <button className="flex items-center gap-1 font-display text-[11px] font-bold uppercase tracking-[0.12em] text-brand-600 hover:text-gray-900"
                onClick={() => { setTab('size'); document.getElementById('product-info')?.scrollIntoView({ behavior: 'smooth' }) }}>
                <Icon name="straighten" className="text-sm" /> Hướng dẫn chọn size
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {sizes.map((v) => (
                <button key={v.id} disabled={v.stock === 0} onClick={() => { setSizeId(v.size_id); setQty(1); setNotice({ text: '' }) }}
                  className={`relative h-11 w-11 overflow-hidden rounded-lg border font-display text-sm font-semibold transition ${v.size_id === sizeId ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-900/15 bg-white hover:border-gray-900'} disabled:cursor-not-allowed disabled:border-gray-900/10 disabled:text-gray-400 disabled:hover:border-gray-900/10`}>
                  {v.size}
                  {v.stock === 0 && <span className="pointer-events-none absolute left-1/2 top-1/2 h-px w-[140%] -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-gray-400" />}
                </button>
              ))}
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-sm">
              {variant ? (
                variant.stock > 5
                  ? <><span className="h-2 w-2 rounded-full bg-lime" /><span className="font-medium text-gray-900">Còn hàng</span></>
                  : <><span className="h-2 w-2 animate-pulse rounded-full bg-brand-500" /><span className="font-medium text-brand-700">Chỉ còn {variant.stock} sản phẩm</span></>
              ) : sizes.every((v) => v.stock === 0)
                ? <span className="font-medium text-red-700">Màu này đã hết hàng</span>
                : <span className="text-gray-500">Chọn size để kiểm tra tồn kho</span>}
            </p>
          </div>

          <div className="flex items-stretch gap-3">
            <div className="flex items-center rounded-[10px] border border-gray-900/15 bg-white">
              <button className="flex h-full w-11 items-center justify-center hover:text-brand-600" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Giảm"><Icon name="remove" className="text-lg" /></button>
              <span className="w-8 text-center font-display font-semibold">{qty}</span>
              <button className="flex h-full w-11 items-center justify-center hover:text-brand-600" onClick={() => setQty(Math.min(variant?.stock || 1, MAX_QTY, qty + 1))} aria-label="Tăng"><Icon name="add" className="text-lg" /></button>
            </div>
            <button className="btn-primary h-[52px] flex-1 text-sm" disabled={p.total_stock === 0 || adding} onClick={addToCart}>
              <Icon name="shopping_bag" className="text-lg" />
              {p.total_stock === 0 ? 'Hết hàng' : adding ? 'Đang thêm…' : 'Thêm vào giỏ hàng'}
            </button>
          </div>
          {notice.text && <Alert type={notice.type}>{notice.text}{notice.type === 'success' && <Link to="/cart" className="ml-2 font-semibold underline">Xem giỏ hàng</Link>}</Alert>}

          <ul className="grid gap-2 rounded-[10px] bg-gray-100 p-4 text-[13px] text-gray-700">
            {p.material && <li className="flex gap-2"><Icon name="texture" className="text-base text-gray-900" /><span><b className="text-gray-900">Chất liệu:</b> {p.material}</span></li>}
            <li className="flex gap-2"><Icon name="verified" className="text-base text-gray-900" />Sản phẩm chính hãng</li>
            <li className="flex gap-2"><Icon name="local_shipping" className="text-base text-gray-900" />Giao hàng toàn quốc · Thanh toán COD hoặc chuyển khoản</li>
          </ul>
        </div>
      </div>

      {/* Mô tả / hướng dẫn size */}
      <section id="product-info" className="mt-12 scroll-mt-32 rounded-xl bg-white p-5 shadow-soft sm:p-8">
        <div className="flex flex-wrap gap-2">
          {[['desc', 'Mô tả sản phẩm'], ['size', 'Hướng dẫn chọn size']].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={k === tab ? 'chip-active' : 'chip'}>{l}</button>
          ))}
        </div>
        <div className="max-w-3xl whitespace-pre-line pt-5 text-[15px] leading-7 text-gray-700">
          {tab === 'desc' ? (p.description || 'Đang cập nhật.') : (p.size_guide || 'Đang cập nhật.')}
        </div>
      </section>

      {p.related?.length > 0 && (
        <section className="mt-12">
          <div className="mb-6">
            <div className="mb-1 flex items-center gap-2"><span className="eyebrow">Có thể bạn thích</span><span className="h-[2px] w-8 bg-brand-600" /></div>
            <h2 className="section-title">Sản phẩm tương tự</h2>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-4">
            {p.related.map((r) => <ProductCard key={r.id} p={r} />)}
          </div>
        </section>
      )}

      {zoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/90 p-4 backdrop-blur-sm" onClick={() => setZoom(false)}>
          <img src={imageUrl(images[imgIdx]?.path)} alt={p.name} className="max-h-full max-w-full rounded-xl object-contain" />
          <button className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white text-gray-900" aria-label="Đóng"><Icon name="close" /></button>
        </div>
      )}
    </div>
  )
}
