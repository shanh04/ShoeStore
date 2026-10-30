import { useCallback, useState } from 'react'

/** Thông báo thành công/lỗi. */
export function Alert({ type = 'error', children }) {
  if (!children) return null
  const cls = {
    error: 'border-red-200 bg-red-50 text-red-700',
    success: 'border-green-200 bg-green-50 text-green-700',
    info: 'border-blue-200 bg-blue-50 text-blue-700',
    warning: 'border-yellow-200 bg-yellow-50 text-yellow-800',
  }[type]
  return <div className={`rounded-lg border px-4 py-3 text-sm ${cls}`}>{children}</div>
}

/** Ô nhập có nhãn + lỗi theo field (lỗi lấy từ response 422 của API). */
export function Field({ label, error, className = '', as = 'input', children, ...props }) {
  const Tag = as
  return (
    <label className={`block ${className}`}>
      {label && <span className="label">{label}</span>}
      {children ?? <Tag className={`input ${error ? 'border-red-400' : ''}`} {...props} />}
      {error && <span className="mt-1 block text-xs text-red-600">{Array.isArray(error) ? error[0] : error}</span>}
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
