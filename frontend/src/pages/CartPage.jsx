import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { imageUrl } from '../api/client'
import Spinner from '../components/Spinner'
import { Alert, Icon, PageHeader } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { formatPrice } from '../utils/format'

export default function CartPage() {
  const { cart, canShop, update, remove, MAX_QTY } = useCart()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const act = async (fn) => {
    setError(''); setBusy(true)
    try { await fn() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  if (!canShop) return <div className="container-page max-w-3xl py-12"><Alert type="info">Tài khoản quản trị/nhân viên không dùng giỏ hàng. Vui lòng đăng nhập bằng tài khoản khách hàng.</Alert></div>
  if (!cart) return <Spinner full />

  const checkout = () => (user ? navigate('/checkout') : navigate('/login', { state: { from: { pathname: '/checkout' } } }))
  const threshold = Number(cart.free_shipping_threshold) || 0
  const progress = threshold ? Math.min(100, Math.round((cart.subtotal / threshold) * 100)) : 100

  return (
    <div className="container-page py-8">
      <PageHeader eyebrow="Mua sắm" title={`Giỏ hàng (${cart.count})`} />
      {cart.items.length === 0 ? (
        <div className="mt-8 flex flex-col items-center gap-4 rounded-xl bg-white py-16 text-center shadow-soft">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100"><Icon name="shopping_bag" className="text-3xl text-gray-400" /></span>
          <p className="text-gray-600">Giỏ hàng của bạn đang trống.</p>
          <Link to="/products" className="btn-primary">Tiếp tục mua sắm <Icon name="arrow_forward" className="text-lg" /></Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-3">
            <Alert>{error}</Alert>
            {cart.items.map((it) => (
              <CartLine key={it.variant_id} it={it} busy={busy} max={Math.min(MAX_QTY, it.stock)}
                onQty={(q) => act(() => update(it, { quantity: q }))}
                onVariant={(vid) => act(() => update(it, { variant_id: vid }))}
                onRemove={() => act(() => remove(it))} />
            ))}
          </div>

          <aside className="card h-fit space-y-4 p-6 lg:sticky lg:top-32">
            <h2 className="card-title">Tóm tắt đơn hàng</h2>
            {threshold > 0 && (
              <div className="rounded-lg bg-gray-100 p-3">
                <p className="mb-2 text-xs text-gray-700">
                  {cart.shipping_fee > 0
                    ? <>Mua thêm <b className="text-gray-900">{formatPrice(threshold - cart.subtotal)}</b> để được miễn phí vận chuyển.</>
                    : <><b className="text-gray-900">Bạn được miễn phí vận chuyển!</b></>}
                </p>
                <div className="h-1.5 overflow-hidden rounded-full bg-gray-200">
                  <div className="h-full rounded-full bg-lime transition-all" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}
            <div className="flex justify-between text-sm"><span className="text-gray-600">Tạm tính</span><span className="font-display font-semibold">{formatPrice(cart.subtotal)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-gray-600">Phí vận chuyển</span><span className="font-display font-semibold">{cart.shipping_fee ? formatPrice(cart.shipping_fee) : 'Miễn phí'}</span></div>
            <div className="flex items-baseline justify-between border-t border-gray-200 pt-4">
              <span className="font-display text-sm font-bold uppercase tracking-wider">Tổng cộng</span>
              <span className="font-display text-2xl font-bold tracking-tight">{formatPrice(cart.total)}</span>
            </div>
            {cart.has_problem && <Alert type="warning">Một số sản phẩm không đủ hàng. Vui lòng điều chỉnh trước khi đặt hàng.</Alert>}
            <button className="btn-accent h-[52px] w-full text-sm" disabled={cart.has_problem || busy} onClick={checkout}>
              Tiến hành đặt hàng <Icon name="arrow_forward" className="text-lg" />
            </button>
            <Link to="/products" className="link-more w-full justify-center">← Tiếp tục mua sắm</Link>
          </aside>
        </div>
      )}
    </div>
  )
}

/** 1 dòng giỏ hàng: đổi số lượng, đổi size/màu (lấy biến thể từ API chi tiết sản phẩm). */
function CartLine({ it, busy, max, onQty, onVariant, onRemove }) {
  const [variants, setVariants] = useState(null)
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    if (editing && !variants) api.get(`/products/${it.slug}`).then((r) => setVariants(r.data.variants)).catch(() => setVariants([]))
  }, [editing, variants, it.slug])

  const colors = variants ? [...new Map(variants.map((v) => [v.color_id, v])).values()] : []
  const pick = (sizeId, colorId) => {
    const v = variants.find((x) => x.size_id === sizeId && x.color_id === colorId)
    if (v && v.id !== it.variant_id) { onVariant(v.id); setEditing(false) }
  }

  return (
    <div className={`card flex gap-4 p-3 sm:p-4 ${it.problem ? 'border-red-300 ring-1 ring-red-200' : ''}`}>
      <Link to={`/products/${it.slug}`} className="shrink-0"><img src={imageUrl(it.image)} alt="" className="h-24 w-24 rounded-lg bg-gray-100 object-cover sm:h-28 sm:w-28" /></Link>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex justify-between gap-2">
          <Link to={`/products/${it.slug}`} className="line-clamp-2 font-display font-semibold uppercase tracking-tight hover:text-brand-600">{it.product_name}</Link>
          <button onClick={onRemove} disabled={busy} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-red-50 hover:text-red-700" aria-label="Xóa">
            <Icon name="delete" className="text-lg" />
          </button>
        </div>
        <button className="flex items-center gap-2 rounded-md bg-gray-100 px-2 py-1 text-[13px] text-gray-700 hover:bg-gray-200" onClick={() => setEditing(!editing)}>
          <span className="h-3 w-3 rounded-full ring-1 ring-gray-900/15" style={{ background: it.hex_code }} />{it.color_name} / Size {it.size}
          <Icon name={editing ? 'expand_less' : 'expand_more'} className="text-base" />
        </button>
        {editing && variants && (
          <div className="space-y-2 rounded-lg bg-sand-light p-2.5">
            <div className="flex flex-wrap gap-1.5">
              {colors.map((c) => (
                <button key={c.color_id} onClick={() => pick(it.size_id, c.color_id)}
                  className={`${c.color_id === it.color_id ? 'chip-active' : 'chip'} px-2 py-1 text-[11px]`}>{c.color_name}</button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {variants.filter((v) => v.color_id === it.color_id).map((v) => (
                <button key={v.id} disabled={v.stock === 0} onClick={() => pick(v.size_id, v.color_id)}
                  className={`${v.id === it.variant_id ? 'chip-active' : 'chip'} h-9 w-10 px-0 text-xs tracking-normal disabled:line-through`}>{v.size}</button>
              ))}
            </div>
          </div>
        )}
        {it.problem && <p className="text-sm font-medium text-red-700">{it.problem}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex h-10 items-center rounded-lg border border-gray-900/15">
            <button className="flex h-full w-9 items-center justify-center disabled:opacity-30" disabled={busy || it.quantity <= 1} onClick={() => onQty(it.quantity - 1)} aria-label="Giảm"><Icon name="remove" className="text-base" /></button>
            <span className="w-8 text-center font-display text-sm font-semibold">{it.quantity}</span>
            <button className="flex h-full w-9 items-center justify-center disabled:opacity-30" disabled={busy || it.quantity >= max} onClick={() => onQty(it.quantity + 1)} aria-label="Tăng"><Icon name="add" className="text-base" /></button>
          </div>
          <div className="text-right">
            <p className="font-display text-lg font-bold tracking-tight">{formatPrice(it.line_total)}</p>
            <p className="text-xs text-gray-500">{formatPrice(it.price)} / đôi</p>
          </div>
        </div>
      </div>
    </div>
  )
}
