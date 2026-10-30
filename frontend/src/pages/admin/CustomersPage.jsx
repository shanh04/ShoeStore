import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../../api/client'
import Pagination from '../../components/Pagination'
import Spinner from '../../components/Spinner'
import { Alert } from '../../components/ui'
import { formatDate, formatPrice } from '../../utils/format'

export default function CustomersPage() {
  const [params, setParams] = useSearchParams()
  const [res, setRes] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState(params.get('q') || '')
  const key = params.toString()

  useEffect(() => {
    setRes(null)
    api.get('/admin/customers', { params: Object.fromEntries(params) }).then(setRes).catch((e) => setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const update = (ch) => {
    const n = new URLSearchParams(params)
    Object.entries(ch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)))
    if (!('page' in ch)) n.delete('page')
    setParams(n)
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Khách hàng</h1>
      <div className="card grid gap-3 p-4 sm:grid-cols-3">
        <form onSubmit={(e) => { e.preventDefault(); update({ q }) }}>
          <input className="input" placeholder="Tên, email hoặc SĐT…" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        <select className="input" value={params.get('status') || ''} onChange={(e) => update({ status: e.target.value })}>
          <option value="">Mọi trạng thái</option><option value="active">Đang hoạt động</option><option value="locked">Đã khóa</option>
        </select>
        <select className="input" value={params.get('sort') || ''} onChange={(e) => update({ sort: e.target.value })}>
          <option value="">Mới đăng ký</option><option value="spent">Chi tiêu nhiều nhất</option>
          <option value="orders">Nhiều đơn nhất</option><option value="name">Tên A–Z</option>
        </select>
      </div>
      <Alert>{error}</Alert>
      <div className="card overflow-x-auto">
        {!res ? <Spinner full /> : (
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-gray-50 text-left text-gray-600">
              <tr><th className="p-3">Khách hàng</th><th className="p-3">Liên hệ</th><th className="p-3">Địa chỉ</th>
                <th className="p-3 text-right">Số đơn</th><th className="p-3 text-right">Đã chi tiêu</th><th className="p-3">Đơn gần nhất</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {res.data.length === 0 && <tr><td colSpan="6" className="p-6 text-center text-gray-500">Không có khách hàng</td></tr>}
              {res.data.map((c) => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="p-3">
                    <Link to={`/admin/customers/${c.id}`} className="font-medium text-blue-600 hover:underline">{c.full_name}</Link>
                    {c.status === 'locked' && <span className="ml-2 rounded bg-red-100 px-1.5 text-xs text-red-700">Đã khóa</span>}
                    <p className="text-xs text-gray-500">Từ {formatDate(c.created_at, false)}</p>
                  </td>
                  <td className="p-3">{c.email}<p className="text-xs text-gray-500">{c.phone || '—'}</p></td>
                  <td className="max-w-[220px] truncate p-3 text-gray-600" title={c.address || ''}>{c.address || '—'}</td>
                  <td className="p-3 text-right">{c.order_count}</td>
                  <td className="p-3 text-right font-medium">{formatPrice(c.total_spent)}</td>
                  <td className="p-3">{c.last_order_at ? formatDate(c.last_order_at, false) : '—'}</td>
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
