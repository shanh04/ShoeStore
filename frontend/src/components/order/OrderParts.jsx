import { Link } from 'react-router-dom'
import { imageUrl } from '../../api/client'
import { formatDate, formatPrice, ORDER_STATUS, PAYMENT_METHOD } from '../../utils/format'

export function StatusBadge({ status }) {
  const s = ORDER_STATUS[status] || { label: status, cls: 'bg-gray-100' }
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 align-middle font-display text-[10px] font-bold uppercase tracking-[0.1em] ${s.cls}`}>{s.label}</span>
}

const FLOW = ['pending', 'confirmed', 'preparing', 'shipping', 'completed']

/** Thanh tiến trình đơn hàng. */
export function OrderProgress({ status }) {
  if (status === 'cancelled') return <p className="rounded-[10px] bg-red-50 p-3 text-sm font-medium text-red-800">Đơn hàng đã bị hủy.</p>
  const idx = FLOW.indexOf(status)
  return (
    <ol className="grid grid-cols-5 gap-1.5 text-center font-display text-[10px] font-bold uppercase tracking-[0.08em] sm:text-[11px]">
      {FLOW.map((s, i) => (
        <li key={s} className="space-y-1.5">
          <div className={`h-1.5 rounded-full ${i < idx ? 'bg-gray-900' : i === idx ? 'bg-brand-500' : 'bg-gray-200'}`} />
          <span className={i <= idx ? 'text-gray-900' : 'text-gray-400'}>{ORDER_STATUS[s].label}</span>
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
          <img src={imageUrl(i.image)} alt="" className="h-16 w-16 rounded-lg bg-gray-100 object-cover" />
          <div className="min-w-0 flex-1">
            {linkProducts && i.slug
              ? <Link to={`/products/${i.slug}`} className="font-display font-semibold uppercase tracking-tight hover:text-brand-600">{i.product_name}</Link>
              : <p className="font-display font-semibold uppercase tracking-tight">{i.product_name}</p>}
            <p className="text-gray-500">Màu {i.color_name} · Size {i.size_value} · SKU {i.sku}</p>
            <p className="text-gray-500">{formatPrice(i.unit_price)} × {i.quantity}</p>
          </div>
          <span className="font-display font-semibold">{formatPrice(i.line_total)}</span>
        </li>
      ))}
    </ul>
  )
}

export function OrderSummary({ o }) {
  return (
    <div className="space-y-1.5 text-sm">
      <div className="flex justify-between"><span className="text-gray-600">Tạm tính</span><span className="font-display font-semibold">{formatPrice(o.subtotal)}</span></div>
      <div className="flex justify-between"><span className="text-gray-600">Phí vận chuyển</span><span className="font-display font-semibold">{o.shipping_fee ? formatPrice(o.shipping_fee) : 'Miễn phí'}</span></div>
      <div className="flex items-baseline justify-between border-t border-gray-200 pt-2">
        <span className="font-display text-xs font-bold uppercase tracking-wider">Tổng cộng</span>
        <span className="font-display text-xl font-bold tracking-tight">{formatPrice(o.total)}</span>
      </div>
      <p className="pt-2 text-gray-600">{PAYMENT_METHOD[o.payment_method]} · <span className={`font-medium ${o.payment_status === 'paid' ? 'text-emerald-700' : 'text-brand-700'}`}>{o.payment_status === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán'}</span></p>
    </div>
  )
}

export function OrderHistory({ history }) {
  const ROLE = { customer: 'Khách hàng', staff: 'Nhân viên', admin: 'Quản trị viên' }
  return (
    <ol className="relative space-y-4 border-l border-gray-200 pl-5">
      {[...history].reverse().map((h, k) => (
        <li key={k} className="text-sm">
          <span className={`absolute -left-1.5 mt-1 h-3 w-3 rounded-full ring-4 ring-white ${k === 0 ? 'bg-brand-500' : 'bg-gray-900'}`} />
          <p><StatusBadge status={h.to_status} /> <span className="text-gray-500">{formatDate(h.created_at)}</span></p>
          {h.changed_by_name && <p className="text-xs text-gray-500">Bởi {h.changed_by_name} ({ROLE[h.changed_by_role] || '—'})</p>}
          {h.note && <p className="text-xs text-gray-700">{h.note}</p>}
        </li>
      ))}
    </ol>
  )
}
