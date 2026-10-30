import { Link } from 'react-router-dom'
import { imageUrl } from '../api/client'
import { formatPrice } from '../utils/format'

export function PriceTag({ base, sale, className = '' }) {
  return (
    <div className={`flex flex-wrap items-baseline gap-2 ${className}`}>
      <span className="font-semibold text-red-600">{formatPrice(sale ?? base)}</span>
      {sale != null && <span className="text-xs text-gray-400 line-through">{formatPrice(base)}</span>}
    </div>
  )
}

export default function ProductCard({ p }) {
  const discount = p.sale_price != null ? Math.round((1 - p.sale_price / p.base_price) * 100) : 0
  return (
    <Link to={`/products/${p.slug}`} className="group card overflow-hidden transition hover:shadow-md">
      <div className="relative aspect-square overflow-hidden bg-gray-100">
        <img src={imageUrl(p.image)} alt={p.name} loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
        {discount > 0 && <span className="absolute left-2 top-2 rounded bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">-{discount}%</span>}
        {p.total_stock === 0 && (
          <span className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-center text-xs font-medium text-white">Hết hàng</span>
        )}
      </div>
      <div className="space-y-1 p-3">
        <p className="text-xs uppercase tracking-wide text-gray-500">{p.brand_name}</p>
        <p className="line-clamp-2 min-h-[2.5rem] text-sm font-medium">{p.name}</p>
        <PriceTag base={p.base_price} sale={p.sale_price} className="text-sm" />
        {p.colors?.length > 0 && (
          <div className="flex gap-1 pt-1">
            {p.colors.slice(0, 5).map((c) => (
              <span key={c} className="h-3 w-3 rounded-full border border-gray-300" style={{ background: c }} />
            ))}
          </div>
        )}
      </div>
    </Link>
  )
}
