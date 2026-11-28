import { Icon, PageHeader } from '../components/ui'

const env = import.meta.env

function InfoRow({ icon, label, children }) {
  return (
    <div className="flex gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100"><Icon name={icon} className="text-lg" /></span>
      <div>
        <p className="font-display text-[11px] font-bold uppercase tracking-[0.12em] text-gray-500">{label}</p>
        <p className="text-gray-900">{children}</p>
      </div>
    </div>
  )
}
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
    <div className="container-page py-8">
      <PageHeader eyebrow="Hỗ trợ khách hàng" title="Liên hệ" />
      <div className="mt-8 grid gap-6 lg:grid-cols-[380px_1fr]">
        <div className="card space-y-5 p-6 text-sm">
          <h2 className="card-title">{store.name}</h2>
          <InfoRow icon="location_on" label="Địa chỉ">{store.address}</InfoRow>
          {store.phone && <InfoRow icon="call" label="Hotline"><a href={`tel:${store.phone.replace(/\s/g, '')}`} className="font-semibold hover:text-brand-600">{store.phone}</a></InfoRow>}
          {store.email && <InfoRow icon="mail" label="Email"><a href={`mailto:${store.email}`} className="font-semibold hover:text-brand-600">{store.email}</a></InfoRow>}
          {store.hours && <InfoRow icon="schedule" label="Giờ mở cửa">{store.hours}</InfoRow>}
          <a href={directions} target="_blank" rel="noreferrer" className="btn-primary w-full"><Icon name="directions" className="text-lg" /> Chỉ đường tới cửa hàng</a>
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
