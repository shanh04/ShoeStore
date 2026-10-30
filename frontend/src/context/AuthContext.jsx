import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api, { tokenStore } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!tokenStore.get())

  const loadMe = useCallback(async () => {
    if (!tokenStore.get()) return setLoading(false)
    try {
      const res = await api.get('/auth/me')
      setUser(res.data)
    } catch {
      tokenStore.clear()
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadMe()
    const onExpired = () => setUser(null)
    window.addEventListener('auth:expired', onExpired)
    return () => window.removeEventListener('auth:expired', onExpired)
  }, [loadMe])

  /** Lưu token + user sau khi đăng nhập thành công. */
  const login = (token, u) => {
    tokenStore.set(token)
    setUser(u)
  }

  const logout = async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      /* token có thể đã hết hạn – bỏ qua */
    }
    tokenStore.clear()
    setUser(null)
  }

  const isStaff = user && ['admin', 'staff'].includes(user.role)

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, logout, reload: loadMe, isStaff }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
