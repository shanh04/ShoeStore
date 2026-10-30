import { useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../api/client'
import { Alert, Field, useSubmit } from '../../components/ui'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const { run, loading, error, errors, success } = useSubmit()

  return (
    <div className="flex justify-center px-4 py-12">
      <div className="card w-full max-w-md p-6 sm:p-8">
        <h1 className="text-2xl font-bold">Quên mật khẩu</h1>
        <p className="mt-1 text-sm text-gray-500">Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết đặt lại mật khẩu.</p>
        <form onSubmit={(e) => { e.preventDefault(); run(() => api.post('/auth/forgot-password', { email })) }} className="mt-6 space-y-4">
          <Alert>{error}</Alert>
          <Alert type="success">{success}</Alert>
          <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} required />
          <button className="btn-primary w-full" disabled={loading}>{loading ? 'Đang gửi…' : 'Gửi liên kết'}</button>
        </form>
        <p className="mt-6 text-center text-sm"><Link to="/login" className="text-brand-600 hover:underline">← Quay lại đăng nhập</Link></p>
      </div>
    </div>
  )
}
