<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Helpers\Env;
use App\Helpers\Validator;
use App\Models\Order;

/** 2.4 Đặt hàng, theo dõi đơn, hủy đơn (khách hàng). */
final class OrderController
{
    /** POST /api/orders  (header Idempotency-Key bắt buộc) */
    public function store(Request $req): void
    {
        $user = $req->user;
        if (!$user['email_verified_at']) {
            throw HttpException::forbidden('Vui lòng xác thực email trước khi đặt hàng');
        }
        $key = (string) $req->header('Idempotency-Key');
        if (!preg_match('/^[A-Za-z0-9\-]{8,64}$/', $key)) {
            throw HttpException::badRequest('Thiếu hoặc sai Idempotency-Key');
        }
        $d = Validator::make($req->body(), [
            'recipient_name' => 'required|string|min:2|max:100',
            'phone' => 'required|phone',
            'address_text' => 'required|string|min:10|max:500',
            'note' => 'nullable|string|max:500',
            'payment_method' => 'required|in:cod,bank_transfer',
        ]);
        foreach (['recipient_name', 'address_text', 'note'] as $f) {
            $d[$f] = isset($d[$f]) ? strip_tags((string) $d[$f]) : null;
        }

        [$order, $created] = Order::place((int) $user['id'], $d, $key);
        $order['bank_info'] = $order['payment_method'] === 'bank_transfer' ? Env::get('BANK_INFO') : null;
        $created ? Response::created($order, 'Đặt hàng thành công') : Response::ok($order, 'Đơn hàng đã được tạo trước đó');
    }

    /** GET /api/orders?status=&page= */
    public function index(Request $req): void
    {
        [$page, $per, $offset] = $req->pagination(10, 50);
        $uid = (int) $req->user['id'];
        $where = 'o.user_id = ?';
        $args = [$uid];
        $status = (string) $req->query('status', '');
        if (isset(Order::STATUS_LABELS[$status])) {
            $where .= ' AND o.status = ?';
            $args[] = $status;
        }
        $pdo = Database::pdo();
        $count = $pdo->prepare("SELECT COUNT(*) FROM orders o WHERE $where");
        $count->execute($args);
        $stmt = $pdo->prepare(
            "SELECT o.id, o.code, o.status, o.payment_method, o.payment_status, o.total, o.created_at,
                (SELECT SUM(quantity) FROM order_items WHERE order_id = o.id) AS item_count,
                (SELECT image FROM order_items WHERE order_id = o.id ORDER BY id LIMIT 1) AS image,
                (SELECT product_name FROM order_items WHERE order_id = o.id ORDER BY id LIMIT 1) AS first_product
             FROM orders o WHERE $where ORDER BY o.created_at DESC, o.id DESC LIMIT $per OFFSET $offset"
        );
        $stmt->execute($args);
        $rows = array_map(fn ($r) => ['total' => (float) $r['total'], 'item_count' => (int) $r['item_count']] + $r, $stmt->fetchAll());
        Response::paginated($rows, (int) $count->fetchColumn(), $page, $per);
    }

    /** GET /api/orders/{code} – chỉ xem được đơn của chính mình. */
    public function show(Request $req): void
    {
        $order = Order::detail($this->ownedId($req));
        $order['bank_info'] = $order['payment_method'] === 'bank_transfer' ? Env::get('BANK_INFO') : null;
        Response::ok($order);
    }

    /** POST /api/orders/{code}/cancel {reason?} – chỉ khi đơn đang chờ xác nhận. */
    public function cancel(Request $req): void
    {
        $d = Validator::make($req->body(), ['reason' => 'nullable|string|max:255']);
        $order = Order::changeStatus($this->ownedId($req), 'cancelled', $req->user, 'Khách hủy: ' . ($d['reason'] ?? 'không nêu lý do'));
        Response::ok($order, 'Đã hủy đơn hàng');
    }

    private function ownedId(Request $req): int
    {
        return Order::findIdByCode((string) $req->param('code'), (int) $req->user['id'])
            ?? throw HttpException::notFound('Không tìm thấy đơn hàng');
    }
}
