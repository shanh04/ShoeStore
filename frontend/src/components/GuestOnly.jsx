import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Spinner from './Spinner'

/** Trang chỉ dành cho người chưa đăng nhập (đăng nhập, đăng ký…). */
export default function GuestOnly({ redirect = '/', children }) {
  const { user, loading } = useAuth()
  if (loading) return <Spinner full />
  return user ? <Navigate to={redirect} replace /> : children
}
