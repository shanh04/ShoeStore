import { useCallback, useState } from 'react'

/** Biểu tượng Material Symbols, VD: <Icon name="shopping_bag" /> */
export function Icon({ name, fill = false, className = '' }) {
  return <span aria-hidden="true" className={`icon ${fill ? 'icon-fill' : ''} ${className}`}>{name}</span>
}

/** Tiêu đề trang: dòng eyebrow nhỏ màu cam + tiêu đề lớn in hoa. */
export function PageHeader({ eyebrow, title, children, className = '' }) {
  return (
    <div className={`flex flex-wrap items-end justify-between gap-4 ${className}`}>
      <div>
        {eyebrow && (
          <div className="mb-1 flex items-center gap-2">
            <span className="eyebrow">{eyebrow}</span>
            <span className="h-[2px] w-8 bg-brand-600" />
          </div>
        )}
        <h1 className="page-title">{title}</h1>
      </div>
      {children}
    </div>
  )
}

/**
 * Khung cho các trang xác thực (đăng nhập, đăng ký, quên mật khẩu…).
 * showcase=true: hiển thị thêm panel tối bên trái trên màn hình lớn.
 */
export function AuthCard({ eyebrow, title, subtitle, showcase = false, className = '', children }) {
  return (
    <div className={`container-page flex justify-center py-10 lg:py-16 ${className}`}>
      <div className={`grid w-full overflow-hidden rounded-xl bg-white shadow-lift ${showcase ? 'max-w-5xl lg:grid-cols-2' : 'max-w-md'}`}>
        {showcase && (
          <div className="relative hidden flex-col justify-between overflow-hidden bg-gray-900 p-10 text-white lg:flex">
            <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" />
            <span className="pointer-events-none absolute -left-4 top-1/2 -translate-y-1/2 select-none font-display text-[160px] font-bold uppercase leading-none tracking-tighter text-white/[0.04]">STEP</span>
            <span className="relative inline-flex w-fit items-center gap-1.5 rounded bg-white/10 px-2.5 py-1 font-display text-[11px] font-bold uppercase tracking-[0.14em]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500" /> ShoeStore Member
            </span>
            <div className="relative">
              <h2 className="font-display text-5xl font-bold uppercase leading-[0.95] tracking-[-0.04em]">
                Bước đi<br /><span className="text-gray-400">tự tin.</span><br /><span className="text-brand-500">Mỗi ngày.</span>
              </h2>
              <ul className="mt-8 space-y-3 text-sm text-gray-300">
                {[['inventory_2', 'Theo dõi trạng thái đơn hàng'], ['home_pin', 'Lưu sổ địa chỉ giao hàng'], ['shopping_bag', 'Giỏ hàng đồng bộ trên mọi thiết bị']].map(([i, t]) => (
                  <li key={t} className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10"><Icon name={i} className="text-base" /></span>{t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
        <div className="p-6 sm:p-10">
          {eyebrow && (
            <div className="mb-1 flex items-center gap-2"><span className="eyebrow">{eyebrow}</span><span className="h-[2px] w-8 bg-brand-600" /></div>
          )}
          <h1 className="font-display text-3xl font-bold uppercase tracking-[-0.03em]">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-gray-600">{subtitle}</p>}
          {children}
        </div>
      </div>
    </div>
  )
}

/** Thông báo thành công/lỗi. */
export function Alert({ type = 'error', children }) {
  if (!children) return null
  const { cls, icon } = {
    error: { cls: 'border-red-200 bg-red-50 text-red-800', icon: 'error' },
    success: { cls: 'border-emerald-200 bg-emerald-50 text-emerald-800', icon: 'check_circle' },
    info: { cls: 'border-gray-200 bg-white text-gray-800', icon: 'info' },
    warning: { cls: 'border-brand-100 bg-brand-50 text-brand-900', icon: 'warning' },
  }[type]
  return (
    <div className={`flex items-start gap-3 rounded-[10px] border px-4 py-3 text-sm ${cls}`}>
      <Icon name={icon} className="mt-px text-lg" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

/** Ô nhập có nhãn + lỗi theo field (lỗi lấy từ response 422 của API). */
export function Field({ label, error, className = '', as = 'input', children, ...props }) {
  const Tag = as
  return (
    <label className={`block ${className}`}>
      {label && <span className="label">{label}</span>}
      {children ?? <Tag className={`input ${error ? '!border-red-500' : ''}`} {...props} />}
      {error && <span className="mt-1 block text-xs font-medium text-red-700">{Array.isArray(error) ? error[0] : error}</span>}
    </label>
  )
}

/**
 * Gói logic submit form: loading, thông báo lỗi chung, lỗi theo field, thông báo thành công.
 *   const { run, loading, error, errors, success } = useSubmit()
 *   run(() => api.post(...), 'Lưu thành công')
 */
export function useSubmit() {
  const [state, setState] = useState({ loading: false, error: '', errors: {}, success: '' })

  const run = useCallback(async (fn, successMsg) => {
    setState({ loading: true, error: '', errors: {}, success: '' })
    try {
      const res = await fn()
      setState({ loading: false, error: '', errors: {}, success: successMsg ?? res?.message ?? '' })
      return res
    } catch (e) {
      setState({ loading: false, error: e.message, errors: e.errors || {}, success: '' })
      return null
    }
  }, [])

  const reset = useCallback(() => setState({ loading: false, error: '', errors: {}, success: '' }), [])
  return { ...state, run, reset }
}
