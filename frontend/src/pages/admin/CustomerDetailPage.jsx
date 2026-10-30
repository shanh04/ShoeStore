import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../../api/client'
import { StatusBadge } from '../../components/order/OrderParts'
import Pagination from '../../components/Pagination'
import Spinner from '../../components/Spinner'
import { Alert, useSubmit } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { formatDate, formatPrice } from '../../utils/format'

export default function CustomerDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const [c, setC] = useState(null)
  const [orders, setOrders] = useState(null)
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const lock = useSubmit()

  useEffect(() => { api.get(`/admin/customers/${id}`).then((r) => setC(r.data)).catch((e) => setError(e.message)) }, [id])
  useEffect(() => { api.get(`/admin/customers/${id}/orders`, { params: { page } }).then(setOrders) }, [id, page])

  const toggleLock = async () => {
    const status = c.status === 'active' ? 'locked' : 'active'
    if (!confirm(status === 'locked' ? 'Khóa tài khoản này? Khách sẽ bị đăng xuất ngay.' : 'Mở khóa tài khoản này?')) return
    const r = await lock.run(() => api.patch(`/admin/users/${id}/status`, { status }))
    if (r) setC({ ...c, status })
  }

  if (error) return <Alert>{error}</Alert>
  if (!c) return <Spinner full />

  return (
    <div className="space-y-5">
      <div>
        <Link to="/admin/customers" className="text-sm text-gray-500 hover:underline">← Khách hàng</Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">{c.full_name}</h1>
          {user.role === 'admin' && (
            <button className={c.status === 'active' ? 'btn-danger' : 'btn-primary'} disabled={lock.loading} onClick={toggleLock}>
              {c.status === 'active' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
            </button>
          )}
        </div>
      </div>
      <Alert>{lock.error}</Alert>
      <Alert type="success">{lock.success}</Alert>

      <div className="grid gap-4 sm:grid-cols-3">
        {[['Số đơn hàng', c.order_count], ['Tổng chi tiêu (đơn hoàn thành)', formatPrice(c.total_spent)], ['Đơn gần nhất', c.last_order_at ? formatDate(c.last_order_at) : '—']].map(([l, v]) => (
          <div key={l} className="card p-4"><p className="text-sm text-gray-500">{l}</p><p className="mt-1 text-xl font-bold">{v}</p></div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <div className="card space-y-3 p-4 text-sm">
          <h2 className="font-semibold">Thông tin liên hệ</h2>
          <p>Email: {c.email} {c.email_verified_at ? <span className="text-green-700">✔</span> : <span className="text-orange-600">(chưa xác thực)</span>}</p>
          <p>SĐT: {c.phone || '—'}</p>
          <p>Ngày đăng ký: {formatDate(c.created_at)}</p>
          <p>Trạng thái: {c.status === 'active' ? 'Đang hoạt động' : <span className="text-red-600">Đã khóa</span>}</p>
          <h2 className="pt-2 font-semibold">Địa chỉ ({c.addresses.length})</h2>
          {c.addresses.map((a) => (
            <p key={a.id} className="text-gray-600">{a.is_default && <b>[Mặc định] </b>}{a.recipient_name} · {a.phone}<br />{a.street}, {a.ward}, {a.district}, {a.province}</p>
          ))}
        </div>

        <div className="card p-4">
          <h2 className="mb-3 font-semibold">Lịch sử mua hàng</h2>
          {!orders ? <Spinner /> : orders.data.length === 0 ? <p className="text-sm text-gray-500">Chưa có đơn hàng.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-sm">
                <thead className="text-left text-gray-600"><tr><th className="p-2">Mã đơn</th><th className="p-2">Ngày đặt</th><th className="p-2">Sản phẩm</th><th className="p-2 text-right">Tổng</th><th className="p-2">Trạng thái</th></tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {orders.data.map((o) => (
                    <tr key={o.id}>
                      <td className="p-2"><Link to={`/admin/orders/${o.id}`} className="text-blue-600 hover:underline">{o.code}</Link></td>
                      <td className="p-2">{formatDate(o.created_at, false)}</td>
                      <td className="max-w-xs truncate p-2 text-gray-600" title={o.items_text}>{o.items_text}</td>
                      <td className="p-2 text-right">{formatPrice(o.total)}</td>
                      <td className="p-2"><StatusBadge status={o.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination meta={orders?.meta} onChange={setPage} />
        </div>
      </div>
    </div>
  )
}
