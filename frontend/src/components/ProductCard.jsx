import { Link } from 'react-router-dom'
import { imageUrl } from '../api/client'
import { formatPrice } from '../utils/format'
import { Icon } from './ui'

export function PriceTag({ base, sale, className = '' }) {
  return (
    <div className={`flex flex-wrap items-baseline gap-x-2 font-display ${className}`}>
      <span className={`font-bold tracking-tight ${sale != null ? 'text-brand-600' : 'text-gray-900'}`}>{formatPrice(sale ?? base)}</span>
      {sale != null && <span className="text-[0.7em] font-medium text-gray-400 line-through">{formatPrice(base)}</span>}
    </div>
  )
}

const NEW_DAYS = 30

/** Nhãn góc trái ảnh theo thứ tự ưu tiên: hết hàng > giảm giá > sắp hết > nổi bật > mới. */
function cardBadge(p) {
  const discount = p.sale_price != null ? Math.round((1 - p.sale_price / p.base_price) * 100) : 0
  if (p.total_stock === 0) return { text: 'Hết hàng', cls: 'bg-gray-200 text-gray-700' }
  if (discount > 0) return { text: `Giảm ${discount}%`, cls: 'bg-brand-500 text-white' }
  if (p.total_stock <= 5) return { text: `Chỉ còn ${p.total_stock}`, cls: 'bg-red-700 text-white' }
  if (p.is_featured) return { text: 'Nổi bật', cls: 'bg-gray-900 text-white' }
  const created = p.created_at ? new Date(p.created_at.replace(' ', 'T')) : null
  if (created && Date.now() - created.getTime() < NEW_DAYS * 864e5) return { text: 'Hàng mới', cls: 'bg-gray-900 text-white' }
  return null
}

export default function ProductCard({ p }) {
  const badge = cardBadge(p)
  return (
    <Link to={`/products/${p.slug}`}
      className="group flex flex-col justify-between rounded-[10px] bg-white p-3 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lift sm:p-4">
      <div>
        <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-lg bg-gray-100 sm:mb-4">
          {badge && <span className={`badge absolute left-2.5 top-2.5 z-10 ${badge.cls}`}>{badge.text}</span>}
          <img src={imageUrl(p.image)} alt={p.name} loading="lazy"
            className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${p.total_stock === 0 ? 'opacity-60 grayscale' : ''}`} />
        </div>

        <p className="mb-0.5 font-display text-[11px] font-bold uppercase tracking-[0.12em] text-gray-500">{p.brand_name}</p>
        <h3 className="line-clamp-2 min-h-[2.5rem] font-display text-[15px] font-semibold uppercase leading-5 tracking-tight text-gray-900 sm:text-base">
          {p.name}
        </h3>
        <PriceTag base={p.base_price} sale={p.sale_price} className="mt-1.5 text-base sm:text-lg" />

        {p.colors?.length > 0 && (
          <div className="mt-2 flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-gray-500">{p.colors.length} màu:</span>
            {p.colors.slice(0, 5).map((c) => (
              <span key={c} className="h-3 w-3 rounded-full ring-1 ring-gray-900/15" style={{ background: c }} />
            ))}
          </div>
        )}
      </div>

      <span className="mt-4 hidden h-11 w-full items-center justify-center gap-2 rounded-lg bg-gray-900 font-display text-[11px] font-bold uppercase tracking-[0.12em] text-white transition-colors duration-200 group-hover:bg-brand-500 sm:flex">
        <Icon name="shopping_bag" className="text-base" />
        {p.total_stock === 0 ? 'Xem chi tiết' : 'Chọn size & mua'}
      </span>
    </Link>
  )
}
