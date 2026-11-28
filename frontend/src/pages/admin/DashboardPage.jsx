import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import api from '../../api/client'
import Spinner from '../../components/Spinner'
import { Alert } from '../../components/ui'
import { formatPrice, ORDER_STATUS } from '../../utils/format'

// Một chuỗi dữ liệu -> một màu duy nhất (không cần chú giải, tiêu đề đã gọi tên)
const SERIES = '#ff5e1e'
const iso = (d) => d.toISOString().slice(0, 10)
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d) }
const PRESETS = [['7 ngày', 6, 'day'], ['30 ngày', 29, 'day'], ['12 tuần', 83, 'week'], ['12 tháng', 364, 'month']]
const compact = (v) => (v >= 1e9 ? `${(v / 1e9).toFixed(1)} tỷ` : v >= 1e6 ? `${(v / 1e6).toFixed(1)} tr` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : v)
const periodLabel = (p, g) => (g === 'month' ? p.split('-').reverse().join('/') : p.slice(8, 10) + '/' + p.slice(5, 7))

export default function DashboardPage() {
  const [range, setRange] = useState({ from: daysAgo(29), to: iso(new Date()), group: 'day' })
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [showTable, setShowTable] = useState(false)

  useEffect(() => {
    setData(null)
    const p = { params: range }
    Promise.all([
      api.get('/admin/reports/summary', p), api.get('/admin/reports/revenue', p),
      api.get('/admin/reports/top-products', { params: { ...range, limit: 8 } }), api.get('/admin/reports/low-stock'),
    ]).then(([s, r, t, l]) => setData({ summary: s.data, revenue: r.data.series, top: t.data, low: l.data }))
      .catch((e) => setError(e.message))
  }, [range])

  const s = data?.summary
  const maxTop = Math.max(1, ...(data?.top.map((t) => t.quantity) || [1]))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Tổng quan</h1>
        {/* Bộ lọc thời gian: một hàng phía trên toàn bộ biểu đồ */}
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {PRESETS.map(([l, n, g]) => {
            const active = range.from === daysAgo(n) && range.to === iso(new Date()) && range.group === g
            return <button key={l} onClick={() => setRange({ from: daysAgo(n), to: iso(new Date()), group: g })}
              className={active ? 'chip-active' : 'chip'}>{l}</button>
          })}
          <input type="date" className="input w-auto py-1.5" value={range.from} max={range.to} onChange={(e) => setRange({ ...range, from: e.target.value })} />
          <span>–</span>
          <input type="date" className="input w-auto py-1.5" value={range.to} min={range.from} onChange={(e) => setRange({ ...range, to: e.target.value })} />
          <select className="input w-auto py-1.5" value={range.group} onChange={(e) => setRange({ ...range, group: e.target.value })}>
            <option value="day">Theo ngày</option><option value="week">Theo tuần</option><option value="month">Theo tháng</option>
          </select>
        </div>
      </div>
      <Alert>{error}</Alert>
      {!data ? <Spinner full /> : (
        <>
          {s.pending_orders_now > 0 && (
            <Alert type="warning">Có <b>{s.pending_orders_now}</b> đơn đang chờ xác nhận. <Link to="/admin/orders?status=pending" className="font-semibold underline">Xử lý ngay</Link></Alert>
          )}

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Doanh thu (đơn hoàn thành)" value={formatPrice(s.revenue)} sub={`TB ${formatPrice(s.avg_order_value)}/đơn`} />
            <Stat label="Đơn hoàn thành" value={s.completed_orders} sub={`${s.items_sold} đôi đã bán`} />
            <Stat label="Đơn đã hủy" value={s.cancelled_orders}
              sub={s.total_orders ? `${Math.round((s.cancelled_orders / s.total_orders) * 100)}% tổng số đơn` : '—'} />
            <Stat label="Khách hàng mới" value={s.new_customers} sub={`${s.total_orders} đơn trong kỳ`} />
          </div>

          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="card-title">Doanh thu {range.group === 'day' ? 'theo ngày' : range.group === 'week' ? 'theo tuần' : 'theo tháng'}</h2>
              <button className="text-sm text-brand-600 hover:underline" onClick={() => setShowTable(!showTable)}>{showTable ? 'Xem biểu đồ' : 'Xem dạng bảng'}</button>
            </div>
            {showTable ? (
              <div className="max-h-80 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-white text-left text-gray-600"><tr><th className="p-2">Kỳ</th><th className="p-2 text-right">Doanh thu</th><th className="p-2 text-right">Đơn</th><th className="p-2 text-right">Hoàn thành</th><th className="p-2 text-right">Hủy</th></tr></thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.revenue.map((r) => (
                      <tr key={r.period}><td className="p-2">{periodLabel(r.period, range.group)}</td><td className="p-2 text-right">{formatPrice(r.revenue)}</td>
                        <td className="p-2 text-right">{r.orders}</td><td className="p-2 text-right">{r.completed}</td><td className="p-2 text-right">{r.cancelled}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.revenue} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap={2}>
                    <CartesianGrid vertical={false} stroke="#e7e8e9" />
                    <XAxis dataKey="period" tickFormatter={(p) => periodLabel(p, range.group)} tick={{ fontSize: 12, fill: '#5c5a57' }} axisLine={false} tickLine={false} minTickGap={16} />
                    <YAxis tickFormatter={compact} tick={{ fontSize: 12, fill: '#5c5a57' }} axisLine={false} tickLine={false} width={48} />
                    <Tooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }} content={<RevenueTip group={range.group} />} />
                    <Bar dataKey="revenue" fill={SERIES} radius={[4, 4, 0, 0]} maxBarSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card p-5">
              <h2 className="mb-4 card-title">Top sản phẩm bán chạy (số đôi)</h2>
              {data.top.length === 0 ? <p className="text-sm text-gray-500">Chưa có đơn hoàn thành trong kỳ.</p> : (
                <ul className="space-y-3">
                  {data.top.map((t, i) => (
                    <li key={t.product_id ?? i} className="text-sm">
                      <div className="flex justify-between gap-2">
                        <span className="truncate">{i + 1}. {t.product_name}</span>
                        <span className="shrink-0 text-gray-600"><b className="text-gray-900">{t.quantity}</b> · {formatPrice(t.revenue)}</span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-gray-100" title={`${t.quantity} đôi`}>
                        <div className="h-2 rounded-full" style={{ width: `${(t.quantity / maxTop) * 100}%`, background: SERIES }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-5">
              <div className="card p-5">
                <h2 className="mb-4 card-title">Đơn hàng theo trạng thái</h2>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {Object.entries(ORDER_STATUS).map(([k, v]) => (
                    <Link key={k} to={`/admin/orders?status=${k}&from=${range.from}&to=${range.to}`} className="rounded-[10px] border border-gray-900/[0.08] p-3 hover:border-gray-900">
                      <p className="text-xs text-gray-500">{v.label}</p><p className="font-display text-xl font-bold">{s.by_status[k] || 0}</p>
                    </Link>
                  ))}
                </div>
              </div>
              <div className="card p-5">
                <h2 className="mb-4 card-title">Sắp hết hàng (≤ 3)</h2>
                {data.low.length === 0 ? <p className="text-sm text-gray-500">Không có biến thể nào sắp hết.</p> : (
                  <ul className="max-h-60 divide-y divide-gray-100 overflow-y-auto text-sm">
                    {data.low.map((v) => (
                      <li key={v.id} className="flex justify-between gap-2 py-2">
                        <Link to={`/admin/products/${v.product_id}`} className="truncate hover:underline">{v.product_name} <span className="text-gray-500">– {v.color_name} / {v.size}</span></Link>
                        <span className={`shrink-0 font-medium ${v.stock === 0 ? 'text-red-600' : 'text-orange-600'}`}>{v.stock === 0 ? 'Hết' : `Còn ${v.stock}`}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
          <p className="text-xs text-gray-500">Doanh thu chỉ tính đơn đã hoàn thành, theo ngày đặt hàng.</p>
        </>
      )}
    </div>
  )
}

function Stat({ label, value, sub }) {
  return (
    <div className="card relative overflow-hidden p-5">
      <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gray-900 via-gray-900 to-brand-500" />
      <p className="font-display text-[11px] font-bold uppercase tracking-[0.12em] text-gray-500">{label}</p>
      <p className="mt-2 font-display text-2xl font-bold tracking-tight lg:text-3xl">{value}</p>
      {sub && <p className="mt-1 text-xs text-gray-500">{sub}</p>}
    </div>
  )
}

function RevenueTip({ active, payload, group }) {
  if (!active || !payload?.length) return null
  const r = payload[0].payload
  return (
    <div className="rounded-[10px] border border-gray-900/[0.08] bg-white p-3 text-sm shadow">
      <p className="font-semibold">{group === 'week' ? `Tuần từ ${periodLabel(r.period, 'day')}` : periodLabel(r.period, group)}</p>
      <p>Doanh thu: <b>{formatPrice(r.revenue)}</b></p>
      <p className="text-gray-600">{r.orders} đơn · {r.completed} hoàn thành · {r.cancelled} hủy</p>
    </div>
  )
}
