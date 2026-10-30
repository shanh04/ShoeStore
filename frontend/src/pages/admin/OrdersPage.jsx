import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../../api/client'
import { StatusBadge } from '../../components/order/OrderParts'
import Pagination from '../../components/Pagination'
import Spinner from '../../components/Spinner'
import { Alert } from '../../components/ui'
import { formatDate, formatPrice, ORDER_STATUS } from '../../utils/format'

export default function AdminOrdersPage() {
  const [params, setParams] = useSearchParams()
  const [res, setRes] = useState(null)
  const [error, setError] = useState('')
  const [code, setCode] = useState(params.get('code') || '')
  const key = params.toString()

  useEffect(() => {
    setRes(null)
    api.get('/admin/orders', { params: Object.fromEntries(params) }).then(setRes).catch((e) => setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const update = (ch) => {
    const n = new URLSearchParams(params)
    Object.entries(ch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)))
    if (!('page' in ch)) n.delete('page')
    setParams(n)
  }
  const counts = res?.meta.status_counts || {}
  const all = Object.values(counts).reduce((a, b) => a + b, 0)
  const status = params.get('status') || ''

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Đơn hàng</h1>

      <div className="flex gap-2 overflow-x-auto">
        {[['', 'Tất cả', all], ...Object.entries(ORDER_STATUS).map(([k, v]) => [k, v.label, counts[k] || 0])].map(([k, l, n]) => (
          <button key={k} onClick={() => update({ status: k })}
            className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm ${status === k ? 'bg-gray-900 text-white' : 'bg-white hover:bg-gray-200'}`}>
            {l} <span className="opacity-70">({n})</span>
          </button>
        ))}
      </div>

      <div className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <form onSubmit={(e) => { e.preventDefault(); update({ code }) }} className="lg:col-span-2">
          <input className="input" placeholder="Mã đơn, SĐT hoặc tên người nhận…" value={code} onChange={(e) => setCode(e.target.value)} />
        </form>
        <label className="flex items-center gap-2 text-sm">Từ <input type="date" className="input" value={params.get('from') || ''} onChange={(e) => update({ from: e.target.value })} /></label>
        <label className="flex items-center gap-2 text-sm">Đến <input type="date" className="input" value={params.get('to') || ''} onChange={(e) => update({ to: e.target.value })} /></label>
      </div>

      <Alert>{error}</Alert>
      <div className="card overflow-x-auto">
        {!res ? <Spinner full /> : (
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-gray-50 text-left text-gray-600">
              <tr><th className="p-3">Mã đơn</th><th className="p-3">Thời gian</th><th className="p-3">Người nhận</th><th className="p-3 text-right">SL</th><th className="p-3 text-right">Tổng tiền</th><th className="p-3">Thanh toán</th><th className="p-3">Trạng thái</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {res.data.length === 0 && <tr><td colSpan="7" className="p-6 text-center text-gray-500">Không có đơn hàng</td></tr>}
              {res.data.map((o) => (
                <tr key={o.id} className="hover:bg-gray-50">
                  <td className="p-3"><Link to={`/admin/orders/${o.id}`} className="font-medium text-blue-600 hover:underline">{o.code}</Link></td>
                  <td className="p-3">{formatDate(o.created_at)}</td>
                  <td className="p-3">{o.recipient_name}<p className="text-xs text-gray-500">{o.phone}</p></td>
                  <td className="p-3 text-right">{o.item_count}</td>
                  <td className="p-3 text-right font-medium">{formatPrice(o.total)}</td>
                  <td className="p-3 text-xs">{o.payment_method === 'cod' ? 'COD' : 'Chuyển khoản'}<br />
                    <span className={o.payment_status === 'paid' ? 'text-green-700' : 'text-orange-600'}>{o.payment_status === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán'}</span></td>
                  <td className="p-3"><StatusBadge status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {res && <Pagination meta={res.meta} onChange={(page) => update({ page: String(page) })} />}
    </div>
  )
}
