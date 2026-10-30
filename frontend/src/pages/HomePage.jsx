import { useEffect, useState } from 'react'
import api from '../api/client'

// GĐ1: trang chủ tạm, kiểm tra kết nối API. Nội dung đầy đủ làm ở GĐ3.
export default function HomePage() {
  const [health, setHealth] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/health').then((r) => setHealth(r.data)).catch((e) => setError(e.message))
  }, [])

  return (
    <div className="mx-auto max-w-7xl px-4 py-12">
      <h1 className="text-3xl font-bold">ShoeStore</h1>
      <p className="mt-2 text-gray-600">Website cửa hàng giày dép – đang xây dựng.</p>
      <div className="card mt-6 max-w-md p-4 text-sm">
        <p className="font-semibold">Trạng thái API</p>
        {health && <p className="mt-1 text-green-700">✔ Kết nối thành công – PHP {health.php}, {health.products} sản phẩm trong CSDL</p>}
        {error && <p className="mt-1 text-red-600">✘ {error}</p>}
        {!health && !error && <p className="mt-1 text-gray-500">Đang kiểm tra…</p>}
      </div>
    </div>
  )
}
