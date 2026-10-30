<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Database;
use App\Core\Request;
use App\Core\Response;

/**
 * 1.5 Báo cáo & dashboard (chỉ admin).
 * Quy ước: doanh thu = tổng tiền các đơn ĐÃ HOÀN THÀNH, tính theo ngày đặt hàng (orders.created_at).
 */
final class ReportController
{
    /** GET /api/admin/reports/summary?from=&to= */
    public function summary(Request $req): void
    {
        [$from, $to] = $this->range($req);
        $pdo = Database::pdo();
        $s = $pdo->prepare(
            "SELECT COUNT(*) AS total_orders,
                SUM(status = 'completed') AS completed_orders,
                SUM(status = 'cancelled') AS cancelled_orders,
                SUM(status NOT IN ('completed','cancelled')) AS processing_orders,
                COALESCE(SUM(CASE WHEN status = 'completed' THEN total END), 0) AS revenue,
                COALESCE(SUM(CASE WHEN status = 'completed' THEN (SELECT SUM(quantity) FROM order_items WHERE order_id = orders.id) END), 0) AS items_sold
             FROM orders WHERE created_at BETWEEN ? AND ?"
        );
        $s->execute([$from, $to]);
        $row = array_map(fn ($v) => (float) $v, $s->fetch());

        $c = $pdo->prepare("SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id WHERE r.code = 'customer' AND u.created_at BETWEEN ? AND ?");
        $c->execute([$from, $to]);

        $byStatus = $pdo->prepare('SELECT status, COUNT(*) FROM orders WHERE created_at BETWEEN ? AND ? GROUP BY status');
        $byStatus->execute([$from, $to]);

        Response::ok($row + [
            'avg_order_value' => $row['completed_orders'] > 0 ? round($row['revenue'] / $row['completed_orders']) : 0,
            'new_customers' => (int) $c->fetchColumn(),
            'by_status' => array_map('intval', $byStatus->fetchAll(\PDO::FETCH_KEY_PAIR)),
            'pending_orders_now' => (int) $pdo->query("SELECT COUNT(*) FROM orders WHERE status = 'pending'")->fetchColumn(),
            'from' => substr($from, 0, 10),
            'to' => substr($to, 0, 10),
        ]);
    }

    /** GET /api/admin/reports/revenue?group=day|week|month&from=&to= – chuỗi thời gian, có điền 0 cho kỳ trống. */
    public function revenue(Request $req): void
    {
        [$from, $to] = $this->range($req);
        $group = in_array($req->query('group'), ['day', 'week', 'month'], true) ? $req->query('group') : 'day';
        // Nhãn kỳ: ngày = Y-m-d, tuần = ngày thứ Hai đầu tuần, tháng = Y-m
        $key = match ($group) {
            'day' => "DATE_FORMAT(created_at, '%Y-%m-%d')",
            'week' => "DATE_FORMAT(DATE_SUB(DATE(created_at), INTERVAL WEEKDAY(created_at) DAY), '%Y-%m-%d')",
            'month' => "DATE_FORMAT(created_at, '%Y-%m')",
        };
        $stmt = Database::pdo()->prepare(
            "SELECT $key AS period,
                COALESCE(SUM(CASE WHEN status = 'completed' THEN total END), 0) AS revenue,
                SUM(status = 'completed') AS completed, SUM(status = 'cancelled') AS cancelled, COUNT(*) AS orders
             FROM orders WHERE created_at BETWEEN ? AND ? GROUP BY period"
        );
        $stmt->execute([$from, $to]);
        $data = [];
        foreach ($stmt->fetchAll() as $r) {
            $data[$r['period']] = $r;
        }

        // Sinh đủ các kỳ trong khoảng để biểu đồ không bị "nhảy cóc"
        $series = [];
        $cur = new \DateTime(substr($from, 0, 10));
        $end = new \DateTime(substr($to, 0, 10));
        if ($group === 'week') {
            $cur->modify('monday this week');
        } elseif ($group === 'month') {
            $cur->modify('first day of this month');
        }
        $step = ['day' => '+1 day', 'week' => '+1 week', 'month' => '+1 month'][$group];
        $guard = 0;
        while ($cur <= $end && $guard++ < 400) {
            $p = $cur->format($group === 'month' ? 'Y-m' : 'Y-m-d');
            $r = $data[$p] ?? null;
            $series[] = [
                'period' => $p,
                'revenue' => (float) ($r['revenue'] ?? 0),
                'orders' => (int) ($r['orders'] ?? 0),
                'completed' => (int) ($r['completed'] ?? 0),
                'cancelled' => (int) ($r['cancelled'] ?? 0),
            ];
            $cur->modify($step);
        }
        Response::ok(['group' => $group, 'series' => $series]);
    }

    /** GET /api/admin/reports/top-products?from=&to=&limit= – theo số lượng bán trong đơn hoàn thành. */
    public function topProducts(Request $req): void
    {
        [$from, $to] = $this->range($req);
        $limit = min(20, max(1, (int) $req->query('limit', 10)));
        $stmt = Database::pdo()->prepare(
            "SELECT oi.product_id, MAX(oi.product_name) AS product_name, p.slug, SUM(oi.quantity) AS quantity, SUM(oi.line_total) AS revenue
             FROM order_items oi JOIN orders o ON o.id = oi.order_id LEFT JOIN products p ON p.id = oi.product_id
             WHERE o.status = 'completed' AND o.created_at BETWEEN ? AND ?
             GROUP BY oi.product_id, p.slug ORDER BY quantity DESC, revenue DESC LIMIT $limit"
        );
        $stmt->execute([$from, $to]);
        Response::ok(array_map(fn ($r) => ['quantity' => (int) $r['quantity'], 'revenue' => (float) $r['revenue']] + $r, $stmt->fetchAll()));
    }

    /** GET /api/admin/reports/low-stock?threshold= – biến thể sắp hết hàng của sản phẩm đang bán. */
    public function lowStock(Request $req): void
    {
        $t = min(100, max(0, (int) $req->query('threshold', 3)));
        $stmt = Database::pdo()->prepare(
            "SELECT v.id, v.sku, v.stock, s.value AS size, c.name AS color_name, p.id AS product_id, p.name AS product_name
             FROM product_variants v JOIN products p ON p.id = v.product_id
             JOIN sizes s ON s.id = v.size_id JOIN colors c ON c.id = v.color_id
             WHERE p.status = 'active' AND p.deleted_at IS NULL AND v.stock <= ?
             ORDER BY v.stock, p.name LIMIT 50"
        );
        $stmt->execute([$t]);
        Response::ok($stmt->fetchAll());
    }

    /** Khoảng thời gian; mặc định 30 ngày gần nhất. */
    private function range(Request $req): array
    {
        $ok = fn ($v) => is_string($v) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) && strtotime($v);
        $to = $ok($req->query('to')) ? $req->query('to') : date('Y-m-d');
        $from = $ok($req->query('from')) ? $req->query('from') : date('Y-m-d', strtotime('-29 days'));
        if ($from > $to) {
            [$from, $to] = [$to, $from];
        }
        return ["$from 00:00:00", "$to 23:59:59"];
    }
}
