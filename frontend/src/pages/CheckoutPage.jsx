import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import api, { imageUrl } from '../api/client'
import Spinner from '../components/Spinner'
import { Alert, Field, useSubmit } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { trackEvent } from '../utils/analytics'
import { formatPrice, PAYMENT_METHOD } from '../utils/format'

const addrText = (a) => `${a.street}, ${a.ward}, ${a.district}, ${a.province}`

export default function CheckoutPage() {
  const { user } = useAuth()
  const { cart, refresh } = useCart()
  const navigate = useNavigate()
  const [addresses, setAddresses] = useState(null)
  const [addrId, setAddrId] = useState('new')
  const [form, setForm] = useState({ recipient_name: user.full_name, phone: user.phone || '', address_text: '', note: '', payment_method: 'cod' })
  const submit = useSubmit()
  // Idempotency key cố định cho lần thanh toán này: bấm nhiều lần / mạng chập chờn vẫn chỉ tạo 1 đơn
  const idemKey = useRef(crypto.randomUUID())
  const placed = useRef(false) // đã đặt xong -> không redirect về giỏ khi giỏ rỗng

  useEffect(() => {
    api.get('/account/addresses').then((r) => {
      setAddresses(r.data)
      const def = r.data.find((a) => a.is_default) || r.data[0]
      if (def) choose(def)
    }).catch(() => setAddresses([]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const choose = (a) => {
    setAddrId(a ? a.id : 'new')
    setForm((f) => (a ? { ...f, recipient_name: a.recipient_name, phone: a.phone, address_text: addrText(a) } : { ...f, address_text: '' }))
  }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const placeOrder = async (e) => {
    e.preventDefault()
    if (submit.loading) return
    const r = await submit.run(() => api.post('/orders', form, { headers: { 'Idempotency-Key': idemKey.current } }))
    if (r) {
      placed.current = true
      if (r.message === 'Đặt hàng thành công') { // không đếm lại đơn trả về do trùng Idempotency-Key
        trackEvent('purchase', { transaction_id: r.data.code, value: r.data.total, currency: 'VND', shipping: r.data.shipping_fee })
      }
      await refresh()
      navigate(`/account/orders/${r.data.code}`, { replace: true, state: { placed: true } })
    } else {
      refresh() // lỗi tồn kho -> tải lại giỏ để thấy dòng có vấn đề
    }
  }

  if (!cart || !addresses) return <Spinner full />
  if (cart.items.length === 0 && !submit.loading && !placed.current) return <Navigate to="/cart" replace />

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold">Đặt hàng</h1>
      {!user.email_verified_at && (
        <div className="mt-4"><Alert type="warning">Bạn cần xác thực email trước khi đặt hàng. Vào <Link to="/account" className="underline">Tài khoản</Link> để gửi lại email xác thực.</Alert></div>
      )}
      <form onSubmit={placeOrder} className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="card space-y-4 p-5">
            <h2 className="text-lg font-semibold">Thông tin nhận hàng</h2>
            {addresses.length > 0 && (
              <div className="space-y-2">
                {addresses.map((a) => (
                  <label key={a.id} className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${addrId === a.id ? 'border-gray-900' : 'border-gray-200'}`}>
                    <input type="radio" name="addr" checked={addrId === a.id} onChange={() => choose(a)} />
                    <span><b>{a.recipient_name}</b> · {a.phone}<br /><span className="text-gray-600">{addrText(a)}</span></span>
                  </label>
                ))}
                <label className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${addrId === 'new' ? 'border-gray-900' : 'border-gray-200'}`}>
                  <input type="radio" name="addr" checked={addrId === 'new'} onChange={() => choose(null)} />Nhập địa chỉ khác
                </label>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Họ tên người nhận *" value={form.recipient_name} onChange={set('recipient_name')} error={submit.errors.recipient_name} required />
              <Field label="Số điện thoại *" value={form.phone} onChange={set('phone')} error={submit.errors.phone} required />
              <Field label="Địa chỉ nhận hàng *" as="textarea" rows="2" value={form.address_text} onChange={set('address_text')}
                error={submit.errors.address_text} required className="sm:col-span-2" disabled={addrId !== 'new'}
                placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố" />
              <Field label="Ghi chú giao hàng" as="textarea" rows="2" value={form.note} onChange={set('note')} error={submit.errors.note}
                className="sm:col-span-2" placeholder="VD: giao giờ hành chính" />
            </div>
          </section>

          <section className="card space-y-3 p-5">
            <h2 className="text-lg font-semibold">Phương thức thanh toán</h2>
            {Object.entries(PAYMENT_METHOD).map(([k, label]) => (
              <label key={k} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${form.payment_method === k ? 'border-gray-900' : 'border-gray-200'}`}>
                <input type="radio" name="pm" checked={form.payment_method === k} onChange={() => setForm({ ...form, payment_method: k })} />{label}
              </label>
            ))}
            {form.payment_method === 'bank_transfer' && (
              <p className="text-xs text-gray-500">Thông tin tài khoản sẽ hiển thị sau khi đặt hàng. Nội dung chuyển khoản: mã đơn hàng.</p>
            )}
          </section>
        </div>

        <aside className="card h-fit space-y-3 p-5 lg:sticky lg:top-20">
          <h2 className="text-lg font-semibold">Đơn hàng ({cart.count} sản phẩm)</h2>
          <ul className="max-h-72 space-y-3 overflow-y-auto">
            {cart.items.map((it) => (
              <li key={it.variant_id} className="flex gap-3 text-sm">
                <img src={imageUrl(it.image)} alt="" className="h-14 w-14 rounded object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1">{it.product_name}</p>
                  <p className="text-xs text-gray-500">{it.color_name} / {it.size} × {it.quantity}</p>
                  {it.problem && <p className="text-xs text-red-600">{it.problem}</p>}
                </div>
                <span>{formatPrice(it.line_total)}</span>
              </li>
            ))}
          </ul>
          <div className="space-y-1 border-t border-gray-200 pt-3 text-sm">
            <div className="flex justify-between"><span>Tạm tính</span><span>{formatPrice(cart.subtotal)}</span></div>
            <div className="flex justify-between"><span>Phí vận chuyển</span><span>{cart.shipping_fee ? formatPrice(cart.shipping_fee) : 'Miễn phí'}</span></div>
            <div className="flex justify-between pt-2 text-lg font-bold"><span>Tổng cộng</span><span className="text-red-600">{formatPrice(cart.total)}</span></div>
          </div>
          <Alert>{submit.error}</Alert>
          {submit.errors.cart && <ul className="list-disc pl-5 text-sm text-red-600">{submit.errors.cart.map((m) => <li key={m}>{m}</li>)}</ul>}
          <button className="btn-accent w-full py-3" disabled={submit.loading || cart.has_problem || !user.email_verified_at}>
            {submit.loading ? 'Đang đặt hàng…' : 'Xác nhận đặt hàng'}
          </button>
          <Link to="/cart" className="block text-center text-sm text-gray-600 hover:underline">← Quay lại giỏ hàng</Link>
        </aside>
      </form>
    </div>
  )
}
