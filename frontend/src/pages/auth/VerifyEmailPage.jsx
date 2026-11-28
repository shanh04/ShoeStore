import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../../api/client'
import { Alert, AuthCard } from '../../components/ui'
import Spinner from '../../components/Spinner'
import { useAuth } from '../../context/AuthContext'

export default function VerifyEmailPage() {
  const [params] = useSearchParams()
  const { reload } = useAuth()
  const [result, setResult] = useState(null)
  const sent = useRef(false) // StrictMode gọi effect 2 lần – token chỉ dùng được 1 lần

  useEffect(() => {
    if (sent.current) return
    sent.current = true
    api.post('/auth/verify-email', { token: params.get('token') || '' })
      .then((r) => { setResult({ ok: true, msg: r.message }); reload() })
      .catch((e) => setResult({ ok: false, msg: e.message }))
  }, [params, reload])

  return (
    <AuthCard eyebrow="Tài khoản" title="Xác thực email">
      <div className="mt-6 space-y-4">
        {!result ? <Spinner full /> : <Alert type={result.ok ? 'success' : 'error'}>{result.msg}</Alert>}
        <Link to="/" className="btn-primary w-full">Về trang chủ</Link>
      </div>
    </AuthCard>
  )
}
