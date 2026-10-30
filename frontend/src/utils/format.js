export const formatPrice = (v) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(Number(v) || 0)

export const formatDate = (v, withTime = true) =>
  v
    ? new Date(v.replace(' ', 'T')).toLocaleString('vi-VN', withTime ? undefined : { dateStyle: 'short' })
    : ''

export const ORDER_STATUS = {
  pending: { label: 'Chờ xác nhận', cls: 'bg-yellow-100 text-yellow-800' },
  confirmed: { label: 'Đã xác nhận', cls: 'bg-blue-100 text-blue-800' },
  preparing: { label: 'Đang chuẩn bị', cls: 'bg-indigo-100 text-indigo-800' },
  shipping: { label: 'Đang giao', cls: 'bg-purple-100 text-purple-800' },
  completed: { label: 'Hoàn thành', cls: 'bg-green-100 text-green-800' },
  cancelled: { label: 'Đã hủy', cls: 'bg-red-100 text-red-800' },
}

export const PAYMENT_METHOD = { cod: 'Thanh toán khi nhận hàng (COD)', bank_transfer: 'Chuyển khoản ngân hàng' }
