import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import api from '../../api/client'
import { Alert, AuthCard, Field, Icon, useSubmit } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import Logo from '../../components/Logo'

/**
 * Dùng cho cả 2 phân hệ:
 *  - admin=false: khách hàng, gọi /auth/login
 *  - admin=true : nội bộ, gọi /admin/auth/login (server từ chối tài khoản khách hàng)
 */
export default function LoginPage({ admin = false }) {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const { run, loading, error, errors } = useSubmit()

  const submit = async (e) => {
    e.preventDefault()
    const res = await run(() => api.post(admin ? '/admin/auth/login' : '/auth/login', form))
    if (!res) return
    login(res.data.token, res.data.user)
    navigate(location.state?.from?.pathname || (admin ? '/admin' : '/'), { replace: true })
  }

  const form_ = (
    <>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <Alert>{error}</Alert>
        <Field label="Email" type="email" value={form.email} error={errors.email} autoComplete="email" required
          onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Field label="Mật khẩu" type="password" value={form.password} error={errors.password} autoComplete="current-password" required
          onChange={(e) => setForm({ ...form, password: e.target.value })} />
        {!admin && (
          <div className="text-right">
            <Link to="/forgot-password" className="link-more text-brand-600 hover:text-gray-900">Quên mật khẩu?</Link>
          </div>
        )}
        <button className="btn-primary h-[52px] w-full text-sm" disabled={loading}>
          {loading ? 'Đang đăng nhập…' : <>Đăng nhập <Icon name="arrow_forward" className="text-lg" /></>}
        </button>
      </form>
      {!admin && (
        <p className="mt-8 border-t border-gray-200 pt-6 text-center text-sm text-gray-600">
          Chưa có tài khoản? <Link to="/register" className="font-semibold text-gray-900 underline decoration-brand-500 decoration-2 underline-offset-4 hover:text-brand-600">Đăng ký ngay</Link>
        </p>
      )}
    </>
  )

  if (admin) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gray-900 px-4">
        <div className="pointer-events-none absolute -bottom-32 -right-32 h-[500px] w-[500px] rounded-full bg-brand-600/25 blur-3xl" />
        <div className="relative w-full max-w-md">
          <div className="mb-6 flex justify-center"><Logo light /></div>
          <div className="rounded-xl bg-white p-6 shadow-2xl sm:p-10">
            <div className="mb-1 flex items-center gap-2"><span className="eyebrow">Khu vực nội bộ</span><span className="h-[2px] w-8 bg-brand-600" /></div>
            <h1 className="font-display text-3xl font-bold uppercase tracking-[-0.03em]">Đăng nhập quản trị</h1>
            <p className="mt-1 text-sm text-gray-600">Dành cho quản trị viên và nhân viên cửa hàng</p>
            {form_}
          </div>
        </div>
      </div>
    )
  }

  return (
    <AuthCard showcase eyebrow="Chào mừng trở lại" title="Đăng nhập" subtitle="Đăng nhập để đặt hàng và theo dõi đơn của bạn.">
      {form_}
    </AuthCard>
  )
}
