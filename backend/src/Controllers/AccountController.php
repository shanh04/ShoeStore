<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Helpers\Validator;
use App\Models\Address;
use App\Models\Token;
use App\Models\User;

/** Tài khoản của người đang đăng nhập – dùng chung cho khách hàng và admin/staff. */
final class AccountController
{
    private const MAX_ADDRESSES = 10;

    /** PUT /api/account/profile – chỉ cho sửa họ tên, SĐT (bỏ qua role, employee_code, email nếu bị gửi lên). */
    public function updateProfile(Request $req): void
    {
        $d = Validator::make($req->body(), [
            'full_name' => 'required|string|min:2|max:100',
            'phone' => 'nullable|phone',
        ]);
        $id = (int) $req->user['id'];
        User::updateProfile($id, strip_tags($d['full_name']), $d['phone'] ?? null);
        Response::ok(User::findById($id), 'Cập nhật thông tin thành công');
    }

    /** PUT /api/account/password – bắt buộc nhập mật khẩu hiện tại. */
    public function changePassword(Request $req): void
    {
        $d = Validator::make($req->body(), [
            'current_password' => 'required|string|max:72',
            'new_password' => 'required|password|max:72',
        ]);
        $id = (int) $req->user['id'];
        if (!password_verify($d['current_password'], (string) User::passwordHash($id))) {
            throw HttpException::validation(['current_password' => ['Mật khẩu hiện tại không đúng']]);
        }
        if ($d['current_password'] === $d['new_password']) {
            throw HttpException::validation(['new_password' => ['Mật khẩu mới phải khác mật khẩu hiện tại']]);
        }
        User::setPassword($id, $d['new_password']);
        // Đăng xuất các thiết bị khác, giữ phiên hiện tại
        Token::revokeAllForUser($id, (int) $req->user['token_id']);
        Response::ok(null, 'Đổi mật khẩu thành công');
    }

    // ---------------- Địa chỉ nhận hàng ----------------

    /** GET /api/account/addresses */
    public function addresses(Request $req): void
    {
        Response::ok(Address::listByUser((int) $req->user['id']));
    }

    /** POST /api/account/addresses */
    public function createAddress(Request $req): void
    {
        $uid = (int) $req->user['id'];
        if (Address::countByUser($uid) >= self::MAX_ADDRESSES) {
            throw HttpException::badRequest('Bạn chỉ được lưu tối đa ' . self::MAX_ADDRESSES . ' địa chỉ');
        }
        $d = $this->validateAddress($req);
        $isDefault = !empty($d['is_default']) || Address::countByUser($uid) === 0;
        $id = Address::create($uid, $d, $isDefault);
        Response::created(Address::findForUser($id, $uid), 'Đã thêm địa chỉ');
    }

    /** PUT /api/account/addresses/{id} */
    public function updateAddress(Request $req): void
    {
        $uid = (int) $req->user['id'];
        $id = $this->ownedAddressId($req);
        $d = $this->validateAddress($req);
        Address::update($id, $uid, $d);
        if (!empty($d['is_default'])) {
            Address::setDefault($id, $uid);
        }
        Response::ok(Address::findForUser($id, $uid), 'Đã cập nhật địa chỉ');
    }

    /** PATCH /api/account/addresses/{id}/default */
    public function setDefaultAddress(Request $req): void
    {
        Address::setDefault($this->ownedAddressId($req), (int) $req->user['id']);
        Response::ok(Address::listByUser((int) $req->user['id']), 'Đã đặt làm địa chỉ mặc định');
    }

    /** DELETE /api/account/addresses/{id} */
    public function deleteAddress(Request $req): void
    {
        Address::delete($this->ownedAddressId($req), (int) $req->user['id']);
        Response::ok(Address::listByUser((int) $req->user['id']), 'Đã xóa địa chỉ');
    }

    private function ownedAddressId(Request $req): int
    {
        $id = (int) $req->param('id');
        if (!Address::findForUser($id, (int) $req->user['id'])) {
            throw HttpException::notFound('Không tìm thấy địa chỉ');
        }
        return $id;
    }

    private function validateAddress(Request $req): array
    {
        $d = Validator::make($req->body(), [
            'recipient_name' => 'required|string|min:2|max:100',
            'phone' => 'required|phone',
            'province' => 'required|string|max:100',
            'district' => 'required|string|max:100',
            'ward' => 'required|string|max:100',
            'street' => 'required|string|max:255',
            'is_default' => 'nullable|bool',
        ]);
        foreach (Address::FIELDS as $f) {
            $d[$f] = strip_tags((string) $d[$f]);
        }
        return $d;
    }
}
