import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import api from '../../api/client'
import { Alert, Field, useSubmit } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'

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

  const body = (
    <div className="card w-full max-w-md p-6 sm:p-8">
      <h1 className="text-2xl font-bold">{admin ? 'Đăng nhập quản trị' : 'Đăng nhập'}</h1>
      <p className="mt-1 text-sm text-gray-500">{admin ? 'Dành cho quản trị viên và nhân viên cửa hàng' : 'Chào mừng bạn quay lại ShoeStore'}</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Alert>{error}</Alert>
        <Field label="Email" type="email" value={form.email} error={errors.email} autoComplete="email" required
          onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Field label="Mật khẩu" type="password" value={form.password} error={errors.password} autoComplete="current-password" required
          onChange={(e) => setForm({ ...form, password: e.target.value })} />
        {!admin && (
          <div className="text-right text-sm">
            <Link to="/forgot-password" className="text-brand-600 hover:underline">Quên mật khẩu?</Link>
          </div>
        )}
        <button className="btn-primary w-full" disabled={loading}>{loading ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
      </form>
      {!admin && (
        <p className="mt-6 text-center text-sm">
          Chưa có tài khoản? <Link to="/register" className="font-medium text-brand-600 hover:underline">Đăng ký ngay</Link>
        </p>
      )}
    </div>
  )

  return admin ? (
    <div className="flex min-h-screen items-center justify-center bg-gray-900 px-4">{body}</div>
  ) : (
    <div className="flex justify-center px-4 py-12">{body}</div>
  )
}
