import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../../api/client'
import { OrderHistory, OrderItems, OrderProgress, OrderSummary, StatusBadge } from '../../components/order/OrderParts'
import ShippingLabel from '../../components/order/ShippingLabel'
import Spinner from '../../components/Spinner'
import { Alert, useSubmit } from '../../components/ui'
import { formatDate, ORDER_STATUS } from '../../utils/format'

const ACTION_LABEL = {
  confirmed: 'Xác nhận đơn', preparing: 'Bắt đầu chuẩn bị', shipping: 'Giao cho vận chuyển',
  completed: 'Hoàn thành', cancelled: 'Hủy đơn',
}

export default function AdminOrderDetailPage() {
  const { id } = useParams()
  const [o, setO] = useState(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const act = useSubmit()

  useEffect(() => { api.get(`/admin/orders/${id}`).then((r) => setO(r.data)).catch((e) => setError(e.message)) }, [id])

  const changeStatus = async (status) => {
    if (status === 'cancelled' && !note.trim()) return alert('Vui lòng nhập lý do hủy vào ô ghi chú')
    if (!confirm(`Chuyển đơn sang "${ORDER_STATUS[status].label}"?`)) return
    const r = await act.run(() => api.patch(`/admin/orders/${id}/status`, { status, note }))
    if (r) { setO(r.data); setNote('') }
  }
  const setPaid = async (paid) => {
    const r = await act.run(() => api.patch(`/admin/orders/${id}/payment`, { payment_status: paid ? 'paid' : 'unpaid' }))
    if (r) setO(r.data)
  }

  if (error) return <Alert>{error}</Alert>
  if (!o) return <Spinner full />

  return (
    <div className="space-y-5">
      <div>
        <Link to="/admin/orders" className="text-sm text-gray-500 hover:underline">← Đơn hàng</Link>
        <h1 className="page-title">Đơn #{o.code} <StatusBadge status={o.status} /></h1>
        <p className="text-sm text-gray-500">Đặt lúc {formatDate(o.created_at)} bởi {o.customer_name} ({o.customer_email})</p>
      </div>
      <Alert>{act.error}</Alert>
      <Alert type="success">{act.success}</Alert>

      {['preparing', 'shipping', 'completed'].includes(o.status) && (
        <section className="card flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="space-y-1 text-sm">
            <p><span className="text-gray-500">Mã đơn hàng:</span> <strong>{o.code}</strong></p>
            <p><span className="text-gray-500">Mã vận đơn:</span> <strong className="font-mono text-brand-700">{o.tracking_code || 'Chưa có mã'}</strong></p>
            <p><span className="text-gray-500">Thanh toán:</span> <strong>{o.payment_method === 'cod' ? 'COD' : 'Chuyển khoản'} · {o.payment_status === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán'}</strong></p>
          </div>
          {o.tracking_code && <button className="btn-primary print:hidden" onClick={() => window.print()}>In vận đơn</button>}
        </section>
      )}
      {o.tracking_code && <ShippingLabel order={o} />}

      <div className="card space-y-4 p-4 sm:p-6">
        <OrderProgress status={o.status} />
        {o.allowed_transitions.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <input className="input max-w-md" placeholder="Ghi chú (bắt buộc khi hủy)" value={note} onChange={(e) => setNote(e.target.value)} />
            {o.allowed_transitions.map((s) => (
              <button key={s} disabled={act.loading} onClick={() => changeStatus(s)} className={s === 'cancelled' ? 'btn-danger' : 'btn-primary'}>
                {ACTION_LABEL[s]}
              </button>
            ))}
          </div>
        ) : <p className="text-sm text-gray-500">Đơn đã kết thúc, không thể đổi trạng thái.</p>}
        {o.payment_method === 'bank_transfer' && o.status !== 'cancelled' && (
          <button className="btn-outline" disabled={act.loading} onClick={() => setPaid(o.payment_status !== 'paid')}>
            {o.payment_status === 'paid' ? 'Đánh dấu chưa thanh toán' : '✔ Xác nhận đã nhận chuyển khoản'}
          </button>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <div className="card px-4"><OrderItems items={o.items} linkProducts={false} /></div>
          <div className="card grid gap-4 p-4 text-sm sm:grid-cols-2">
            <div>
              <h3 className="mb-1 font-semibold">Người nhận</h3>
              <p>{o.recipient_name} · <a href={`tel:${o.phone}`} className="text-brand-600">{o.phone}</a></p>
              <p className="text-gray-600">{o.address_text}</p>
              {o.note && <p className="mt-2"><b>Ghi chú:</b> {o.note}</p>}
              {o.cancelled_reason && <p className="mt-2 text-red-600">{o.cancelled_reason}</p>}
            </div>
            <OrderSummary o={o} />
          </div>
        </div>
        <div className="card p-4">
          <h3 className="mb-3 font-semibold">Lịch sử trạng thái</h3>
          <OrderHistory history={o.history} />
        </div>
      </div>
    </div>
  )
}
