import { Link } from 'react-router-dom'
import { Icon } from '../components/ui'

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[55vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="font-display text-[120px] font-bold leading-none tracking-[-0.06em] text-gray-200 sm:text-[180px]">404</p>
      <p className="eyebrow">Lạc bước rồi</p>
      <p className="font-display text-2xl font-bold uppercase tracking-tight">Không tìm thấy trang bạn yêu cầu</p>
      <Link to="/" className="btn-primary mt-2">Về trang chủ <Icon name="arrow_forward" className="text-lg" /></Link>
    </div>
  )
}
