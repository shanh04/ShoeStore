import { formatDate, formatPrice } from '../../utils/format'

const CODE39 = {
  '*': 'nwnnwnwnn',
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', A: 'wnnnnwnnw', B: 'nnwnnwnnw',
  C: 'wnwnnwnnn', D: 'nnnnwwnnw', E: 'wnnnwwnnn', F: 'nnwnwwnnn',
  G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn',
  K: 'wnnnnnnww', L: 'nnwnnnnww', M: 'wnwnnnnwn', N: 'nnnnwnnww',
  O: 'wnnnwnnwn', P: 'nnwnwnnwn', Q: 'nnnnnnwwn', R: 'wnnnnnwwn',
  S: 'nnwnnnwwn', T: 'nnnnwnwwn', U: 'wwnnnnnnw', V: 'nwwnnnnnw',
  W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn', Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw',
}

function Barcode({ value }) {
  const symbols = `*${value.toUpperCase()}*`.split('')
  const bars = symbols.flatMap((symbol, symbolIndex) => {
    const pattern = CODE39[symbol] || CODE39['-']
    const parts = pattern.split('').map((width, index) => ({
      bar: index % 2 === 0,
      width: width === 'w' ? 3 : 1,
    }))
    return symbolIndex < symbols.length - 1 ? [...parts, { bar: false, width: 1 }] : parts
  })

  return (
    <div className="shipping-barcode" aria-label={`Mã vạch ${value}`}>
      {bars.map((part, index) => (
        <span key={index} className={part.bar ? 'shipping-bar' : 'shipping-space'} style={{ flexGrow: part.width }} />
      ))}
    </div>
  )
}

function routeCode(address, orderId) {
  const text = address.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
  const region = text.includes('HA NOI') || text.includes('HANOI') ? 'HNI'
    : text.includes('HO CHI MINH') || text.includes('SAI GON') ? 'HCM'
      : (text.match(/\b[A-Z]{2,3}\b/) || [])[0] || 'ALL'
  return `${region}-${String(orderId).padStart(6, '0')}`
}

export default function ShippingLabel({ order }) {
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0)
  const codAmount = order.payment_method === 'cod' && order.payment_status !== 'paid'
    ? formatPrice(order.total)
    : '0 VNĐ'
  const paymentNote = order.payment_status === 'paid' ? 'Đã thanh toán'
    : order.payment_method === 'cod' ? 'Thu COD khi giao hàng'
      : 'Chuyển khoản chưa xác nhận'

  return (
    <section id="shipping-label-print" className="shipping-label" aria-label="Phiếu giao hàng">
      <header className="shipping-label-header">
        <div>
          <strong className="shipping-brand">ShoeStore Express</strong>
          <span>ĐƠN VỊ GIAO HÀNG</span>
        </div>
        <div className="shipping-codes">
          <span>Mã vận đơn</span><strong>{order.tracking_code}</strong>
          <span>Mã đơn hàng</span><b>{order.code}</b>
        </div>
      </header>

      <div className="shipping-addresses">
        <section>
          <h2>TỪ (NGƯỜI GỬI)</h2>
          <strong>ShoeStore</strong>
          <p>{import.meta.env.VITE_STORE_ADDRESS || 'Địa chỉ cửa hàng'}</p>
          <p>ĐT: {import.meta.env.VITE_STORE_PHONE || 'Chưa cấu hình'}</p>
        </section>
        <section>
          <h2>ĐẾN (NGƯỜI NHẬN)</h2>
          <strong>{order.recipient_name}</strong>
          <p>ĐT: {order.phone}</p>
          <p>{order.address_text}</p>
        </section>
      </div>

      <div className="shipping-route">
        <div><span>MÃ TUYẾN</span><strong>{routeCode(order.address_text, order.id)}</strong></div>
        <div><span>NGÀY ĐẶT HÀNG</span><strong>{formatDate(order.created_at)}</strong></div>
      </div>
      <Barcode value={order.tracking_code || order.code} />

      <section className="shipping-items">
        <h2>NỘI DUNG HÀNG <span>(Tổng SL sản phẩm: {itemCount})</span></h2>
        {order.items.map((item) => (
          <div className="shipping-item" key={item.id}>
            <div>
              <strong>{item.product_name}</strong>
              <span>Size {item.size_value} · Màu {item.color_name}</span>
              <small>SKU: {item.sku}</small>
            </div>
            <b>SL {item.quantity}</b>
          </div>
        ))}
      </section>

      <section className="shipping-payment">
        <div><span>Tiền thu người nhận</span><strong>{codAmount}</strong></div>
        <small>{paymentNote}</small>
      </section>
      <section className="shipping-instructions">
        <strong>CHỈ DẪN GIAO HÀNG</strong>
        <p>{order.note || 'Vui lòng giao đúng người nhận. Kiểm tra và lưu kho theo quy định của shop.'}</p>
        <div className="shipping-signature">
          <strong>Chữ ký người nhận / Xác nhận hàng nguyên vẹn</strong>
        </div>
      </section>
    </section>
  )
}
