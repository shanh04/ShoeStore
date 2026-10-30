import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api, { imageUrl } from '../../api/client'
import Pagination from '../../components/Pagination'
import Spinner from '../../components/Spinner'
import { Alert } from '../../components/ui'
import { formatPrice } from '../../utils/format'

const STOCK = { '': 'Mọi tình trạng tồn', in_stock: 'Còn hàng (> 5)', low: 'Sắp hết (1–5)', out: 'Hết hàng' }

export default function ProductsPage() {
  const [params, setParams] = useSearchParams()
  const [cats, setCats] = useState([])
  const [res, setRes] = useState(null)
  const [msg, setMsg] = useState({ type: 'success', text: '' })
  const [q, setQ] = useState(params.get('q') || '')
  const key = params.toString()

  const load = () => {
    setRes(null)
    api.get('/admin/products', { params: Object.fromEntries(params) }).then(setRes).catch((e) => setMsg({ type: 'error', text: e.message }))
  }
  useEffect(() => { api.get('/filters').then((r) => setCats(r.data.categories)) }, [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [key])

  const update = (ch) => {
    const n = new URLSearchParams(params)
    Object.entries(ch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)))
    if (!('page' in ch)) n.delete('page')
    setParams(n)
  }

  const toggleStatus = async (p) => {
    try {
      const r = await api.patch(`/admin/products/${p.id}/status`, { status: p.status === 'active' ? 'hidden' : 'active' })
      setMsg({ type: 'success', text: r.message }); load()
    } catch (e) { setMsg({ type: 'error', text: e.message }) }
  }
  const remove = async (p) => {
    if (!confirm(`Xóa sản phẩm “${p.name}”?`)) return
    try {
      const r = await api.delete(`/admin/products/${p.id}`)
      setMsg({ type: 'success', text: r.message }); load()
    } catch (e) { setMsg({ type: 'error', text: e.message }) }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Sản phẩm</h1>
        <Link to="/admin/products/new" className="btn-primary">+ Thêm sản phẩm</Link>
      </div>

      <div className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <form className="lg:col-span-2" onSubmit={(e) => { e.preventDefault(); update({ q }) }}>
          <input className="input" placeholder="Tìm theo tên hoặc SKU…" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        <select className="input" value={params.get('category_id') || ''} onChange={(e) => update({ category_id: e.target.value })}>
          <option value="">Mọi danh mục</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="input" value={params.get('stock_status') || ''} onChange={(e) => update({ stock_status: e.target.value })}>
          {Object.entries(STOCK).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <input className="input" type="number" placeholder="Giá từ" defaultValue={params.get('min_price') || ''} onBlur={(e) => update({ min_price: e.target.value })} />
        <input className="input" type="number" placeholder="Giá đến" defaultValue={params.get('max_price') || ''} onBlur={(e) => update({ max_price: e.target.value })} />
      </div>

      <Alert type={msg.type}>{msg.text}</Alert>

      <div className="card overflow-x-auto">
        {!res ? <Spinner full /> : (
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-gray-50 text-left text-gray-600">
              <tr>
                <th className="p-3">Sản phẩm</th><th className="p-3">Danh mục</th><th className="p-3 text-right">Giá bán</th>
                <th className="p-3 text-right">Tồn kho</th><th className="p-3">Trạng thái</th><th className="p-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {res.data.length === 0 && <tr><td colSpan="6" className="p-6 text-center text-gray-500">Không có sản phẩm</td></tr>}
              {res.data.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <img src={imageUrl(p.image)} alt="" className="h-12 w-12 rounded object-cover" />
                      <div>
                        <Link to={`/admin/products/${p.id}`} className="font-medium hover:underline">{p.name}</Link>
                        <p className="text-xs text-gray-500">{p.sku} · {p.brand_name}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3">{p.category_name}</td>
                  <td className="p-3 text-right">
                    {formatPrice(p.sale_price ?? p.base_price)}
                    {p.sale_price != null && <p className="text-xs text-gray-400 line-through">{formatPrice(p.base_price)}</p>}
                  </td>
                  <td className={`p-3 text-right font-medium ${p.total_stock === 0 ? 'text-red-600' : p.total_stock <= 5 ? 'text-orange-600' : ''}`}>{p.total_stock}</td>
                  <td className="p-3">
                    <button onClick={() => toggleStatus(p)}
                      className={`rounded-full px-2 py-0.5 text-xs ${p.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'}`}>
                      {p.status === 'active' ? 'Đang bán' : 'Đã ẩn'}
                    </button>
                  </td>
                  <td className="space-x-3 p-3 text-right whitespace-nowrap">
                    <Link to={`/admin/products/${p.id}`} className="text-blue-600 hover:underline">Sửa / tồn kho</Link>
                    <button onClick={() => remove(p)} className="text-red-600 hover:underline">Xóa</button>
                  </td>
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
