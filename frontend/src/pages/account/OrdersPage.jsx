import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { imageUrl } from '../../api/client'
import { StatusBadge } from '../../components/order/OrderParts'
import Pagination from '../../components/Pagination'
import Spinner from '../../components/Spinner'
import { formatDate, formatPrice, ORDER_STATUS } from '../../utils/format'

/** Lịch sử mua hàng của khách. */
export default function OrdersPage() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [res, setRes] = useState(null)

  useEffect(() => {
    setRes(null)
    api.get('/orders', { params: { status, page } }).then(setRes).catch(() => setRes({ data: [], meta: null }))
  }, [status, page])

  return (
    <div>
      <h2 className="mb-4 text-lg font-semibold">Đơn hàng của tôi</h2>
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {[['', 'Tất cả'], ...Object.entries(ORDER_STATUS).map(([k, v]) => [k, v.label])].map(([k, l]) => (
          <button key={k} onClick={() => { setStatus(k); setPage(1) }}
            className={`whitespace-nowrap rounded-full px-3 py-1 text-sm ${status === k ? 'bg-gray-900 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}>{l}</button>
        ))}
      </div>
      {!res ? <Spinner full /> : res.data.length === 0 ? (
        <p className="py-10 text-center text-sm text-gray-500">Chưa có đơn hàng nào. <Link to="/products" className="text-brand-600 hover:underline">Mua sắm ngay</Link></p>
      ) : (
        <ul className="space-y-3">
          {res.data.map((o) => (
            <li key={o.id}>
              <Link to={`/account/orders/${o.code}`} className="flex gap-3 rounded-lg border border-gray-200 p-3 hover:border-gray-900">
                <img src={imageUrl(o.image)} alt="" className="h-16 w-16 rounded object-cover" />
                <div className="min-w-0 flex-1 text-sm">
                  <div className="flex flex-wrap items-center gap-2"><b>#{o.code}</b><StatusBadge status={o.status} /></div>
                  <p className="truncate text-gray-600">{o.first_product}{o.item_count > 1 && ` và ${o.item_count - 1} sản phẩm khác`}</p>
                  <p className="text-xs text-gray-500">{formatDate(o.created_at)}</p>
                </div>
                <span className="font-semibold">{formatPrice(o.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination meta={res?.meta} onChange={setPage} />
    </div>
  )
}
