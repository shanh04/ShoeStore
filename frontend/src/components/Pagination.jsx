/** Phân trang dùng meta {page, last_page} trả về từ API. */
export default function Pagination({ meta, onChange }) {
  if (!meta || meta.last_page <= 1) return null
  const { page, last_page: last } = meta
  const pages = []
  for (let i = Math.max(1, page - 2); i <= Math.min(last, page + 2); i++) pages.push(i)

  const btn = (p, label, disabled = false, active = false) => (
    <button key={label} disabled={disabled} onClick={() => onChange(p)}
      className={`min-w-9 rounded-lg border px-3 py-1.5 text-sm ${active ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300 bg-white hover:bg-gray-100'} disabled:opacity-40`}>
      {label}
    </button>
  )

  return (
    <nav className="mt-6 flex flex-wrap items-center justify-center gap-1">
      {btn(page - 1, '‹', page === 1)}
      {pages[0] > 1 && <>{btn(1, 1)}{pages[0] > 2 && <span className="px-1">…</span>}</>}
      {pages.map((p) => btn(p, p, false, p === page))}
      {pages.at(-1) < last && <>{pages.at(-1) < last - 1 && <span className="px-1">…</span>}{btn(last, last)}</>}
      {btn(page + 1, '›', page === last)}
    </nav>
  )
}
