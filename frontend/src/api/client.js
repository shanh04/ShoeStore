import axios from 'axios'

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost/shoestore/backend/public/api'
const TOKEN_KEY = 'shoestore_token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

const api = axios.create({ baseURL: API_URL, timeout: 15000 })

// Gắn Bearer token cho mọi request
api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Chuẩn hóa lỗi: luôn có err.message (tiếng Việt) và err.errors (lỗi theo field)
api.interceptors.response.use(
  (res) => res.data,
  (error) => {
    const body = error.response?.data
    const err = new Error(body?.message || (error.response ? 'Đã có lỗi xảy ra' : 'Không kết nối được máy chủ'))
    err.status = error.response?.status
    err.errors = body?.errors || {}
    if (err.status === 401 && tokenStore.get()) {
      tokenStore.clear()
      window.dispatchEvent(new Event('auth:expired'))
    }
    return Promise.reject(err)
  },
)

/** Ảnh có thể là URL tuyệt đối (dữ liệu mẫu) hoặc đường dẫn upload tương đối. */
export const imageUrl = (path) => {
  if (!path) return 'https://placehold.co/600x600?text=No+Image'
  if (/^https?:\/\//.test(path)) return path
  return API_URL.replace(/\/api\/?$/, '') + '/' + path.replace(/^\//, '')
}

export default api
