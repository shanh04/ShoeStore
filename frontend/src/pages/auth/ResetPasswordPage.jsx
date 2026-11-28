import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../../api/client'
import { Alert, AuthCard, Field, useSubmit } from '../../components/ui'

export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [form, setForm] = useState({ password: '', confirm: '' })
  const [localErr, setLocalErr] = useState('')
  const { run, loading, error, errors, success } = useSubmit()

  const submit = (e) => {
    e.preventDefault()
    setLocalErr('')
    if (form.password !== form.confirm) return setLocalErr('Mật khẩu nhập lại không khớp')
    run(() => api.post('/auth/reset-password', { token, password: form.password }))
  }

  return (
    <AuthCard eyebrow="Khôi phục tài khoản" title="Đặt lại mật khẩu">
        {!token ? (
          <div className="mt-6"><Alert>Liên kết không hợp lệ.</Alert></div>
        ) : success ? (
          <div className="mt-6 space-y-4">
            <Alert type="success">{success}</Alert>
            <Link to="/login" className="btn-primary w-full">Đăng nhập</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Alert>{localErr || error}</Alert>
            <Field label="Mật khẩu mới" type="password" value={form.password} error={errors.password} required autoComplete="new-password"
              onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <Field label="Nhập lại mật khẩu" type="password" value={form.confirm} required autoComplete="new-password"
              onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
            <button className="btn-primary h-[52px] w-full text-sm" disabled={loading}>{loading ? 'Đang xử lý…' : 'Đặt lại mật khẩu'}</button>
          </form>
        )}
    </AuthCard>
  )
}
