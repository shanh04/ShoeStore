import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api, { imageUrl } from '../../api/client'
import Spinner from '../../components/Spinner'
import { Alert, Field, useSubmit } from '../../components/ui'
import { formatDate } from '../../utils/format'

const empty = {
  name: '', sku: '', category_id: '', brand_id: '', base_price: '', sale_price: '',
  material: '', description: '', size_guide: '', status: 'active', is_featured: false,
}

/** Thêm mới (/admin/products/new) hoặc sửa (/admin/products/:id) – kèm ảnh, biến thể, tồn kho. */
export default function ProductFormPage() {
  const { id } = useParams()
  const isNew = id === 'new'
  const navigate = useNavigate()
  const [opts, setOpts] = useState(null)
  const [product, setProduct] = useState(null)
  const [form, setForm] = useState(empty)
  const save = useSubmit()

  useEffect(() => {
    api.get('/filters').then((r) => setOpts(r.data))
    if (!isNew) {
      api.get(`/admin/products/${id}`).then((r) => {
        setProduct(r.data)
        setForm(Object.fromEntries(Object.keys(empty).map((k) => [k, r.data[k] ?? ''])))
      })
    } else {
      setProduct(null)
      setForm(empty)
    }
  }, [id, isNew])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    const payload = { ...form, sale_price: form.sale_price === '' ? null : form.sale_price }
    const r = await save.run(() => (isNew ? api.post('/admin/products', payload) : api.put(`/admin/products/${id}`, payload)))
    if (!r) return
    if (isNew) navigate(`/admin/products/${r.data.id}`, { replace: true })
    else setProduct(r.data)
  }

  if (!opts || (!isNew && !product)) return <Spinner full />

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/admin/products" className="text-sm text-gray-500 hover:underline">← Sản phẩm</Link>
        <h1 className="text-2xl font-bold">{isNew ? 'Thêm sản phẩm' : product.name}</h1>
        {!isNew && product.status === 'active' && (
          <a href={`/products/${product.slug}`} target="_blank" rel="noreferrer" className="text-sm text-blue-600 hover:underline">Xem trên web ↗</a>
        )}
      </div>

      <form onSubmit={submit} className="card space-y-4 p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Thông tin chung</h2>
        <Alert>{save.error}</Alert>
        <Alert type="success">{save.success}</Alert>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Tên sản phẩm *" value={form.name} onChange={set('name')} error={save.errors.name} required />
          <Field label="Mã SKU *" value={form.sku} onChange={set('sku')} error={save.errors.sku} required placeholder="VD: SP0100" />
          <Field label="Danh mục *" error={save.errors.category_id}>
            <select className="input" value={form.category_id} onChange={set('category_id')} required>
              <option value="">-- Chọn --</option>
              {opts.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Thương hiệu *" error={save.errors.brand_id}>
            <select className="input" value={form.brand_id} onChange={set('brand_id')} required>
              <option value="">-- Chọn --</option>
              {opts.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="Giá gốc (đ) *" type="number" min="0" step="1000" value={form.base_price} onChange={set('base_price')} error={save.errors.base_price} required />
          <Field label="Giá khuyến mãi (đ)" type="number" min="0" step="1000" value={form.sale_price} onChange={set('sale_price')} error={save.errors.sale_price} />
          <Field label="Chất liệu" value={form.material} onChange={set('material')} error={save.errors.material} className="md:col-span-2" />
          <Field label="Mô tả" as="textarea" rows="5" value={form.description} onChange={set('description')} error={save.errors.description} className="md:col-span-2" />
          <Field label="Hướng dẫn chọn size" as="textarea" rows="3" value={form.size_guide} onChange={set('size_guide')} error={save.errors.size_guide} className="md:col-span-2" />
        </div>
        <div className="flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.status === 'active'} onChange={(e) => setForm({ ...form, status: e.target.checked ? 'active' : 'hidden' })} />
            Hiển thị trên website
          </label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={!!form.is_featured} onChange={set('is_featured')} />Sản phẩm nổi bật</label>
        </div>
        <button className="btn-primary" disabled={save.loading}>{save.loading ? 'Đang lưu…' : isNew ? 'Tạo sản phẩm' : 'Lưu thay đổi'}</button>
        {isNew && <p className="text-sm text-gray-500">Sau khi tạo, bạn có thể tải ảnh và thêm biến thể size/màu.</p>}
      </form>

      {!isNew && (
        <>
          <ImagesSection product={product} colors={opts.colors} onChange={(images) => setProduct({ ...product, images })} />
          <VariantsSection product={product} opts={opts} onChange={(variants) => setProduct({ ...product, variants })} />
          <StockHistory productId={product.id} version={product.variants} />
        </>
      )}
    </div>
  )
}

function ImagesSection({ product, colors, onChange }) {
  const [colorId, setColorId] = useState('')
  const up = useSubmit()

  const upload = async (e) => {
    const files = [...e.target.files]
    e.target.value = ''
    if (!files.length) return
    const fd = new FormData()
    files.forEach((f) => fd.append('images[]', f))
    if (colorId) fd.append('color_id', colorId)
    const r = await up.run(() => api.post(`/admin/products/${product.id}/images`, fd))
    if (r) onChange(r.data)
  }
  const act = async (fn) => { const r = await up.run(fn); if (r) onChange(r.data) }

  return (
    <section className="card space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Hình ảnh ({product.images.length})</h2>
        <div className="flex flex-wrap items-center gap-2">
          <select className="input w-auto" value={colorId} onChange={(e) => setColorId(e.target.value)}>
            <option value="">Ảnh chung</option>
            {colors.map((c) => <option key={c.id} value={c.id}>Ảnh màu {c.name}</option>)}
          </select>
          <label className="btn-primary cursor-pointer">
            {up.loading ? 'Đang tải…' : 'Tải ảnh lên'}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={upload} disabled={up.loading} />
          </label>
        </div>
      </div>
      <p className="text-xs text-gray-500">JPG, PNG, WEBP, GIF · tối đa 3MB/ảnh · tối đa 12 ảnh.</p>
      <Alert>{up.error}</Alert>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {product.images.map((im) => (
          <div key={im.id} className={`relative overflow-hidden rounded-lg border-2 ${im.is_primary ? 'border-brand-500' : 'border-gray-200'}`}>
            <img src={imageUrl(im.path)} alt="" className="aspect-square w-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/60 px-2 py-1 text-xs text-white">
              {im.is_primary ? <span>Ảnh đại diện</span>
                : <button onClick={() => act(() => api.patch(`/admin/products/${product.id}/images/${im.id}/primary`))}>Đặt đại diện</button>}
              <button onClick={() => confirm('Xóa ảnh này?') && act(() => api.delete(`/admin/products/${product.id}/images/${im.id}`))}>Xóa</button>
            </div>
            {im.color_id && <span className="absolute left-1 top-1 rounded bg-white/90 px-1 text-[10px]">{colors.find((c) => c.id === im.color_id)?.name}</span>}
          </div>
        ))}
      </div>
    </section>
  )
}

function VariantsSection({ product, opts, onChange }) {
  const [gen, setGen] = useState({ size_ids: [], color_ids: [], stock: 0 })
  const [edits, setEdits] = useState({}) // variant_id -> {stock, price_override}
  const [note, setNote] = useState('')
  const act = useSubmit()

  const toggle = (k, v) => setGen({ ...gen, [k]: gen[k].includes(v) ? gen[k].filter((x) => x !== v) : [...gen[k], v] })
  const done = (r) => { if (r) { onChange(r.data); setEdits({}) } }

  const generate = async () => done(await act.run(() => api.post(`/admin/products/${product.id}/variants`, gen)))
  const saveStock = async () => {
    const items = Object.entries(edits).map(([vid, e]) => {
      const v = product.variants.find((x) => x.id === +vid)
      return {
        variant_id: +vid,
        stock: e.stock ?? v.stock,
        price_override: (e.price_override ?? v.price_override ?? '') === '' ? null : e.price_override ?? v.price_override,
      }
    })
    done(await act.run(() => api.patch(`/admin/products/${product.id}/stock`, { items, note })))
    setNote('')
  }
  const del = async (v) => confirm(`Xóa biến thể size ${v.size} – ${v.color_name}?`) && done(await act.run(() => api.delete(`/admin/variants/${v.id}`)))

  const edit = (vid, k, val) => setEdits({ ...edits, [vid]: { ...edits[vid], [k]: val } })
  const dirty = Object.keys(edits).length > 0

  // Gom theo màu cho dễ nhìn
  const byColor = product.variants.reduce((m, v) => ((m[v.color_name] ||= []).push(v), m), {})

  return (
    <section className="card space-y-4 p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Biến thể & tồn kho <span className="text-sm font-normal text-gray-500">(tổng tồn: {product.variants.reduce((s, v) => s + v.stock, 0)})</span></h2>
      <Alert>{act.error}</Alert>
      <Alert type="success">{act.success}</Alert>

      <details className="rounded-lg border border-gray-200 p-3">
        <summary className="cursor-pointer text-sm font-medium">+ Tạo biến thể hàng loạt (size × màu)</summary>
        <div className="mt-3 space-y-3">
          <div>
            <p className="label">Size</p>
            <div className="flex flex-wrap gap-2">
              {opts.sizes.map((s) => (
                <button key={s.id} type="button" onClick={() => toggle('size_ids', s.id)}
                  className={`rounded border px-3 py-1 text-sm ${gen.size_ids.includes(s.id) ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300'}`}>{s.value}</button>
              ))}
              <button type="button" className="text-xs text-blue-600" onClick={() => setGen({ ...gen, size_ids: opts.sizes.map((s) => s.id) })}>Chọn tất cả</button>
            </div>
          </div>
          <div>
            <p className="label">Màu</p>
            <div className="flex flex-wrap gap-2">
              {opts.colors.map((c) => (
                <button key={c.id} type="button" onClick={() => toggle('color_ids', c.id)}
                  className={`flex items-center gap-1 rounded border px-2 py-1 text-sm ${gen.color_ids.includes(c.id) ? 'border-gray-900 ring-1 ring-gray-900' : 'border-gray-300'}`}>
                  <span className="h-3 w-3 rounded-full border" style={{ background: c.hex_code }} />{c.name}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-end gap-3">
            <Field label="Tồn ban đầu mỗi biến thể" type="number" min="0" value={gen.stock} onChange={(e) => setGen({ ...gen, stock: e.target.value })} className="w-48" />
            <button type="button" className="btn-primary" disabled={!gen.size_ids.length || !gen.color_ids.length || act.loading} onClick={generate}>
              Tạo {gen.size_ids.length * gen.color_ids.length} biến thể
            </button>
          </div>
        </div>
      </details>

      {product.variants.length === 0 ? <p className="text-sm text-gray-500">Chưa có biến thể nào.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-gray-50 text-left text-gray-600">
              <tr><th className="p-2">Màu</th><th className="p-2">Size</th><th className="p-2">SKU</th><th className="p-2">Tồn kho</th><th className="p-2">Giá riêng (đ)</th><th className="p-2"></th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {Object.entries(byColor).map(([color, list]) => list.map((v, k) => (
                <tr key={v.id} className={edits[v.id] ? 'bg-yellow-50' : ''}>
                  <td className="p-2">{k === 0 && <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full border" style={{ background: v.hex_code }} />{color}</span>}</td>
                  <td className="p-2 font-medium">{v.size}</td>
                  <td className="p-2 text-xs text-gray-500">{v.sku}</td>
                  <td className="p-2">
                    <input type="number" min="0" className={`input w-24 py-1 ${(edits[v.id]?.stock ?? v.stock) == 0 ? 'text-red-600' : ''}`}
                      value={edits[v.id]?.stock ?? v.stock} onChange={(e) => edit(v.id, 'stock', e.target.value)} />
                  </td>
                  <td className="p-2">
                    <input type="number" min="0" step="1000" className="input w-32 py-1" placeholder="Theo SP"
                      value={edits[v.id]?.price_override ?? v.price_override ?? ''} onChange={(e) => edit(v.id, 'price_override', e.target.value)} />
                  </td>
                  <td className="p-2 text-right"><button className="text-xs text-red-600 hover:underline" onClick={() => del(v)}>Xóa</button></td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      )}
      {dirty && (
        <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-gray-200 bg-white pt-3">
          <input className="input max-w-xs" placeholder="Ghi chú (VD: nhập hàng đợt 3)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="btn-accent" disabled={act.loading} onClick={saveStock}>Lưu {Object.keys(edits).length} thay đổi tồn kho</button>
          <button className="btn-outline" onClick={() => setEdits({})}>Hủy</button>
        </div>
      )}
    </section>
  )
}

const REASON = { import: 'Nhập kho', adjust: 'Điều chỉnh', order: 'Bán hàng', cancel: 'Hoàn kho (hủy đơn)' }

function StockHistory({ productId, version }) {
  const [rows, setRows] = useState(null)
  useEffect(() => {
    api.get('/admin/stock-movements', { params: { product_id: productId, per_page: 20 } }).then((r) => setRows(r.data)).catch(() => setRows([]))
  }, [productId, version])
  if (!rows?.length) return null
  return (
    <section className="card p-4 sm:p-6">
      <h2 className="mb-3 text-lg font-semibold">Lịch sử kho gần đây</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-gray-600"><tr><th className="p-2">Thời gian</th><th className="p-2">Biến thể</th><th className="p-2">Thay đổi</th><th className="p-2">Lý do</th><th className="p-2">Người thực hiện</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((m) => (
              <tr key={m.id}>
                <td className="p-2">{formatDate(m.created_at)}</td>
                <td className="p-2">{m.color_name} / {m.size}</td>
                <td className={`p-2 font-medium ${m.change_qty > 0 ? 'text-green-700' : 'text-red-600'}`}>{m.change_qty > 0 ? '+' : ''}{m.change_qty}</td>
                <td className="p-2">{REASON[m.reason]}{m.note && <span className="text-gray-500"> – {m.note}</span>}</td>
                <td className="p-2">{m.user_name || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
