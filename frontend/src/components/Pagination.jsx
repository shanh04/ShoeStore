/** Phân trang dùng meta {page, last_page} trả về từ API. */
export default function Pagination({ meta, onChange }) {
  if (!meta || meta.last_page <= 1) return null
  const { page, last_page: last } = meta
  const pages = []
  for (let i = Math.max(1, page - 2); i <= Math.min(last, page + 2); i++) pages.push(i)

  const btn = (p, label, disabled = false, active = false) => (
    <button key={label} disabled={disabled} onClick={() => onChange(p)}
      className={`h-10 min-w-10 rounded-lg px-3 font-display text-sm font-semibold transition-colors ${active ? 'bg-gray-900 text-white' : 'bg-white text-gray-900 shadow-soft hover:bg-gray-900 hover:text-white'} disabled:pointer-events-none disabled:opacity-40`}>
      {label}
    </button>
  )

  return (
    <nav className="mt-10 flex flex-wrap items-center justify-center gap-1.5">
      {btn(page - 1, '‹', page === 1)}
      {pages[0] > 1 && <>{btn(1, 1)}{pages[0] > 2 && <span className="px-1 text-gray-400">…</span>}</>}
      {pages.map((p) => btn(p, p, false, p === page))}
      {pages.at(-1) < last && <>{pages.at(-1) < last - 1 && <span className="px-1 text-gray-400">…</span>}{btn(last, last)}</>}
      {btn(page + 1, '›', page === last)}
    </nav>
  )
}
