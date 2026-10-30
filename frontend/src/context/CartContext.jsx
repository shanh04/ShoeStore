import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api from '../api/client'
import { trackEvent } from '../utils/analytics'
import { useAuth } from './AuthContext'

/**
 * Giỏ hàng:
 *  - Khách hàng đã đăng nhập: lưu trên server (/cart)
 *  - Khách vãng lai: lưu [{variant_id, quantity}] ở localStorage, server tính giá/tồn qua /cart/preview
 *  - Khi khách đăng nhập: gộp giỏ localStorage vào server (/cart/merge)
 */
const CartContext = createContext(null)
const LOCAL_KEY = 'shoestore_cart'
const readLocal = () => { try { return JSON.parse(localStorage.getItem(LOCAL_KEY)) || [] } catch { return [] } }
const writeLocal = (items) => localStorage.setItem(LOCAL_KEY, JSON.stringify(items))
const MAX_QTY = 10

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth()
  const [cart, setCart] = useState(null)
  const isCustomer = user?.role === 'customer'
  const canShop = !user || isCustomer // admin/staff không mua hàng

  const refresh = useCallback(async () => {
    if (authLoading) return
    try {
      if (isCustomer) {
        const local = readLocal()
        if (local.length) {
          const r = await api.post('/cart/merge', { items: local })
          localStorage.removeItem(LOCAL_KEY)
          return setCart(r.data)
        }
        setCart((await api.get('/cart')).data)
      } else if (!user) {
        setCart((await api.post('/cart/preview', { items: readLocal() })).data)
      } else {
        setCart(null)
      }
    } catch {
      setCart(null)
    }
  }, [authLoading, isCustomer, user])

  useEffect(() => { refresh() }, [refresh])

  /** Cập nhật giỏ local rồi gọi preview để có giá/tồn kho mới. */
  const updateLocal = async (fn) => {
    const before = Object.fromEntries(readLocal().map((x) => [x.variant_id, x.quantity]))
    const items = fn(readLocal()).filter((x) => x.quantity > 0)
    const r = await api.post('/cart/preview', { items })
    // Giống phía server: chỉ chặn dòng vừa được TĂNG số lượng vượt tồn kho
    for (const it of r.data.items) {
      if (it.quantity > (before[it.variant_id] || 0) && it.stock < it.quantity) {
        throw new Error(it.stock === 0 ? `Size ${it.size} – ${it.color_name} đã hết hàng` : `Size ${it.size} – ${it.color_name} chỉ còn ${it.stock} sản phẩm`)
      }
    }
    writeLocal(items)
    setCart(r.data)
    return r
  }

  const add = async (variantId, quantity) => {
    trackEvent('add_to_cart', { items: [{ item_id: String(variantId), quantity }] })
    if (isCustomer) {
      const r = await api.post('/cart/items', { variant_id: variantId, quantity })
      setCart(r.data)
      return r
    }
    return updateLocal((items) => {
      const ex = items.find((x) => x.variant_id === variantId)
      const total = (ex?.quantity || 0) + quantity
      if (total > MAX_QTY) throw new Error(`Mỗi sản phẩm chỉ được đặt tối đa ${MAX_QTY} đôi`)
      return ex ? items.map((x) => (x === ex ? { ...x, quantity: total } : x)) : [...items, { variant_id: variantId, quantity }]
    })
  }

  /** changes: {quantity?, variant_id?} */
  const update = async (item, changes) => {
    if (isCustomer) {
      const r = await api.put(`/cart/items/${item.id}`, changes)
      setCart(r.data)
      return r
    }
    return updateLocal((items) => {
      const newVid = changes.variant_id ?? item.variant_id
      const qty = changes.quantity ?? item.quantity
      const rest = items.filter((x) => x.variant_id !== item.variant_id)
      const ex = rest.find((x) => x.variant_id === newVid)
      return ex ? rest.map((x) => (x === ex ? { ...x, quantity: Math.min(MAX_QTY, x.quantity + qty) } : x)) : [...rest, { variant_id: newVid, quantity: qty }]
    })
  }

  const remove = async (item) => {
    if (isCustomer) {
      const r = await api.delete(`/cart/items/${item.id}`)
      setCart(r.data)
      return r
    }
    return updateLocal((items) => items.filter((x) => x.variant_id !== item.variant_id))
  }

  return (
    <CartContext.Provider value={{ cart, count: cart?.count || 0, canShop, add, update, remove, refresh, MAX_QTY }}>
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => useContext(CartContext)
