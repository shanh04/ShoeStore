<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Models\Address;

/** 1.5 Quản lý khách hàng & lịch sử mua hàng (admin + staff). */
final class CustomerController
{
    /** Thống kê mua hàng: chỉ đơn hoàn thành mới tính vào chi tiêu. */
    private const STATS = "
        (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS order_count,
        (SELECT COALESCE(SUM(o.total), 0) FROM orders o WHERE o.user_id = u.id AND o.status = 'completed') AS total_spent,
        (SELECT MAX(o.created_at) FROM orders o WHERE o.user_id = u.id) AS last_order_at";

    /** GET /api/admin/customers?q=&status=&sort=&page= */
    public function index(Request $req): void
    {
        [$page, $per, $offset] = $req->pagination(20, 100);
        $where = ["r.code = 'customer'"];
        $args = [];
        if (($q = trim((string) $req->query('q', ''))) !== '') {
            $like = '%' . addcslashes($q, '%_\\') . '%';
            $where[] = '(u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)';
            array_push($args, $like, $like, $like);
        }
        if (in_array($s = (string) $req->query('status', ''), ['active', 'locked'], true)) {
            $where[] = 'u.status = ?';
            $args[] = $s;
        }
        $order = match ($req->query('sort')) {
            'spent' => 'total_spent DESC',
            'orders' => 'order_count DESC',
            'name' => 'u.full_name ASC',
            default => 'u.created_at DESC',
        };
        $w = implode(' AND ', $where);
        $pdo = Database::pdo();
        $count = $pdo->prepare("SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id WHERE $w");
        $count->execute($args);
        $stmt = $pdo->prepare(
            "SELECT u.id, u.full_name, u.email, u.phone, u.status, u.email_verified_at, u.created_at, " . self::STATS . ",
                (SELECT CONCAT(street, ', ', ward, ', ', district, ', ', province) FROM addresses a
                    WHERE a.user_id = u.id ORDER BY a.is_default DESC, a.id DESC LIMIT 1) AS address
             FROM users u JOIN roles r ON r.id = u.role_id WHERE $w ORDER BY $order, u.id DESC LIMIT $per OFFSET $offset"
        );
        $stmt->execute($args);
        Response::paginated(array_map([$this, 'cast'], $stmt->fetchAll()), (int) $count->fetchColumn(), $page, $per);
    }

    /** GET /api/admin/customers/{id} */
    public function show(Request $req): void
    {
        $id = (int) $req->param('id');
        $stmt = Database::pdo()->prepare(
            "SELECT u.id, u.full_name, u.email, u.phone, u.status, u.email_verified_at, u.created_at, " . self::STATS . "
             FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ? AND r.code = 'customer'"
        );
        $stmt->execute([$id]);
        $c = $stmt->fetch() ?: throw HttpException::notFound('Không tìm thấy khách hàng');
        $c = $this->cast($c);
        $c['addresses'] = Address::listByUser($id);
        Response::ok($c);
    }

    /** GET /api/admin/customers/{id}/orders?page= – lịch sử mua hàng. */
    public function orders(Request $req): void
    {
        [$page, $per, $offset] = $req->pagination(10, 50);
        $id = (int) $req->param('id');
        $pdo = Database::pdo();
        $count = $pdo->prepare('SELECT COUNT(*) FROM orders WHERE user_id = ?');
        $count->execute([$id]);
        $stmt = $pdo->prepare(
            "SELECT o.id, o.code, o.status, o.payment_method, o.payment_status, o.total, o.created_at,
                (SELECT GROUP_CONCAT(CONCAT(product_name, ' (', size_value, '/', color_name, ') x', quantity) SEPARATOR '; ')
                    FROM order_items WHERE order_id = o.id) AS items_text
             FROM orders o WHERE o.user_id = ? ORDER BY o.created_at DESC LIMIT $per OFFSET $offset"
        );
        $stmt->execute([$id]);
        $rows = array_map(fn ($r) => ['total' => (float) $r['total']] + $r, $stmt->fetchAll());
        Response::paginated($rows, (int) $count->fetchColumn(), $page, $per);
    }

    private function cast(array $r): array
    {
        $r['id'] = (int) $r['id'];
        $r['order_count'] = (int) $r['order_count'];
        $r['total_spent'] = (float) $r['total_spent'];
        return $r;
    }
}
