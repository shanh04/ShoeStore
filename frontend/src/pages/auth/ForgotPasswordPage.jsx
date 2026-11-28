import { useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../api/client'
import { Alert, AuthCard, Field, useSubmit } from '../../components/ui'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const { run, loading, error, errors, success } = useSubmit()

  return (
    <AuthCard eyebrow="Khôi phục tài khoản" title="Quên mật khẩu"
      subtitle="Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết đặt lại mật khẩu.">
      <form onSubmit={(e) => { e.preventDefault(); run(() => api.post('/auth/forgot-password', { email })) }} className="mt-8 space-y-4">
        <Alert>{error}</Alert>
        <Alert type="success">{success}</Alert>
        <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} required />
        <button className="btn-primary h-[52px] w-full text-sm" disabled={loading}>{loading ? 'Đang gửi…' : 'Gửi liên kết'}</button>
      </form>
      <p className="mt-8 text-center"><Link to="/login" className="link-more">← Quay lại đăng nhập</Link></p>
    </AuthCard>
  )
}
