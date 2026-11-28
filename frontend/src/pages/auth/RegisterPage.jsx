import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../../api/client'
import { Alert, AuthCard, Field, useSubmit } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'

export default function RegisterPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '', confirm: '' })
  const [localErr, setLocalErr] = useState('')
  const { run, loading, error, errors } = useSubmit()
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setLocalErr('')
    if (form.password !== form.confirm) return setLocalErr('Mật khẩu nhập lại không khớp')
    const { confirm, ...payload } = form
    const res = await run(() => api.post('/auth/register', payload))
    if (!res) return
    login(res.data.token, res.data.user)
    navigate('/account', { state: { flash: res.message } })
  }

  return (
    <AuthCard showcase eyebrow="Thành viên mới" title="Tạo tài khoản" subtitle="Chỉ mất chưa đến một phút.">
      <form onSubmit={submit} className="mt-8 space-y-4">
        <Alert>{localErr || error}</Alert>
        <Field label="Họ và tên" value={form.full_name} onChange={set('full_name')} error={errors.full_name} required maxLength={100} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} required autoComplete="email" />
          <Field label="Số điện thoại (không bắt buộc)" value={form.phone} onChange={set('phone')} error={errors.phone} placeholder="09xxxxxxxx" />
        </div>
        <Field label="Mật khẩu" type="password" value={form.password} onChange={set('password')} error={errors.password} required autoComplete="new-password" />
        <p className="-mt-2 text-xs text-gray-500">Tối thiểu 8 ký tự, gồm cả chữ và số.</p>
        <Field label="Nhập lại mật khẩu" type="password" value={form.confirm} onChange={set('confirm')} required autoComplete="new-password" />
        <button className="btn-primary h-[52px] w-full text-sm" disabled={loading}>{loading ? 'Đang xử lý…' : 'Đăng ký'}</button>
      </form>
      <p className="mt-8 border-t border-gray-200 pt-6 text-center text-sm text-gray-600">
        Đã có tài khoản? <Link to="/login" className="font-semibold text-gray-900 underline decoration-brand-500 decoration-2 underline-offset-4 hover:text-brand-600">Đăng nhập</Link>
      </p>
    </AuthCard>
  )
}
