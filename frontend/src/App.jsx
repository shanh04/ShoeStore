import { Route, Routes } from 'react-router-dom'
import RequireRole from './components/RequireRole'
import AdminLayout from './layouts/AdminLayout'
import ShopLayout from './layouts/ShopLayout'
import DashboardPage from './pages/admin/DashboardPage'
import HomePage from './pages/HomePage'
import NotFoundPage from './pages/NotFoundPage'

export default function App() {
  return (
    <Routes>
      {/* Phân hệ khách hàng */}
      <Route element={<ShopLayout />}>
        <Route index element={<HomePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Phân hệ quản trị – chỉ admin/staff */}
      <Route
        path="/admin"
        element={
          <RequireRole roles={['admin', 'staff']} loginPath="/admin/login">
            <AdminLayout />
          </RequireRole>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
