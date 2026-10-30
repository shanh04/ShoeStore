const env = import.meta.env
const store = {
  name: env.VITE_STORE_NAME || 'ShoeStore',
  address: env.VITE_STORE_ADDRESS || '',
  phone: env.VITE_STORE_PHONE || '',
  email: env.VITE_STORE_EMAIL || '',
  hours: env.VITE_STORE_HOURS || '',
}

/** Trang Liên hệ + Google Maps nhúng (dạng embed theo địa chỉ, không cần API key). */
export default function ContactPage() {
  const mapSrc = `https://www.google.com/maps?q=${encodeURIComponent(store.address)}&hl=vi&z=16&output=embed`
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(store.address)}`

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-2xl font-bold">Liên hệ</h1>
      <div className="mt-6 grid gap-6 lg:grid-cols-[360px_1fr]">
        <div className="card space-y-4 p-5 text-sm">
          <h2 className="text-lg font-semibold">{store.name}</h2>
          <p><span className="font-medium">Địa chỉ:</span><br />{store.address}</p>
          {store.phone && <p><span className="font-medium">Hotline:</span> <a href={`tel:${store.phone.replace(/\s/g, '')}`} className="text-brand-600">{store.phone}</a></p>}
          {store.email && <p><span className="font-medium">Email:</span> <a href={`mailto:${store.email}`} className="text-brand-600">{store.email}</a></p>}
          {store.hours && <p><span className="font-medium">Giờ mở cửa:</span><br />{store.hours}</p>}
          <a href={directions} target="_blank" rel="noreferrer" className="btn-primary w-full">Chỉ đường tới cửa hàng</a>
        </div>
        <div className="card overflow-hidden">
          {store.address ? (
            <iframe title="Bản đồ cửa hàng" src={mapSrc} className="h-80 w-full border-0 lg:h-full lg:min-h-[420px]"
              loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
          ) : <p className="p-6 text-sm text-gray-500">Chưa cấu hình địa chỉ cửa hàng (VITE_STORE_ADDRESS).</p>}
        </div>
      </div>
    </div>
  )
}
