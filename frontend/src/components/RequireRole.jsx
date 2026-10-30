import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Spinner from './Spinner'

/**
 * Chặn route theo vai trò ở frontend (chỉ để điều hướng UX –
 * quyền thực sự luôn được kiểm tra lại ở middleware PHP).
 */
export default function RequireRole({ roles, loginPath = '/login', children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <Spinner full />
  if (!user) return <Navigate to={loginPath} replace state={{ from: location }} />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return children
}
