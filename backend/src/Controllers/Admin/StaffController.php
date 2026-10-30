<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Helpers\Validator;
use App\Models\Token;
use App\Models\User;
use PDO;

/**
 * Quản lý tài khoản nhân viên & phân quyền – CHỈ admin (route có 'role:admin').
 * Quy tắc an toàn: admin không tự hạ quyền/khóa chính mình; hệ thống luôn còn ít nhất 1 admin đang hoạt động.
 */
final class StaffController
{
    /** GET /api/admin/staff?q=&role=&status= */
    public function index(Request $req): void
    {
        $where = ["r.code IN ('admin','staff')"];
        $args = [];
        if (($q = trim((string) $req->query('q', ''))) !== '') {
            $like = '%' . addcslashes($q, '%_\\') . '%';
            $where[] = '(u.full_name LIKE ? OR u.email LIKE ? OR u.employee_code LIKE ?)';
            array_push($args, $like, $like, $like);
        }
        if (in_array($role = (string) $req->query('role', ''), ['admin', 'staff'], true)) {
            $where[] = 'r.code = ?';
            $args[] = $role;
        }
        if (in_array($s = (string) $req->query('status', ''), ['active', 'locked'], true)) {
            $where[] = 'u.status = ?';
            $args[] = $s;
        }
        $stmt = Database::pdo()->prepare(
            'SELECT u.id, u.employee_code, u.full_name, u.email, u.phone, u.status, u.created_at, r.code AS role, r.name AS role_name,
                (SELECT MAX(last_used_at) FROM api_tokens t WHERE t.user_id = u.id) AS last_active_at
             FROM users u JOIN roles r ON r.id = u.role_id WHERE ' . implode(' AND ', $where) . ' ORDER BY u.employee_code'
        );
        $stmt->execute($args);
        Response::ok($stmt->fetchAll());
    }

    /** POST /api/admin/staff {full_name, email, phone?, password, role} */
    public function store(Request $req): void
    {
        $d = Validator::make($req->body(), [
            'full_name' => 'required|string|min:2|max:100',
            'email' => 'required|email|max:150',
            'phone' => 'nullable|phone',
            'password' => 'required|password|max:72',
            'role' => 'required|in:admin,staff',
        ]);
        if (User::emailExists($d['email'])) {
            throw HttpException::validation(['email' => ['Email đã được sử dụng']]);
        }
        $id = Database::transaction(function (PDO $pdo) use ($d) {
            // Mã NV tự sinh: NV + số thứ tự 3 chữ số (khóa bảng đọc để không trùng)
            $max = (int) $pdo->query("SELECT COALESCE(MAX(CAST(SUBSTRING(employee_code, 3) AS UNSIGNED)), 0) FROM users WHERE employee_code LIKE 'NV%' FOR UPDATE")->fetchColumn();
            $code = 'NV' . str_pad((string) ($max + 1), 3, '0', STR_PAD_LEFT);
            $pdo->prepare(
                'INSERT INTO users (role_id, employee_code, full_name, email, phone, password_hash, email_verified_at)
                 VALUES ((SELECT id FROM roles WHERE code = ?), ?, ?, ?, ?, ?, NOW())'
            )->execute([$d['role'], $code, strip_tags($d['full_name']), $d['email'], $d['phone'] ?? null, password_hash($d['password'], PASSWORD_DEFAULT)]);
            return (int) $pdo->lastInsertId();
        });
        Response::created($this->find($id), 'Đã tạo tài khoản nhân viên');
    }

    /** PUT /api/admin/staff/{id} {full_name, phone?, role} – phân quyền */
    public function update(Request $req): void
    {
        $id = (int) $req->param('id');
        $target = $this->find($id);
        $d = Validator::make($req->body(), [
            'full_name' => 'required|string|min:2|max:100',
            'phone' => 'nullable|phone',
            'role' => 'required|in:admin,staff',
        ]);
        if ($target['role'] === 'admin' && $d['role'] !== 'admin') {
            $this->guardLastAdmin($req, $id, 'hạ quyền');
        }
        Database::pdo()->prepare('UPDATE users SET full_name = ?, phone = ?, role_id = (SELECT id FROM roles WHERE code = ?) WHERE id = ?')
            ->execute([strip_tags($d['full_name']), $d['phone'] ?? null, $d['role'], $id]);
        if ($d['role'] !== $target['role']) {
            Token::revokeAllForUser($id);   // đổi quyền -> buộc đăng nhập lại
        }
        Response::ok($this->find($id), 'Đã cập nhật nhân viên');
    }

    /** PATCH /api/admin/users/{id}/status {status} – khóa/mở khóa nhân viên hoặc khách hàng. */
    public function setStatus(Request $req): void
    {
        $id = (int) $req->param('id');
        $d = Validator::make($req->body(), ['status' => 'required|in:active,locked']);
        $user = User::findById($id) ?? throw HttpException::notFound('Không tìm thấy tài khoản');
        if ($d['status'] === 'locked' && $user['role'] === 'admin') {
            $this->guardLastAdmin($req, $id, 'khóa');
        }
        Database::pdo()->prepare('UPDATE users SET status = ? WHERE id = ?')->execute([$d['status'], $id]);
        if ($d['status'] === 'locked') {
            Token::revokeAllForUser($id);   // đăng xuất ngay mọi thiết bị
        }
        Response::ok(User::findById($id), $d['status'] === 'locked' ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản');
    }

    /** POST /api/admin/staff/{id}/reset-password {password} */
    public function resetPassword(Request $req): void
    {
        $id = (int) $req->param('id');
        $this->find($id);
        if ($id === (int) $req->user['id']) {
            throw HttpException::badRequest('Hãy dùng chức năng Đổi mật khẩu cho tài khoản của bạn');
        }
        $d = Validator::make($req->body(), ['password' => 'required|password|max:72']);
        User::setPassword($id, $d['password']);
        Token::revokeAllForUser($id);
        Response::ok(null, 'Đã đặt lại mật khẩu nhân viên');
    }

    private function guardLastAdmin(Request $req, int $targetId, string $action): void
    {
        if ($targetId === (int) $req->user['id']) {
            throw HttpException::forbidden("Bạn không thể tự $action tài khoản của mình");
        }
        $n = (int) Database::pdo()->query("SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id WHERE r.code = 'admin' AND u.status = 'active'")->fetchColumn();
        if ($n <= 1) {
            throw HttpException::conflict('Hệ thống phải còn ít nhất một quản trị viên đang hoạt động');
        }
    }

    private function find(int $id): array
    {
        $u = User::findById($id);
        if (!$u || !in_array($u['role'], ['admin', 'staff'], true)) {
            throw HttpException::notFound('Không tìm thấy nhân viên');
        }
        return $u;
    }
}
