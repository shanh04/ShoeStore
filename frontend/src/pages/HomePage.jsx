import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { imageUrl } from '../api/client'
import ProductCard from '../components/ProductCard'
import Spinner from '../components/Spinner'
import { Alert, Icon } from '../components/ui'
import { formatPrice } from '../utils/format'

/* ---------- HERO ---------- */
function Hero({ banners, spotlight, stats }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (banners.length < 2) return
    const t = setInterval(() => setI((x) => (x + 1) % banners.length), 6000)
    return () => clearInterval(t)
  }, [banners.length])

  const b = banners[i]
  const words = (b?.title || 'Bước đi tự tin mỗi ngày').trim().split(' ')
  const head = words.slice(0, -2).join(' ')
  const tail = words.slice(-2).join(' ')
  const image = b ? imageUrl(b.image) : imageUrl(spotlight?.image)
  const link = b?.link || '/products'

  return (
    <section className="relative overflow-hidden bg-white">
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <div className="absolute -top-32 right-1/4 h-[500px] w-[500px] rounded-full bg-gradient-to-br from-brand-600/10 via-brand-100/30 to-transparent blur-3xl" />
        <div className="absolute bottom-0 left-10 h-96 w-96 rounded-full bg-gray-200/60 blur-2xl" />
      </div>

      <div className="container-page relative z-10 pb-10 pt-6">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded bg-gray-900 px-2.5 py-1 font-display text-[11px] font-bold uppercase tracking-[0.14em] text-white">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500" />
            {banners.length > 1 ? `Nổi bật ${String(i + 1).padStart(2, '0')}/${String(banners.length).padStart(2, '0')}` : 'Bộ sưu tập nổi bật'}
          </span>
          <span className="font-display text-[11px] font-bold uppercase tracking-[0.12em] text-gray-600">Giày dép chính hãng · {new Date().getFullYear()}</span>
        </div>

        <div className="grid items-center gap-6 lg:grid-cols-12">
          {/* Cột chữ */}
          <div className="flex flex-col justify-center lg:col-span-6">
            <h1 key={i} className="mb-4 font-display text-[44px] font-bold uppercase leading-[1.15] tracking-[-0.04em] text-gray-900 sm:text-6xl lg:text-[84px] lg:leading-[1.12]">
              {head && <>{head}<br /></>}
              <span className="text-brand-600">{tail}</span>
            </h1>
            <p className="mb-6 max-w-xl text-lg leading-7 text-gray-700">
              {b?.subtitle || 'Khám phá bộ sưu tập giày thể thao, giày da, sandal… chính hãng với đủ size và màu sắc, giao hàng tận nơi trên toàn quốc.'}
            </p>
            <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
              <Link to={link} className="btn-accent group h-[52px] px-6 text-sm hover:bg-gray-900">
                Mua ngay <Icon name="arrow_forward" className="text-lg transition-transform group-hover:translate-x-1" />
              </Link>
              <Link to="/products" className="btn-soft h-[52px] px-6 text-sm">
                <Icon name="grid_view" className="text-lg" /> Xem tất cả sản phẩm
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-4 rounded-lg bg-gray-100/70 p-4">
              {stats.map(([label, value, accent]) => (
                <div key={label}>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-gray-600">{label}</p>
                  <p className={`font-display text-lg font-semibold tracking-tight ${accent ? 'text-brand-600' : 'text-gray-900'}`}>{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Cột ảnh */}
          <div className="relative flex min-h-[380px] items-center justify-center lg:col-span-6 lg:min-h-[560px]">
            <div className="absolute inset-2 flex items-center justify-center overflow-hidden rounded-xl bg-gray-100 sm:inset-4">
              <span className="pointer-events-none select-none font-display text-[110px] font-bold uppercase tracking-tighter text-gray-200/80 lg:text-[200px]">STEP</span>
            </div>
            <Link to={link} className="relative z-10 block w-full max-w-[540px] px-4 transition-transform duration-500 hover:scale-[1.02]">
              <img key={image} src={image} alt={b?.title || spotlight?.name || ''}
                className="aspect-[4/3] w-full rounded-xl object-cover drop-shadow-[0_25px_35px_rgba(0,0,0,0.18)]" />
            </Link>

            {spotlight && (
              <Link to={`/products/${spotlight.slug}`}
                className="absolute bottom-6 left-4 z-20 flex max-w-[260px] items-center gap-2 rounded-lg bg-gray-900 p-2 pr-4 text-white shadow-xl transition-transform hover:-translate-y-0.5 lg:left-10">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-600"><Icon name="bolt" className="text-lg" /></span>
                <span className="min-w-0">
                  <span className="block text-[11px] uppercase text-gray-400">Bán chạy nhất</span>
                  <span className="block truncate font-display text-sm font-bold">{spotlight.name}</span>
                </span>
              </Link>
            )}
            {spotlight && (
              <div className="absolute right-4 top-8 z-20 flex items-center gap-2 rounded-lg bg-white/95 px-3 py-2 shadow-md backdrop-blur-md lg:right-6">
                <span className="relative flex h-2 w-2"><span className="absolute h-full w-full animate-ping rounded-full bg-brand-500" /><span className="h-2 w-2 rounded-full bg-brand-600" /></span>
                <span className="font-display text-[11px] font-bold uppercase tracking-wider text-gray-900">
                  Chỉ từ {formatPrice(spotlight.sale_price ?? spotlight.base_price)}
                </span>
              </div>
            )}
            {banners.length > 1 && (
              <div className="absolute bottom-6 right-6 z-20 flex gap-1.5">
                {banners.map((x, k) => (
                  <button key={x.id} onClick={() => setI(k)} aria-label={`Banner ${k + 1}`}
                    className={`h-2 rounded-full transition-all ${k === i ? 'w-7 bg-gray-900' : 'w-2 bg-gray-400 hover:bg-gray-600'}`} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Cam kết */}
        <div className="mt-10 grid items-center gap-6 rounded-xl bg-gray-100 px-6 py-5 md:grid-cols-3">
          {[
            ['verified', 'Chính hãng 100%', 'Sản phẩm có nguồn gốc rõ ràng từ các thương hiệu uy tín'],
            ['local_shipping', 'Giao hàng toàn quốc', 'Theo dõi trạng thái đơn hàng ngay trong tài khoản của bạn'],
            ['payments', 'Thanh toán linh hoạt', 'Thanh toán khi nhận hàng (COD) hoặc chuyển khoản ngân hàng'],
          ].map(([icon, t, d]) => (
            <div key={t} className="flex items-center gap-4 md:justify-center">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm"><Icon name={icon} className="text-xl" /></span>
              <div>
                <h4 className="font-display text-base font-semibold uppercase">{t}</h4>
                <p className="text-[13px] leading-[18px] text-gray-600">{d}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- DANH MỤC ---------- */
function Categories({ items }) {
  if (!items.length) return null
  return (
    <section className="py-10 lg:py-14">
      <div className="container-page">
        <SectionHead eyebrow="Mua theo danh mục" title="Danh mục nổi bật" desc="Chọn nhanh theo kiểu dáng và mục đích sử dụng."
          action={<Link to="/products" className="link-more">Tất cả sản phẩm <Icon name="arrow_forward" className="text-sm" /></Link>} />
        <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${['', 'lg:grid-cols-1', 'lg:grid-cols-2', 'lg:grid-cols-3', 'lg:grid-cols-4'][items.length] || 'lg:grid-cols-5'}`}>
          {items.map((c, k) => (
            <Link key={c.id} to={`/products?categories=${c.slug}`}
              className="group flex min-h-[260px] flex-col justify-between rounded-xl bg-white p-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl sm:min-h-[320px]">
              <div className="flex items-center justify-between">
                <span className={`font-display text-[11px] font-bold uppercase tracking-[0.14em] ${k % 2 === 0 ? 'text-brand-600' : 'text-gray-600'}`}>{c.product_count} mẫu</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-200 text-gray-900 transition-colors group-hover:bg-gray-900 group-hover:text-white">
                  <Icon name="arrow_outward" className="text-sm" />
                </span>
              </div>
              <div className="my-4 flex h-32 items-center justify-center overflow-hidden rounded-lg bg-gray-100 transition-colors group-hover:bg-gray-200 sm:h-44">
                {c.image
                  ? <img src={imageUrl(c.image)} alt={c.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                  : <Icon name="steps" className="text-6xl text-gray-300 transition-transform duration-300 group-hover:scale-110" />}
              </div>
              <h3 className="font-display text-base font-semibold uppercase text-gray-900 transition-colors group-hover:text-brand-600 sm:text-lg">{c.name}</h3>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- SẢN PHẨM (có tab) ---------- */
function ProductTabs({ tabs }) {
  const available = tabs.filter((t) => t.products?.length)
  const [key, setKey] = useState(available[0]?.key)
  if (!available.length) return null
  const cur = available.find((t) => t.key === key) || available[0]

  return (
    <section id="san-pham" className="bg-gray-100 py-10 lg:py-14">
      <div className="container-page">
        <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-brand-600" />
              <p className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-gray-600">Cập nhật tồn kho liên tục</p>
            </div>
            <h2 className="section-title">Giày đang được yêu thích</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {available.map((t) => (
              <button key={t.key} onClick={() => setKey(t.key)}
                className={`rounded-lg px-4 py-2 font-display text-[11px] font-bold uppercase tracking-[0.12em] transition-colors ${t.key === cur.key ? 'bg-gray-900 text-white' : 'bg-white text-gray-700 hover:bg-gray-200'}`}>
                {t.label}
              </button>
            ))}
            {cur.link && (
              <Link to={cur.link} className="rounded-lg bg-sand px-4 py-2 font-display text-[11px] font-bold uppercase tracking-[0.12em] text-gray-900 hover:bg-gray-900 hover:text-white">
                Xem tất cả →
              </Link>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
          {cur.products.map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
      </div>
    </section>
  )
}

/* ---------- BANNER HƯỚNG DẪN SIZE ---------- */
const SIZE_CHART = [['36', '23,0'], ['37', '23,5'], ['38', '24,0'], ['39', '24,5'], ['40', '25,0'], ['41', '25,5'], ['42', '26,5'], ['43', '27,0'], ['44', '27,5']]

function SizeBanner() {
  return (
    <section className="py-10 lg:py-14">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-xl bg-gray-900 p-6 text-white shadow-xl lg:p-10">
          <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" />
          <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="mb-3 inline-flex items-center gap-2 rounded bg-white/10 px-2.5 py-1 font-display text-[11px] font-bold uppercase tracking-[0.14em] text-brand-500">
                <Icon name="straighten" className="text-sm" /> Hướng dẫn chọn size
              </span>
              <h2 className="mb-3 font-display text-3xl font-bold uppercase leading-tight tracking-[-0.03em] lg:text-[56px] lg:leading-[60px]">
                Chọn đúng size<br className="hidden sm:inline" /> ngay lần đầu.
              </h2>
              <p className="mb-6 max-w-xl text-lg leading-7 text-gray-300">
                Đo chiều dài bàn chân rồi đối chiếu với bảng bên cạnh. Mỗi sản phẩm còn có hướng dẫn size riêng trong trang chi tiết.
              </p>
              <div className="mb-6 grid gap-3 sm:grid-cols-3">
                {[
                  ['01', 'Đặt chân lên giấy', 'Đứng thẳng, gót chân chạm sát tường.'],
                  ['02', 'Đo chiều dài', 'Đo từ gót đến đầu ngón chân dài nhất.'],
                  ['03', 'Đối chiếu bảng', 'Chân bè hoặc mu cao: chọn lớn hơn nửa size.'],
                ].map(([n, t, d]) => (
                  <div key={n} className="rounded-lg bg-white/5 p-3 backdrop-blur-sm">
                    <span className="mb-1 block font-display text-lg font-bold text-brand-500">{n}</span>
                    <p className="font-display text-[11px] font-semibold uppercase">{t}</p>
                    <p className="text-xs leading-tight text-gray-400">{d}</p>
                  </div>
                ))}
              </div>
              <Link to="/products" className="btn-accent h-12 hover:bg-white hover:text-gray-900">
                <Icon name="steps" className="text-base" /> Tìm đôi giày của bạn
              </Link>
            </div>

            <div className="lg:col-span-5">
              <div className="mx-auto max-w-sm rounded-xl bg-white p-4 text-gray-900">
                <div className="mb-3 flex items-center justify-between">
                  <p className="font-display text-sm font-bold uppercase">Bảng quy đổi tham khảo</p>
                  <Icon name="footprint" className="text-xl text-brand-600" />
                </div>
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-gray-100 font-display text-[11px] uppercase">
                      <th className="rounded-l px-3 py-2">Size EU</th>
                      <th className="rounded-r px-3 py-2">Chiều dài chân</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 font-display">
                    {SIZE_CHART.map(([eu, cm]) => (
                      <tr key={eu} className="hover:bg-gray-50">
                        <td className="px-3 py-1.5 font-bold">EU {eu}</td>
                        <td className="px-3 py-1.5">{cm} cm</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function SectionHead({ eyebrow, title, desc, action }) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-3 md:flex-row md:items-end">
      <div>
        <div className="mb-1 flex items-center gap-2">
          <span className="eyebrow">{eyebrow}</span>
          <span className="h-[2px] w-8 bg-brand-600" />
        </div>
        <h2 className="section-title">{title}</h2>
        {desc && <p className="text-gray-600">{desc}</p>}
      </div>
      {action}
    </div>
  )
}

export default function HomePage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/home').then((r) => setData(r.data)).catch((e) => setError(e.message))
  }, [])

  if (error) return <div className="container-page py-12"><Alert>{error}</Alert></div>
  if (!data) return <Spinner full />

  const totalModels = data.featured_categories.reduce((n, c) => n + Number(c.product_count || 0), 0)
  const stats = [
    ['Mẫu giày', totalModels || data.new_products.length],
    ['Danh mục', data.featured_categories.length],
    ['Giao hàng', 'Toàn quốc', true],
  ]

  return (
    <>
      <Hero banners={data.banners} spotlight={data.best_sellers[0] || data.new_products[0]} stats={stats} />
      <Categories items={data.featured_categories} />
      <ProductTabs tabs={[
        { key: 'new', label: 'Hàng mới', link: '/products?sort=newest', products: data.new_products },
        { key: 'best', label: 'Bán chạy', link: '/products?sort=best_selling', products: data.best_sellers },
        { key: 'featured', label: 'Gợi ý cho bạn', link: '/products', products: data.featured_products },
      ]} />
      <SizeBanner />
    </>
  )
}
