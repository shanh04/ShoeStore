<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Database;
use App\Core\HttpException;
use App\Helpers\Mailer;
use App\Helpers\Env;
use PDO;

/**
 * Nghiệp vụ đơn hàng: đặt hàng (transaction + khóa tồn kho), đổi trạng thái, hoàn kho khi hủy.
 */
final class Order
{
    public const STATUS_LABELS = [
        'pending' => 'Chờ xác nhận', 'confirmed' => 'Đã xác nhận', 'preparing' => 'Đang chuẩn bị',
        'shipping' => 'Đang giao', 'completed' => 'Hoàn thành', 'cancelled' => 'Đã hủy',
    ];

    /** Luồng trạng thái hợp lệ. */
    public const TRANSITIONS = [
        'pending' => ['confirmed', 'cancelled'],
        'confirmed' => ['preparing', 'cancelled'],
        'preparing' => ['shipping', 'cancelled'],
        'shipping' => ['completed'],
        'completed' => [],
        'cancelled' => [],
    ];

    /**
     * Đặt hàng từ giỏ của user.
     * $info: recipient_name, phone, address_text, note, payment_method
     * Trả về [order, created(bool)] – created=false khi trùng idempotency key (trả lại đơn cũ).
     */
    public static function place(int $userId, array $info, string $idemKey): array
    {
        if ($existing = self::findByIdempotency($userId, $idemKey)) {
            return [$existing, false];
        }

        try {
            $orderId = Database::transaction(function (PDO $pdo) use ($userId, $info, $idemKey) {
                $cartId = Cart::idFor($userId);
                // Khóa giỏ hàng: 2 request đặt hàng song song của cùng user sẽ chạy tuần tự
                $pdo->prepare('SELECT id FROM carts WHERE id = ? FOR UPDATE')->execute([$cartId]);
                $stmt = $pdo->prepare('SELECT variant_id, quantity FROM cart_items WHERE cart_id = ?');
                $stmt->execute([$cartId]);
                $lines = $stmt->fetchAll();
                if (!$lines) {
                    throw HttpException::badRequest('Giỏ hàng trống');
                }

                // Khóa các dòng tồn kho liên quan (SELECT ... FOR UPDATE) rồi mới kiểm tra
                $vars = Cart::variants(array_column($lines, 'variant_id'), true);
                $errors = [];
                $subtotal = 0;
                foreach ($lines as $l) {
                    $v = $vars[$l['variant_id']] ?? null;
                    $qty = (int) $l['quantity'];
                    if (!$v || !$v['available']) {
                        $errors[] = 'Một sản phẩm trong giỏ đã ngừng kinh doanh';
                    } elseif ($v['stock'] < $qty) {
                        $errors[] = "{$v['product_name']} (size {$v['size']}, {$v['color_name']}) chỉ còn {$v['stock']} sản phẩm";
                    } else {
                        $subtotal += $v['price'] * $qty;
                    }
                }
                if ($errors) {
                    throw new HttpException(409, 'Một số sản phẩm không đủ hàng, vui lòng kiểm tra lại giỏ hàng', ['cart' => $errors]);
                }

                $fee = Cart::shippingFee($subtotal);
                $pdo->prepare(
                    'INSERT INTO orders (code, user_id, recipient_name, phone, address_text, note, payment_method,
                        subtotal, shipping_fee, total, idempotency_key)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                )->execute([
                    self::newCode(), $userId, $info['recipient_name'], $info['phone'], $info['address_text'],
                    $info['note'] ?: null, $info['payment_method'], $subtotal, $fee, $subtotal + $fee, $idemKey,
                ]);
                $orderId = (int) $pdo->lastInsertId();

                $insItem = $pdo->prepare(
                    'INSERT INTO order_items (order_id, variant_id, product_id, product_name, image, sku, size_value, color_name,
                        unit_price, quantity, line_total) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                );
                // Điều kiện stock >= ? là lớp bảo vệ thứ 2, không bao giờ để tồn âm
                $decStock = $pdo->prepare('UPDATE product_variants SET stock = stock - ? WHERE id = ? AND stock >= ?');
                $log = $pdo->prepare("INSERT INTO stock_movements (variant_id, change_qty, reason, order_id, user_id) VALUES (?, ?, 'order', ?, ?)");
                foreach ($lines as $l) {
                    $v = $vars[$l['variant_id']];
                    $qty = (int) $l['quantity'];
                    $insItem->execute([$orderId, $v['id'], $v['product_id'], $v['product_name'], $v['image'], $v['sku'],
                        $v['size'], $v['color_name'], $v['price'], $qty, $v['price'] * $qty]);
                    $decStock->execute([$qty, $v['id'], $qty]);
                    if ($decStock->rowCount() !== 1) {
                        throw HttpException::conflict('Tồn kho vừa thay đổi, vui lòng thử lại');
                    }
                    $log->execute([$v['id'], -$qty, $orderId, $userId]);
                }

                self::logStatus($pdo, $orderId, null, 'pending', $userId, 'Khách hàng đặt hàng');
                $pdo->prepare('DELETE FROM cart_items WHERE cart_id = ?')->execute([$cartId]);
                return $orderId;
            });
        } catch (\PDOException $e) {
            // Trùng UNIQUE(user_id, idempotency_key) do 2 request đến gần như cùng lúc
            if ($e->getCode() === '23000' && ($existing = self::findByIdempotency($userId, $idemKey))) {
                return [$existing, false];
            }
            throw $e;
        }

        $order = self::detail($orderId);
        self::notify($order, 'Đặt hàng thành công');
        return [$order, true];
    }

    /**
     * Đổi trạng thái. $actor = ['id'=>.., 'role'=>..]. Hủy đơn -> hoàn tồn kho.
     */
    public static function changeStatus(int $orderId, string $to, array $actor, ?string $note = null): array
    {
        Database::transaction(function (PDO $pdo) use ($orderId, $to, $actor, $note) {
            $stmt = $pdo->prepare('SELECT id, status, payment_method, tracking_code FROM orders WHERE id = ? FOR UPDATE');
            $stmt->execute([$orderId]);
            $o = $stmt->fetch() ?: throw HttpException::notFound('Không tìm thấy đơn hàng');
            $from = $o['status'];

            if (!in_array($to, self::TRANSITIONS[$from] ?? [], true)) {
                throw HttpException::conflict(sprintf('Không thể chuyển đơn từ "%s" sang "%s"',
                    self::STATUS_LABELS[$from] ?? $from, self::STATUS_LABELS[$to] ?? $to));
            }
            if ($actor['role'] === 'customer' && !($from === 'pending' && $to === 'cancelled')) {
                throw HttpException::forbidden('Bạn chỉ có thể hủy đơn khi đơn đang chờ xác nhận');
            }

            $historyNote = $note;
            if ($to === 'preparing') {
                if (!in_array($actor['role'], ['admin', 'staff'], true)) {
                    throw HttpException::forbidden('Chỉ nhân viên hoặc quản trị viên mới có thể chuẩn bị đơn hàng');
                }
                $trackingCode = $o['tracking_code'];
                if (!$trackingCode) {
                    $exists = $pdo->prepare('SELECT 1 FROM orders WHERE tracking_code = ?');
                    for ($attempt = 0; $attempt < 10; $attempt++) {
                        $candidate = self::newTrackingCode();
                        $exists->execute([$candidate]);
                        if ($exists->fetchColumn() === false) {
                            $trackingCode = $candidate;
                            break;
                        }
                    }
                    if (!$trackingCode) {
                        throw new \RuntimeException('Không thể tạo mã vận đơn duy nhất sau nhiều lần thử');
                    }
                    $pdo->prepare('UPDATE orders SET tracking_code = ? WHERE id = ?')->execute([$trackingCode, $orderId]);
                }
                $historyNote = 'Mã vận đơn: ' . $trackingCode
                    . ($note ? ' | ' . mb_substr(strip_tags($note), 0, 200) : '');
            }

            $extra = '';
            if ($to === 'cancelled') {
                self::restock($pdo, $orderId, (int) $actor['id']);
                $extra = ', cancelled_reason = ' . $pdo->quote(mb_substr((string) $note, 0, 255));
            }
            if ($to === 'completed') {
                // COD: giao thành công = đã thu tiền. Cộng số lượng đã bán cho thống kê.
                if ($o['payment_method'] === 'cod') {
                    $extra = ", payment_status = 'paid'";
                }
                $pdo->prepare(
                    'UPDATE products p JOIN (SELECT product_id, SUM(quantity) q FROM order_items WHERE order_id = ? AND product_id IS NOT NULL GROUP BY product_id) x
                     ON x.product_id = p.id SET p.sold_count = p.sold_count + x.q'
                )->execute([$orderId]);
            }
            $pdo->prepare("UPDATE orders SET status = ? $extra WHERE id = ?")->execute([$to, $orderId]);
            self::logStatus($pdo, $orderId, $from, $to, (int) $actor['id'], $historyNote);
        });

        $order = self::detail($orderId);
        self::notify($order, 'Cập nhật trạng thái đơn hàng: ' . self::STATUS_LABELS[$to]);
        return $order;
    }

    /** Hoàn lại tồn kho cho các dòng của đơn (gọi trong transaction). */
    private static function restock(PDO $pdo, int $orderId, int $userId): void
    {
        $items = $pdo->prepare('SELECT variant_id, quantity FROM order_items WHERE order_id = ? AND variant_id IS NOT NULL ORDER BY variant_id');
        $items->execute([$orderId]);
        $lock = $pdo->prepare('SELECT id FROM product_variants WHERE id = ? FOR UPDATE');
        $inc = $pdo->prepare('UPDATE product_variants SET stock = stock + ? WHERE id = ?');
        $log = $pdo->prepare("INSERT INTO stock_movements (variant_id, change_qty, reason, order_id, user_id) VALUES (?, ?, 'cancel', ?, ?)");
        foreach ($items->fetchAll() as $it) {
            $lock->execute([$it['variant_id']]);
            if ($lock->fetchColumn() === false) {
                continue;   // biến thể đã bị xóa
            }
            $inc->execute([$it['quantity'], $it['variant_id']]);
            $log->execute([$it['variant_id'], $it['quantity'], $orderId, $userId]);
        }
    }

    public static function setPaymentStatus(int $orderId, string $status): void
    {
        Database::pdo()->prepare('UPDATE orders SET payment_status = ? WHERE id = ?')->execute([$status, $orderId]);
    }

    /** Chi tiết đơn + sản phẩm + lịch sử trạng thái. */
    public static function detail(int $id): ?array
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT o.*, u.full_name AS customer_name, u.email AS customer_email FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = ?'
        );
        $stmt->execute([$id]);
        $o = $stmt->fetch();
        if (!$o) {
            return null;
        }
        $items = $pdo->prepare(
            'SELECT oi.*, p.slug FROM order_items oi LEFT JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ? ORDER BY oi.id'
        );
        $items->execute([$id]);
        $o['items'] = $items->fetchAll();
        foreach ($o['items'] as &$i) {
            $i['unit_price'] = (float) $i['unit_price'];
            $i['line_total'] = (float) $i['line_total'];
            $i['quantity'] = (int) $i['quantity'];
        }
        unset($i);

        $h = $pdo->prepare(
            'SELECT h.from_status, h.to_status, h.note, h.created_at, u.full_name AS changed_by_name, r.code AS changed_by_role
             FROM order_status_histories h LEFT JOIN users u ON u.id = h.changed_by LEFT JOIN roles r ON r.id = u.role_id
             WHERE h.order_id = ? ORDER BY h.id'
        );
        $h->execute([$id]);
        $o['history'] = $h->fetchAll();
        foreach (['subtotal', 'shipping_fee', 'total'] as $k) {
            $o[$k] = (float) $o[$k];
        }
        $o['id'] = (int) $o['id'];
        $o['user_id'] = (int) $o['user_id'];
        $o['allowed_transitions'] = self::TRANSITIONS[$o['status']];
        unset($o['idempotency_key']);
        return $o;
    }

    public static function findIdByCode(string $code, ?int $userId = null): ?int
    {
        $sql = 'SELECT id FROM orders WHERE code = ?' . ($userId ? ' AND user_id = ?' : '');
        $stmt = Database::pdo()->prepare($sql);
        $stmt->execute($userId ? [$code, $userId] : [$code]);
        $id = $stmt->fetchColumn();
        return $id === false ? null : (int) $id;
    }

    private static function findByIdempotency(int $userId, string $key): ?array
    {
        $stmt = Database::pdo()->prepare('SELECT id FROM orders WHERE user_id = ? AND idempotency_key = ?');
        $stmt->execute([$userId, $key]);
        $id = $stmt->fetchColumn();
        return $id === false ? null : self::detail((int) $id);
    }

    private static function logStatus(PDO $pdo, int $orderId, ?string $from, string $to, int $by, ?string $note): void
    {
        $pdo->prepare('INSERT INTO order_status_histories (order_id, from_status, to_status, changed_by, note) VALUES (?, ?, ?, ?, ?)')
            ->execute([$orderId, $from, $to, $by, $note ? mb_substr(strip_tags($note), 0, 255) : null]);
    }

    /** Mã đơn: DH + yymmdd + 4 ký tự ngẫu nhiên, vd DH261030A3F9 */
    private static function newCode(): string
    {
        return 'DH' . date('ymd') . strtoupper(bin2hex(random_bytes(2)));
    }

    /** Mã vận đơn: SSX + YYYYMMDD + 6 ký tự hex ngẫu nhiên. */
    private static function newTrackingCode(): string
    {
        return 'SSX' . date('Ymd') . strtoupper(bin2hex(random_bytes(8)));
    }

    /** Email thông báo cho khách (lỗi gửi mail không được làm hỏng nghiệp vụ). */
    private static function notify(array $o, string $title): void
    {
        try {
            $rows = '';
            foreach ($o['items'] as $i) {
                $rows .= '<tr><td>' . Mailer::e($i['product_name']) . ' (size ' . Mailer::e($i['size_value']) . ', ' . Mailer::e($i['color_name'])
                    . ')</td><td align="right">x' . $i['quantity'] . '</td><td align="right">' . number_format($i['line_total'], 0, ',', '.') . 'đ</td></tr>';
            }
            $link = rtrim(Env::get('FRONTEND_URL', ''), '/') . '/account/orders/' . rawurlencode($o['code']);
            Mailer::send($o['customer_email'], "[ShoeStore] $title – đơn {$o['code']}", Mailer::layout($title,
                '<p>Mã đơn: <b>' . Mailer::e($o['code']) . '</b> – Trạng thái: <b>' . self::STATUS_LABELS[$o['status']] . '</b></p>'
                . '<table width="100%" cellpadding="4" style="border-collapse:collapse">' . $rows . '</table>'
                . '<p>Tổng thanh toán: <b>' . number_format($o['total'], 0, ',', '.') . 'đ</b></p>'
                . '<p><a href="' . Mailer::e($link) . '">Xem chi tiết đơn hàng</a></p>'
            ));
        } catch (\Throwable $e) {
            \App\Helpers\Logger::error($e);
        }
    }
}
