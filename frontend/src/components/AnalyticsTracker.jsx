import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { initAnalytics, trackPageView } from '../utils/analytics'

/** Gửi page_view cho mỗi lần chuyển trang (không theo dõi khu quản trị). */
export default function AnalyticsTracker() {
  const { pathname, search } = useLocation()
  useEffect(() => { initAnalytics() }, [])
  useEffect(() => {
    if (!pathname.startsWith('/admin')) trackPageView(pathname + search)
  }, [pathname, search])
  return null
}
