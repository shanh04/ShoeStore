import { Link } from 'react-router-dom'
import { imageUrl } from '../../api/client'
import { formatDate, formatPrice, ORDER_STATUS, PAYMENT_METHOD } from '../../utils/format'

export function StatusBadge({ status }) {
  const s = ORDER_STATUS[status] || { label: status, cls: 'bg-gray-100' }
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${s.cls}`}>{s.label}</span>
}

const FLOW = ['pending', 'confirmed', 'preparing', 'shipping', 'completed']

/** Thanh tiến trình đơn hàng. */
export function OrderProgress({ status }) {
  if (status === 'cancelled') return <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Đơn hàng đã bị hủy.</p>
  const idx = FLOW.indexOf(status)
  return (
    <ol className="grid grid-cols-5 gap-1 text-center text-[11px] sm:text-xs">
      {FLOW.map((s, i) => (
        <li key={s} className="space-y-1">
          <div className={`h-1.5 rounded-full ${i <= idx ? 'bg-green-500' : 'bg-gray-200'}`} />
          <span className={i <= idx ? 'font-medium text-gray-900' : 'text-gray-400'}>{ORDER_STATUS[s].label}</span>
        </li>
      ))}
    </ol>
  )
}

export function OrderItems({ items, linkProducts = true }) {
  return (
    <ul className="divide-y divide-gray-100">
      {items.map((i) => (
        <li key={i.id} className="flex gap-3 py-3 text-sm">
          <img src={imageUrl(i.image)} alt="" className="h-16 w-16 rounded object-cover" />
          <div className="min-w-0 flex-1">
            {linkProducts && i.slug ? <Link to={`/products/${i.slug}`} className="font-medium hover:underline">{i.product_name}</Link> : <p className="font-medium">{i.product_name}</p>}
            <p className="text-gray-500">Màu {i.color_name} · Size {i.size_value} · SKU {i.sku}</p>
            <p className="text-gray-500">{formatPrice(i.unit_price)} × {i.quantity}</p>
          </div>
          <span className="font-medium">{formatPrice(i.line_total)}</span>
        </li>
      ))}
    </ul>
  )
}

export function OrderSummary({ o }) {
  return (
    <div className="space-y-1 text-sm">
      <div className="flex justify-between"><span>Tạm tính</span><span>{formatPrice(o.subtotal)}</span></div>
      <div className="flex justify-between"><span>Phí vận chuyển</span><span>{o.shipping_fee ? formatPrice(o.shipping_fee) : 'Miễn phí'}</span></div>
      <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold"><span>Tổng cộng</span><span className="text-red-600">{formatPrice(o.total)}</span></div>
      <p className="pt-2 text-gray-600">{PAYMENT_METHOD[o.payment_method]} · <span className={o.payment_status === 'paid' ? 'text-green-700' : 'text-orange-600'}>{o.payment_status === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán'}</span></p>
    </div>
  )
}

export function OrderHistory({ history }) {
  const ROLE = { customer: 'Khách hàng', staff: 'Nhân viên', admin: 'Quản trị viên' }
  return (
    <ol className="relative space-y-4 border-l border-gray-200 pl-5">
      {[...history].reverse().map((h, k) => (
        <li key={k} className="text-sm">
          <span className="absolute -left-1.5 mt-1 h-3 w-3 rounded-full bg-gray-900" />
          <p><StatusBadge status={h.to_status} /> <span className="text-gray-500">{formatDate(h.created_at)}</span></p>
          {h.changed_by_name && <p className="text-xs text-gray-500">Bởi {h.changed_by_name} ({ROLE[h.changed_by_role] || '—'})</p>}
          {h.note && <p className="text-xs text-gray-700">{h.note}</p>}
        </li>
      ))}
    </ol>
  )
}
