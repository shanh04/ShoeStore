import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import api from '../../api/client'
import { OrderHistory, OrderItems, OrderProgress, OrderSummary, StatusBadge } from '../../components/order/OrderParts'
import Spinner from '../../components/Spinner'
import { Alert, useSubmit } from '../../components/ui'
import { formatDate } from '../../utils/format'

export default function OrderDetailPage() {
  const { code } = useParams()
  const placed = useLocation().state?.placed
  const [o, setO] = useState(null)
  const [error, setError] = useState('')
  const cancel = useSubmit()

  useEffect(() => {
    api.get(`/orders/${code}`).then((r) => setO(r.data)).catch((e) => setError(e.message))
  }, [code])

  const doCancel = async () => {
    const reason = prompt('Lý do hủy đơn (không bắt buộc):')
    if (reason === null) return
    const r = await cancel.run(() => api.post(`/orders/${code}/cancel`, { reason }))
    if (r) setO({ ...r.data, bank_info: o.bank_info })
  }

  if (error) return <Alert>{error}</Alert>
  if (!o) return <Spinner full />

  return (
    <div className="space-y-5">
      {placed && <Alert type="success">🎉 Đặt hàng thành công! Chúng tôi sẽ liên hệ xác nhận đơn trong thời gian sớm nhất.</Alert>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link to="/account/orders" className="text-sm text-gray-500 hover:underline">← Đơn hàng của tôi</Link>
          <h2 className="card-title">Đơn #{o.code} <StatusBadge status={o.status} /></h2>
          <p className="text-xs text-gray-500">Đặt lúc {formatDate(o.created_at)}</p>
        </div>
        {o.status === 'pending' && <button className="btn-danger" disabled={cancel.loading} onClick={doCancel}>Hủy đơn hàng</button>}
      </div>
      <Alert>{cancel.error}</Alert>
      <Alert type="success">{cancel.success}</Alert>
      <OrderProgress status={o.status} />

      {o.payment_method === 'bank_transfer' && o.payment_status === 'unpaid' && o.status !== 'cancelled' && o.bank_info && (
        <Alert type="info">Vui lòng chuyển khoản <b>{new Intl.NumberFormat('vi-VN').format(o.total)}đ</b> tới: {o.bank_info} – Nội dung: <b>{o.code}</b></Alert>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-[10px] border border-gray-900/[0.08] p-4 text-sm">
          <h3 className="mb-2 font-semibold">Người nhận</h3>
          <p>{o.recipient_name} · {o.phone}</p>
          <p className="text-gray-600">{o.address_text}</p>
          {o.note && <p className="mt-2 text-gray-600">Ghi chú: {o.note}</p>}
          {o.cancelled_reason && <p className="mt-2 text-red-600">{o.cancelled_reason}</p>}
        </div>
        <div className="rounded-[10px] border border-gray-900/[0.08] p-4"><OrderSummary o={o} /></div>
      </div>
      <div className="rounded-[10px] border border-gray-900/[0.08] px-4"><OrderItems items={o.items} /></div>
      <div className="rounded-[10px] border border-gray-900/[0.08] p-4">
        <h3 className="mb-3 font-semibold">Lịch sử đơn hàng</h3>
        <OrderHistory history={o.history} />
      </div>
    </div>
  )
}
