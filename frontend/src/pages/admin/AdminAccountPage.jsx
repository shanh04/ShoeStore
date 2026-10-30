import PasswordForm from '../../components/account/PasswordForm'
import ProfileForm from '../../components/account/ProfileForm'

/** 1.2 Quản lý tài khoản nội bộ: xem/cập nhật thông tin cơ bản, đổi mật khẩu. */
export default function AdminAccountPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Tài khoản của tôi</h1>
      <section className="card p-4 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold">Thông tin cá nhân</h2>
        <ProfileForm />
      </section>
      <section className="card p-4 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold">Đổi mật khẩu</h2>
        <PasswordForm />
      </section>
    </div>
  )
}
