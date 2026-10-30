import { useEffect, useState } from 'react'
import api from '../../api/client'
import Spinner from '../../components/Spinner'
import { Alert, Field, useSubmit } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { formatDate } from '../../utils/format'

const ROLES = { admin: 'Quản trị viên', staff: 'Nhân viên' }
const PERMS = [
  ['Quản lý sản phẩm, danh mục, tồn kho', true, true],
  ['Xử lý đơn hàng', true, true],
  ['Xem khách hàng & lịch sử mua', true, true],
  ['Khóa/mở khóa tài khoản', false, true],
  ['Quản lý nhân viên & phân quyền', false, true],
  ['Dashboard & báo cáo doanh thu', false, true],
]

/** Quản lý nhân viên & phân quyền (chỉ admin – server cũng chặn bằng role:admin). */
export default function StaffPage() {
  const { user } = useAuth()
  const [list, setList] = useState(null)
  const [editing, setEditing] = useState(null) // null | 'new' | user
  const [form, setForm] = useState({})
  const [msg, setMsg] = useState({ type: 'success', text: '' })
  const save = useSubmit()

  const load = () => api.get('/admin/staff').then((r) => setList(r.data))
  useEffect(() => { load() }, [])

  const open = (s) => {
    save.reset()
    setEditing(s || 'new')
    setForm(s ? { full_name: s.full_name, phone: s.phone || '', role: s.role } : { full_name: '', email: '', phone: '', password: '', role: 'staff' })
  }
  const submit = async (e) => {
    e.preventDefault()
    const r = await save.run(() => (editing === 'new' ? api.post('/admin/staff', form) : api.put(`/admin/staff/${editing.id}`, form)))
    if (r) { setEditing(null); setMsg({ type: 'success', text: r.message }); load() }
  }
  const run = async (fn) => {
    try { const r = await fn(); setMsg({ type: 'success', text: r.message }); load() } catch (e) { setMsg({ type: 'error', text: e.message }) }
  }
  const toggleLock = (s) => confirm(`${s.status === 'active' ? 'Khóa' : 'Mở khóa'} tài khoản ${s.full_name}?`)
    && run(() => api.patch(`/admin/users/${s.id}/status`, { status: s.status === 'active' ? 'locked' : 'active' }))
  const resetPw = (s) => {
    const pw = prompt(`Mật khẩu mới cho ${s.full_name} (≥ 8 ký tự, gồm chữ và số):`)
    if (pw) run(() => api.post(`/admin/staff/${s.id}/reset-password`, { password: pw }))
  }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Nhân viên & phân quyền</h1>
        {!editing && <button className="btn-primary" onClick={() => open(null)}>+ Thêm nhân viên</button>}
      </div>
      <Alert type={msg.type}>{msg.text}</Alert>

      {editing && (
        <form onSubmit={submit} className="card space-y-4 p-4">
          <h2 className="font-semibold">{editing === 'new' ? 'Tạo tài khoản nhân viên' : `Sửa: ${editing.full_name} (${editing.employee_code})`}</h2>
          <Alert>{save.error}</Alert>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Họ tên *" value={form.full_name} onChange={set('full_name')} error={save.errors.full_name} required />
            <Field label="Số điện thoại" value={form.phone} onChange={set('phone')} error={save.errors.phone} />
            {editing === 'new' && <>
              <Field label="Email đăng nhập *" type="email" value={form.email} onChange={set('email')} error={save.errors.email} required />
              <Field label="Mật khẩu ban đầu *" type="password" value={form.password} onChange={set('password')} error={save.errors.password} required autoComplete="new-password" />
            </>}
            <Field label="Vai trò *" error={save.errors.role}>
              <select className="input" value={form.role} onChange={set('role')} disabled={editing !== 'new' && editing.id === user.id}>
                {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
          </div>
          {editing === 'new' && <p className="text-xs text-gray-500">Mã nhân viên được hệ thống tự cấp.</p>}
          <div className="flex gap-2">
            <button className="btn-primary" disabled={save.loading}>Lưu</button>
            <button type="button" className="btn-outline" onClick={() => setEditing(null)}>Hủy</button>
          </div>
        </form>
      )}

      <div className="card overflow-x-auto">
        {!list ? <Spinner full /> : (
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-gray-50 text-left text-gray-600">
              <tr><th className="p-3">Mã NV</th><th className="p-3">Họ tên</th><th className="p-3">Email / SĐT</th><th className="p-3">Vai trò</th><th className="p-3">Hoạt động gần nhất</th><th className="p-3">Trạng thái</th><th className="p-3"></th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {list.map((s) => (
                <tr key={s.id}>
                  <td className="p-3 font-mono">{s.employee_code}</td>
                  <td className="p-3 font-medium">{s.full_name}{s.id === user.id && <span className="ml-1 text-xs text-gray-500">(bạn)</span>}</td>
                  <td className="p-3">{s.email}<p className="text-xs text-gray-500">{s.phone || '—'}</p></td>
                  <td className="p-3"><span className={`rounded px-2 py-0.5 text-xs ${s.role === 'admin' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}`}>{ROLES[s.role]}</span></td>
                  <td className="p-3">{s.last_active_at ? formatDate(s.last_active_at) : '—'}</td>
                  <td className="p-3">{s.status === 'active' ? <span className="text-green-700">Hoạt động</span> : <span className="text-red-600">Đã khóa</span>}</td>
                  <td className="space-x-3 whitespace-nowrap p-3 text-right">
                    <button className="text-blue-600 hover:underline" onClick={() => open(s)}>Sửa / phân quyền</button>
                    {s.id !== user.id && <>
                      <button className="text-gray-700 hover:underline" onClick={() => resetPw(s)}>Đặt lại MK</button>
                      <button className="text-red-600 hover:underline" onClick={() => toggleLock(s)}>{s.status === 'active' ? 'Khóa' : 'Mở khóa'}</button>
                    </>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card overflow-x-auto p-4">
        <h2 className="mb-2 font-semibold">Bảng phân quyền</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-gray-600"><tr><th className="p-2">Chức năng</th><th className="p-2 text-center">Nhân viên</th><th className="p-2 text-center">Quản trị viên</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {PERMS.map(([f, staff, admin]) => (
              <tr key={f}><td className="p-2">{f}</td><td className="p-2 text-center">{staff ? '✔' : '—'}</td><td className="p-2 text-center">{admin ? '✔' : '—'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
