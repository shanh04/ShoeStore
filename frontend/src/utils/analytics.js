/**
 * Google Analytics 4. Chỉ nạp script khi có VITE_GA_ID.
 * SPA nên tắt send_page_view tự động và gửi page_view mỗi lần đổi route.
 */
const GA_ID = import.meta.env.VITE_GA_ID

export function initAnalytics() {
  if (!GA_ID || window.gtag) return
  const s = document.createElement('script')
  s.async = true
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`
  document.head.appendChild(s)
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() { window.dataLayer.push(arguments) } // eslint-disable-line prefer-rest-params
  window.gtag('js', new Date())
  window.gtag('config', GA_ID, { send_page_view: false })
}

export function trackPageView(path) {
  if (!GA_ID || !window.gtag) return
  window.gtag('event', 'page_view', { page_path: path, page_location: window.location.href, page_title: document.title })
}

/** Sự kiện thương mại điện tử (add_to_cart, purchase...). */
export function trackEvent(name, params = {}) {
  if (GA_ID && window.gtag) window.gtag('event', name, params)
}
