import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { imageUrl } from '../api/client'
import Spinner from '../components/Spinner'
import { Alert } from '../components/ui'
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

  if (!canShop) return <div className="mx-auto max-w-3xl px-4 py-12"><Alert type="info">Tài khoản quản trị/nhân viên không dùng giỏ hàng. Vui lòng đăng nhập bằng tài khoản khách hàng.</Alert></div>
  if (!cart) return <Spinner full />

  const checkout = () => (user ? navigate('/checkout') : navigate('/login', { state: { from: { pathname: '/checkout' } } }))

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold">Giỏ hàng ({cart.count})</h1>
      {cart.items.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-gray-500">Giỏ hàng của bạn đang trống.</p>
          <Link to="/products" className="btn-primary mt-4">Tiếp tục mua sắm</Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-3">
            <Alert>{error}</Alert>
            {cart.items.map((it) => (
              <CartLine key={it.variant_id} it={it} busy={busy} max={Math.min(MAX_QTY, it.stock)}
                onQty={(q) => act(() => update(it, { quantity: q }))}
                onVariant={(vid) => act(() => update(it, { variant_id: vid }))}
                onRemove={() => act(() => remove(it))} />
            ))}
          </div>

          <aside className="card h-fit space-y-3 p-5 lg:sticky lg:top-20">
            <h2 className="text-lg font-semibold">Tóm tắt đơn hàng</h2>
            <div className="flex justify-between text-sm"><span>Tạm tính</span><span>{formatPrice(cart.subtotal)}</span></div>
            <div className="flex justify-between text-sm"><span>Phí vận chuyển</span><span>{cart.shipping_fee ? formatPrice(cart.shipping_fee) : 'Miễn phí'}</span></div>
            {cart.shipping_fee > 0 && (
              <p className="text-xs text-gray-500">Mua thêm {formatPrice(cart.free_shipping_threshold - cart.subtotal)} để được miễn phí vận chuyển.</p>
            )}
            <div className="flex justify-between border-t border-gray-200 pt-3 text-lg font-bold"><span>Tổng cộng</span><span className="text-red-600">{formatPrice(cart.total)}</span></div>
            {cart.has_problem && <Alert type="warning">Một số sản phẩm không đủ hàng. Vui lòng điều chỉnh trước khi đặt hàng.</Alert>}
            <button className="btn-accent w-full py-3" disabled={cart.has_problem || busy} onClick={checkout}>Tiến hành đặt hàng</button>
            <Link to="/products" className="block text-center text-sm text-gray-600 hover:underline">← Tiếp tục mua sắm</Link>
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
    <div className={`card flex gap-4 p-3 ${it.problem ? 'border-red-300' : ''}`}>
      <Link to={`/products/${it.slug}`} className="shrink-0"><img src={imageUrl(it.image)} alt="" className="h-24 w-24 rounded-lg object-cover" /></Link>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex justify-between gap-2">
          <Link to={`/products/${it.slug}`} className="line-clamp-2 font-medium hover:underline">{it.product_name}</Link>
          <button onClick={onRemove} disabled={busy} className="text-sm text-gray-400 hover:text-red-600" aria-label="Xóa">✕</button>
        </div>
        <button className="flex items-center gap-2 text-sm text-gray-600 hover:underline" onClick={() => setEditing(!editing)}>
          <span className="h-3 w-3 rounded-full border" style={{ background: it.hex_code }} />{it.color_name} / Size {it.size} ▾
        </button>
        {editing && variants && (
          <div className="space-y-2 rounded-lg bg-gray-50 p-2">
            <div className="flex flex-wrap gap-1">
              {colors.map((c) => (
                <button key={c.color_id} onClick={() => pick(it.size_id, c.color_id)}
                  className={`rounded border px-2 py-0.5 text-xs ${c.color_id === it.color_id ? 'border-gray-900' : 'border-gray-300'}`}>{c.color_name}</button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1">
              {variants.filter((v) => v.color_id === it.color_id).map((v) => (
                <button key={v.id} disabled={v.stock === 0} onClick={() => pick(v.size_id, v.color_id)}
                  className={`w-10 rounded border py-0.5 text-xs ${v.id === it.variant_id ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300'} disabled:opacity-40 disabled:line-through`}>{v.size}</button>
              ))}
            </div>
          </div>
        )}
        {it.problem && <p className="text-sm text-red-600">{it.problem}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center rounded-lg border border-gray-300">
            <button className="px-3 py-1" disabled={busy || it.quantity <= 1} onClick={() => onQty(it.quantity - 1)}>−</button>
            <span className="w-8 text-center text-sm">{it.quantity}</span>
            <button className="px-3 py-1" disabled={busy || it.quantity >= max} onClick={() => onQty(it.quantity + 1)}>+</button>
          </div>
          <div className="text-right">
            <p className="font-semibold">{formatPrice(it.line_total)}</p>
            <p className="text-xs text-gray-500">{formatPrice(it.price)} / đôi</p>
          </div>
        </div>
      </div>
    </div>
  )
}
