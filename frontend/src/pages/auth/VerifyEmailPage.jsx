import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../../api/client'
import { Alert } from '../../components/ui'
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
    <div className="flex justify-center px-4 py-12">
      <div className="card w-full max-w-md space-y-4 p-6 text-center sm:p-8">
        <h1 className="text-2xl font-bold">Xác thực email</h1>
        {!result ? <Spinner full /> : <Alert type={result.ok ? 'success' : 'error'}>{result.msg}</Alert>}
        <Link to="/" className="btn-primary">Về trang chủ</Link>
      </div>
    </div>
  )
}
