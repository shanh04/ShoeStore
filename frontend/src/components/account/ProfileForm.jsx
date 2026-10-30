import { useState } from 'react'
import api from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { formatDate } from '../../utils/format'
import { Alert, Field, useSubmit } from '../ui'

/** Xem + cập nhật thông tin cơ bản. Email, vai trò, mã NV chỉ hiển thị, không cho sửa. */
export default function ProfileForm() {
  const { user, setUser } = useAuth()
  const [form, setForm] = useState({ full_name: user.full_name, phone: user.phone || '' })
  const { run, loading, error, errors, success } = useSubmit()

  const submit = async (e) => {
    e.preventDefault()
    const res = await run(() => api.put('/account/profile', form))
    if (res) setUser(res.data)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Alert>{error}</Alert>
      <Alert type="success">{success}</Alert>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Họ và tên" value={form.full_name} error={errors.full_name}
          onChange={(e) => setForm({ ...form, full_name: e.target.value })} required maxLength={100} />
        <Field label="Số điện thoại" value={form.phone} error={errors.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="09xxxxxxxx" />
        <Field label="Email" value={user.email} disabled />
        <Field label="Vai trò" value={user.role_name} disabled />
        {user.employee_code && <Field label="Mã nhân viên" value={user.employee_code} disabled />}
        <Field label="Ngày tạo" value={formatDate(user.created_at, false)} disabled />
      </div>
      <button className="btn-primary" disabled={loading}>{loading ? 'Đang lưu…' : 'Lưu thay đổi'}</button>
    </form>
  )
}
