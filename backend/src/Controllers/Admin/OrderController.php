<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Helpers\Validator;
use App\Models\Order;

/** 1.4 Quản lý đơn hàng (admin + staff). */
final class OrderController
{
    /** GET /api/admin/orders?code=&status=&from=&to=&payment_method=&page= */
    public function index(Request $req): void
    {
        [$page, $per, $offset] = $req->pagination(20, 100);
        $where = ['1=1'];
        $args = [];
        if (($code = trim((string) $req->query('code', ''))) !== '') {
            // Tìm theo mã đơn, SĐT hoặc tên người nhận
            $like = '%' . addcslashes($code, '%_\\') . '%';
            $where[] = '(o.code LIKE ? OR o.phone LIKE ? OR o.recipient_name LIKE ?)';
            array_push($args, $like, $like, $like);
        }
        $status = (string) $req->query('status', '');
        if (isset(Order::STATUS_LABELS[$status])) {
            $where[] = 'o.status = ?';
            $args[] = $status;
        }
        if (in_array($pm = (string) $req->query('payment_method', ''), ['cod', 'bank_transfer'], true)) {
            $where[] = 'o.payment_method = ?';
            $args[] = $pm;
        }
        if ($from = $this->date($req->query('from'))) {
            $where[] = 'o.created_at >= ?';
            $args[] = "$from 00:00:00";
        }
        if ($to = $this->date($req->query('to'))) {
            $where[] = 'o.created_at <= ?';
            $args[] = "$to 23:59:59";
        }
        $w = implode(' AND ', $where);
        $pdo = Database::pdo();
        $count = $pdo->prepare("SELECT COUNT(*) FROM orders o WHERE $w");
        $count->execute($args);
        $stmt = $pdo->prepare(
            "SELECT o.id, o.code, o.recipient_name, o.phone, o.status, o.payment_method, o.payment_status, o.total, o.created_at,
                (SELECT SUM(quantity) FROM order_items WHERE order_id = o.id) AS item_count
             FROM orders o WHERE $w ORDER BY o.created_at DESC, o.id DESC LIMIT $per OFFSET $offset"
        );
        $stmt->execute($args);
        $rows = array_map(fn ($r) => ['total' => (float) $r['total'], 'item_count' => (int) $r['item_count']] + $r, $stmt->fetchAll());

        // Đếm theo trạng thái cho các tab
        $counts = $pdo->query('SELECT status, COUNT(*) c FROM orders GROUP BY status')->fetchAll(\PDO::FETCH_KEY_PAIR);
        $total = (int) $count->fetchColumn();
        Response::ok($rows, null, [
            'page' => $page, 'per_page' => $per, 'total' => $total,
            'last_page' => max(1, (int) ceil($total / $per)),
            'status_counts' => array_map('intval', $counts),
        ]);
    }

    /** GET /api/admin/orders/{id} */
    public function show(Request $req): void
    {
        Response::ok(Order::detail((int) $req->param('id')) ?? throw HttpException::notFound('Không tìm thấy đơn hàng'));
    }

    /** PATCH /api/admin/orders/{id}/status {status, note?} */
    public function updateStatus(Request $req): void
    {
        $d = Validator::make($req->body(), [
            'status' => 'required|in:' . implode(',', array_keys(Order::STATUS_LABELS)),
            'note' => 'nullable|string|max:255',
        ]);
        $order = Order::changeStatus((int) $req->param('id'), $d['status'], $req->user, $d['note'] ?? null);
        Response::ok($order, 'Đã cập nhật trạng thái: ' . Order::STATUS_LABELS[$d['status']]);
    }

    /** PATCH /api/admin/orders/{id}/payment {payment_status: paid|unpaid} – xác nhận đã nhận chuyển khoản. */
    public function updatePayment(Request $req): void
    {
        $id = (int) $req->param('id');
        Order::detail($id) ?? throw HttpException::notFound('Không tìm thấy đơn hàng');
        $d = Validator::make($req->body(), ['payment_status' => 'required|in:paid,unpaid']);
        Order::setPaymentStatus($id, $d['payment_status']);
        Response::ok(Order::detail($id), $d['payment_status'] === 'paid' ? 'Đã xác nhận thanh toán' : 'Đã chuyển về chưa thanh toán');
    }

    private function date(mixed $v): ?string
    {
        return is_string($v) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : null;
    }
}
