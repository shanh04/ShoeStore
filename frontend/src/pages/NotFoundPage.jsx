import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="text-6xl font-extrabold text-gray-300">404</p>
      <p className="text-lg">Không tìm thấy trang bạn yêu cầu.</p>
      <Link to="/" className="btn-primary">Về trang chủ</Link>
    </div>
  )
}
