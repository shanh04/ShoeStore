import { useState } from 'react'
import api from '../../api/client'
import { Alert, Field, useSubmit } from '../ui'

const empty = { current_password: '', new_password: '', confirm: '' }

export default function PasswordForm() {
  const [form, setForm] = useState(empty)
  const [localErr, setLocalErr] = useState('')
  const { run, loading, error, errors, success } = useSubmit()
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setLocalErr('')
    if (form.new_password !== form.confirm) return setLocalErr('Mật khẩu nhập lại không khớp')
    const res = await run(() => api.put('/account/password', { current_password: form.current_password, new_password: form.new_password }))
    if (res) setForm(empty)
  }

  return (
    <form onSubmit={submit} className="max-w-md space-y-4">
      <Alert>{localErr || error}</Alert>
      <Alert type="success">{success}</Alert>
      <Field label="Mật khẩu hiện tại" type="password" value={form.current_password} onChange={set('current_password')}
        error={errors.current_password} required autoComplete="current-password" />
      <Field label="Mật khẩu mới" type="password" value={form.new_password} onChange={set('new_password')}
        error={errors.new_password} required autoComplete="new-password" />
      <p className="-mt-2 text-xs text-gray-500">Tối thiểu 8 ký tự, gồm cả chữ và số.</p>
      <Field label="Nhập lại mật khẩu mới" type="password" value={form.confirm} onChange={set('confirm')} required autoComplete="new-password" />
      <button className="btn-primary" disabled={loading}>{loading ? 'Đang xử lý…' : 'Đổi mật khẩu'}</button>
    </form>
  )
}
