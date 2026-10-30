import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { imageUrl } from '../api/client'
import ProductCard from '../components/ProductCard'
import Spinner from '../components/Spinner'
import { Alert } from '../components/ui'

function BannerSlider({ banners }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (banners.length < 2) return
    const t = setInterval(() => setI((x) => (x + 1) % banners.length), 5000)
    return () => clearInterval(t)
  }, [banners.length])
  if (!banners.length) return null
  const b = banners[i]
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gray-900">
      <img src={imageUrl(b.image)} alt={b.title} className="h-48 w-full object-cover opacity-70 sm:h-72 lg:h-96" />
      <div className="absolute inset-0 flex flex-col justify-center gap-3 p-6 text-white sm:p-12">
        <h2 className="max-w-lg text-2xl font-extrabold sm:text-4xl">{b.title}</h2>
        {b.subtitle && <p className="max-w-lg text-sm sm:text-lg">{b.subtitle}</p>}
        {b.link && <Link to={b.link} className="btn-accent w-fit">Mua ngay</Link>}
      </div>
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2">
        {banners.map((x, k) => (
          <button key={x.id} onClick={() => setI(k)} aria-label={`Banner ${k + 1}`}
            className={`h-2 rounded-full transition-all ${k === i ? 'w-6 bg-white' : 'w-2 bg-white/50'}`} />
        ))}
      </div>
    </div>
  )
}

function Section({ title, link, products }) {
  if (!products?.length) return null
  return (
    <section className="mt-12">
      <div className="mb-4 flex items-end justify-between">
        <h2 className="text-xl font-bold sm:text-2xl">{title}</h2>
        {link && <Link to={link} className="text-sm font-medium text-brand-600 hover:underline">Xem tất cả →</Link>}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
        {products.map((p) => <ProductCard key={p.id} p={p} />)}
      </div>
    </section>
  )
}

export default function HomePage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/home').then((r) => setData(r.data)).catch((e) => setError(e.message))
  }, [])

  if (error) return <div className="mx-auto max-w-7xl px-4 py-12"><Alert>{error}</Alert></div>
  if (!data) return <Spinner full />

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <BannerSlider banners={data.banners} />

      <section className="mt-10">
        <h2 className="mb-4 text-xl font-bold sm:text-2xl">Danh mục nổi bật</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {data.featured_categories.map((c) => (
            <Link key={c.id} to={`/products?categories=${c.slug}`}
              className="card flex flex-col items-center justify-center gap-1 p-6 text-center transition hover:border-gray-900">
              <span className="font-semibold">{c.name}</span>
              <span className="text-xs text-gray-500">{c.product_count} sản phẩm</span>
            </Link>
          ))}
        </div>
      </section>

      <Section title="Sản phẩm mới" link="/products?sort=newest" products={data.new_products} />
      <Section title="Bán chạy nhất" link="/products?sort=best_selling" products={data.best_sellers} />
      <Section title="Gợi ý cho bạn" products={data.featured_products} />
    </div>
  )
}
