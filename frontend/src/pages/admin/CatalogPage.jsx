import { useEffect, useState } from 'react'
import api, { imageUrl } from '../../api/client'
import Spinner from '../../components/Spinner'
import { Alert, Field, useSubmit } from '../../components/ui'

/** Cấu hình cột/trường cho từng loại dữ liệu – dùng chung 1 màn hình CRUD. */
const TYPES = {
  categories: {
    label: 'Danh mục', blank: { name: '', parent_id: '', is_featured: false, sort_order: 0 },
    fields: [['name', 'Tên danh mục'], ['parent_id', 'Danh mục cha', 'parent'], ['sort_order', 'Thứ tự', 'number'], ['is_featured', 'Nổi bật trên trang chủ', 'bool']],
    cols: (r) => [r.name, r.slug, r.is_featured ? '★ Nổi bật' : ''],
  },
  brands: {
    label: 'Thương hiệu', blank: { name: '' },
    fields: [['name', 'Tên thương hiệu']],
    cols: (r) => [r.name, r.slug],
  },
  sizes: {
    label: 'Size', blank: { value: '', sort_order: 0 },
    fields: [['value', 'Giá trị size'], ['sort_order', 'Thứ tự', 'number']],
    cols: (r) => [r.value],
  },
  colors: {
    label: 'Màu sắc', blank: { name: '', hex_code: '#000000' },
    fields: [['name', 'Tên màu'], ['hex_code', 'Mã màu', 'color']],
    cols: (r) => [<span key="c" className="flex items-center gap-2"><span className="h-4 w-4 rounded-full border" style={{ background: r.hex_code }} />{r.name}</span>, r.hex_code],
  },
  banners: {
    label: 'Banner', blank: { title: '', subtitle: '', image: '', link: '', sort_order: 0, is_active: true },
    fields: [['title', 'Tiêu đề'], ['subtitle', 'Mô tả ngắn'], ['image', 'Ảnh', 'image'], ['link', 'Liên kết (VD: /products?categories=sneaker)'], ['sort_order', 'Thứ tự', 'number'], ['is_active', 'Đang hiển thị', 'bool']],
    cols: (r) => [<img key="i" src={imageUrl(r.image)} alt="" className="h-10 w-24 rounded object-cover" />, r.title, r.is_active ? 'Hiển thị' : 'Ẩn'],
  },
}

export default function CatalogPage() {
  const [type, setType] = useState('categories')
  const [rows, setRows] = useState(null)
  const [editing, setEditing] = useState(null) // null | 'new' | id
  const [form, setForm] = useState({})
  const [msg, setMsg] = useState({ type: 'success', text: '' })
  const save = useSubmit()
  const cfg = TYPES[type]

  const load = () => { setRows(null); api.get(`/admin/catalog/${type}`).then((r) => setRows(r.data)) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); setEditing(null); setMsg({ text: '' }) }, [type])

  const open = (row) => {
    save.reset()
    setEditing(row ? row.id : 'new')
    setForm(row ? Object.fromEntries(Object.keys(cfg.blank).map((k) => [k, row[k] ?? ''])) : cfg.blank)
  }
  const submit = async (e) => {
    e.preventDefault()
    const payload = { ...form, parent_id: form.parent_id === '' ? null : form.parent_id }
    const r = await save.run(() => (editing === 'new' ? api.post(`/admin/catalog/${type}`, payload) : api.put(`/admin/catalog/${type}/${editing}`, payload)))
    if (r) { setEditing(null); setMsg({ type: 'success', text: r.message }); load() }
  }
  const remove = async (row) => {
    if (!confirm('Xóa mục này?')) return
    try { const r = await api.delete(`/admin/catalog/${type}/${row.id}`); setMsg({ type: 'success', text: r.message }); load() }
    catch (e) { setMsg({ type: 'error', text: e.message }) }
  }
  const uploadImage = async (e) => {
    const f = e.target.files[0]
    if (!f) return
    const fd = new FormData(); fd.append('image', f)
    const r = await save.run(() => api.post('/admin/uploads', fd), ' ')
    if (r) setForm((x) => ({ ...x, image: r.data.path }))
  }

  const input = ([k, label, kind]) => {
    const err = save.errors[k]
    if (kind === 'bool') return (
      <label key={k} className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={!!form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} />{label}
      </label>
    )
    if (kind === 'parent') return (
      <Field key={k} label={label} error={err}>
        <select className="input" value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })}>
          <option value="">— Không —</option>
          {rows?.filter((r) => r.id !== editing).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </Field>
    )
    if (kind === 'color') return (
      <Field key={k} label={label} error={err}>
        <div className="flex gap-2">
          <input type="color" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value.toUpperCase() })} className="h-10 w-14 rounded border" />
          <input className="input" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
        </div>
      </Field>
    )
    if (kind === 'image') return (
      <Field key={k} label={label} error={err}>
        <div className="flex items-center gap-2">
          {form[k] && <img src={imageUrl(form[k])} alt="" className="h-10 w-20 rounded object-cover" />}
          <input className="input" value={form[k]} placeholder="Đường dẫn hoặc tải ảnh" onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
          <label className="btn-outline cursor-pointer whitespace-nowrap">Tải ảnh<input type="file" accept="image/*" hidden onChange={uploadImage} /></label>
        </div>
      </Field>
    )
    return <Field key={k} label={label} type={kind || 'text'} value={form[k]} error={err} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
  }

  return (
    <div className="space-y-4">
      <h1 className="page-title">Danh mục & thuộc tính</h1>
      <div className="flex flex-wrap gap-2">
        {Object.entries(TYPES).map(([k, t]) => (
          <button key={k} onClick={() => setType(k)} className={`rounded-lg px-4 py-2 text-sm ${k === type ? 'bg-gray-900 text-white' : 'bg-white hover:bg-gray-200'}`}>{t.label}</button>
        ))}
      </div>
      <Alert type={msg.type}>{msg.text}</Alert>

      <div className="card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">{cfg.label}</h2>
          {editing === null && <button className="btn-primary" onClick={() => open(null)}>+ Thêm {cfg.label.toLowerCase()}</button>}
        </div>

        {editing !== null && (
          <form onSubmit={submit} className="mb-4 space-y-3 rounded-[10px] border border-gray-900/[0.08] p-4">
            <Alert>{save.error}</Alert>
            <div className="grid gap-3 md:grid-cols-2">{cfg.fields.map(input)}</div>
            <div className="flex gap-2">
              <button className="btn-primary" disabled={save.loading}>Lưu</button>
              <button type="button" className="btn-outline" onClick={() => setEditing(null)}>Hủy</button>
            </div>
          </form>
        )}

        {!rows ? <Spinner full /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-gray-100">
                {rows.map((r) => (
                  <tr key={r.id}>
                    {cfg.cols(r).map((c, i) => <td key={i} className="p-2">{c}</td>)}
                    <td className="p-2 text-xs text-gray-500">{type !== 'banners' && `${r.usage_count} đang dùng`}</td>
                    <td className="space-x-3 p-2 text-right whitespace-nowrap">
                      <button className="text-brand-600 hover:underline" onClick={() => open(r)}>Sửa</button>
                      <button className="text-red-600 hover:underline" onClick={() => remove(r)}>Xóa</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
