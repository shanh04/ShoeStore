import { useEffect, useState } from 'react'
import api from '../../api/client'
import Spinner from '../../components/Spinner'
import { Alert, Field, useSubmit } from '../../components/ui'

const blank = { recipient_name: '', phone: '', province: '', district: '', ward: '', street: '', is_default: false }

export default function AddressesPage() {
  const [list, setList] = useState(null)
  const [editing, setEditing] = useState(null) // null | 'new' | id
  const [form, setForm] = useState(blank)
  const save = useSubmit()
  const action = useSubmit()

  useEffect(() => {
    api.get('/account/addresses').then((r) => setList(r.data)).catch(() => setList([]))
  }, [])

  const open = (addr) => {
    save.reset()
    setEditing(addr ? addr.id : 'new')
    setForm(addr ? { ...addr } : blank)
  }

  const submit = async (e) => {
    e.preventDefault()
    const res = await save.run(() =>
      editing === 'new' ? api.post('/account/addresses', form) : api.put(`/account/addresses/${editing}`, form))
    if (!res) return
    const r = await api.get('/account/addresses')
    setList(r.data)
    setEditing(null)
  }

  const remove = async (id) => {
    if (!confirm('Xóa địa chỉ này?')) return
    const res = await action.run(() => api.delete(`/account/addresses/${id}`))
    if (res) setList(res.data)
  }

  const makeDefault = async (id) => {
    const res = await action.run(() => api.patch(`/account/addresses/${id}/default`))
    if (res) setList(res.data)
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  if (!list) return <Spinner full />

  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="card-title">Sổ địa chỉ</h2>
        {editing === null && <button className="btn-primary" onClick={() => open(null)}>+ Thêm địa chỉ</button>}
      </div>
      <div className="mt-3"><Alert>{action.error}</Alert></div>

      {editing !== null && (
        <form onSubmit={submit} className="mt-4 space-y-4 rounded-[10px] border border-gray-900/[0.08] p-4">
          <Alert>{save.error}</Alert>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Họ tên người nhận" value={form.recipient_name} onChange={set('recipient_name')} error={save.errors.recipient_name} required />
            <Field label="Số điện thoại" value={form.phone} onChange={set('phone')} error={save.errors.phone} required />
            <Field label="Tỉnh / Thành phố" value={form.province} onChange={set('province')} error={save.errors.province} required />
            <Field label="Quận / Huyện" value={form.district} onChange={set('district')} error={save.errors.district} required />
            <Field label="Phường / Xã" value={form.ward} onChange={set('ward')} error={save.errors.ward} required />
            <Field label="Số nhà, tên đường" value={form.street} onChange={set('street')} error={save.errors.street} required />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!form.is_default} onChange={(e) => setForm({ ...form, is_default: e.target.checked })} />
            Đặt làm địa chỉ mặc định
          </label>
          <div className="flex gap-2">
            <button className="btn-primary" disabled={save.loading}>{save.loading ? 'Đang lưu…' : 'Lưu địa chỉ'}</button>
            <button type="button" className="btn-outline" onClick={() => setEditing(null)}>Hủy</button>
          </div>
        </form>
      )}

      <ul className="mt-4 divide-y divide-gray-100">
        {list.length === 0 && <li className="py-6 text-center text-sm text-gray-500">Bạn chưa lưu địa chỉ nào.</li>}
        {list.map((a) => (
          <li key={a.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="text-sm">
              <p className="font-medium">
                {a.recipient_name} · {a.phone}
                {a.is_default && <span className="ml-2 rounded bg-brand-100 px-2 py-0.5 text-xs text-brand-700">Mặc định</span>}
              </p>
              <p className="text-gray-600">{a.street}, {a.ward}, {a.district}, {a.province}</p>
            </div>
            <div className="flex gap-3 text-sm">
              {!a.is_default && <button className="text-gray-700 hover:underline" onClick={() => makeDefault(a.id)}>Đặt mặc định</button>}
              <button className="text-brand-600 hover:underline" onClick={() => open(a)}>Sửa</button>
              <button className="text-red-600 hover:underline" onClick={() => remove(a.id)}>Xóa</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
