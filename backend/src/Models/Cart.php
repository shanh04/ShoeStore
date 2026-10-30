<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Database;
use App\Helpers\Env;
use App\Helpers\Str;

final class Cart
{
    /** Lấy (hoặc tạo) id giỏ hàng của user. */
    public static function idFor(int $userId): int
    {
        $pdo = Database::pdo();
        $pdo->prepare('INSERT IGNORE INTO carts (user_id) VALUES (?)')->execute([$userId]);
        $stmt = $pdo->prepare('SELECT id FROM carts WHERE user_id = ?');
        $stmt->execute([$userId]);
        return (int) $stmt->fetchColumn();
    }

    /** Giỏ hàng đầy đủ của user (giá, tồn kho luôn lấy mới từ DB). */
    public static function forUser(int $userId): array
    {
        $stmt = Database::pdo()->prepare(
            'SELECT ci.id, ci.variant_id, ci.quantity FROM cart_items ci JOIN carts c ON c.id = ci.cart_id WHERE c.user_id = ? ORDER BY ci.id'
        );
        $stmt->execute([$userId]);
        return self::build($stmt->fetchAll());
    }

    /** Dựng giỏ cho khách vãng lai từ [{variant_id, quantity}] lưu ở localStorage. */
    public static function preview(array $rows): array
    {
        $clean = [];
        foreach ($rows as $i => $r) {
            if (is_array($r) && (int) ($r['variant_id'] ?? 0) > 0) {
                $clean[] = ['id' => null, 'variant_id' => (int) $r['variant_id'], 'quantity' => max(1, (int) ($r['quantity'] ?? 1))];
            }
        }
        return self::build(array_slice($clean, 0, 50));
    }

    /** Thông tin biến thể dùng cho giỏ hàng/đặt hàng. */
    public static function variants(array $ids, bool $forUpdate = false): array
    {
        if (!$ids) {
            return [];
        }
        sort($ids);   // khóa theo thứ tự id cố định để tránh deadlock khi nhiều đơn cùng lúc
        $stmt = Database::pdo()->prepare(
            'SELECT v.id, v.product_id, v.sku, v.stock, v.color_id, v.size_id, s.value AS size, c.name AS color_name, c.hex_code,
                    COALESCE(v.price_override, p.sale_price, p.base_price) AS price, p.base_price,
                    p.name AS product_name, p.slug, (p.status = \'active\' AND p.deleted_at IS NULL) AS available,
                    (SELECT path FROM product_images i WHERE i.product_id = p.id
                        ORDER BY (i.color_id = v.color_id) DESC, i.is_primary DESC, i.sort_order, i.id LIMIT 1) AS image
             FROM product_variants v
             JOIN products p ON p.id = v.product_id
             JOIN sizes s ON s.id = v.size_id JOIN colors c ON c.id = v.color_id
             WHERE v.id IN (' . Str::placeholders($ids) . ') ORDER BY v.id' . ($forUpdate ? ' FOR UPDATE' : '')
        );
        $stmt->execute(array_values($ids));
        $out = [];
        foreach ($stmt->fetchAll() as $r) {
            $r['id'] = (int) $r['id'];
            $r['product_id'] = (int) $r['product_id'];
            $r['stock'] = (int) $r['stock'];
            $r['price'] = (float) $r['price'];
            $r['base_price'] = (float) $r['base_price'];
            $r['available'] = (bool) $r['available'];
            $out[$r['id']] = $r;
        }
        return $out;
    }

    public static function shippingFee(float $subtotal): float
    {
        if ($subtotal <= 0 || $subtotal >= Env::int('FREE_SHIPPING_THRESHOLD', 500000)) {
            return 0;
        }
        return (float) Env::int('SHIPPING_FEE', 30000);
    }

    private static function build(array $rows): array
    {
        $vars = self::variants(array_unique(array_column($rows, 'variant_id')));
        $items = [];
        $subtotal = 0;
        foreach ($rows as $r) {
            $v = $vars[$r['variant_id']] ?? null;
            if (!$v) {
                continue;   // biến thể đã bị xóa
            }
            // Dòng hết hàng/thiếu hàng không tính vào tạm tính
            $ok = $v['available'] && $v['stock'] >= $r['quantity'];
            $line = $v['price'] * $r['quantity'];
            if ($ok) {
                $subtotal += $line;
            }
            $items[] = [
                'id' => $r['id'] === null ? null : (int) $r['id'],
                'variant_id' => $v['id'], 'product_id' => $v['product_id'], 'quantity' => (int) $r['quantity'],
                'product_name' => $v['product_name'], 'slug' => $v['slug'], 'image' => $v['image'], 'sku' => $v['sku'],
                'size' => $v['size'], 'size_id' => (int) $v['size_id'], 'color_id' => (int) $v['color_id'],
                'color_name' => $v['color_name'], 'hex_code' => $v['hex_code'],
                'price' => $v['price'], 'base_price' => $v['base_price'], 'stock' => $v['stock'],
                'line_total' => $line,
                // Lý do không đặt được (null = hợp lệ)
                'problem' => !$v['available'] ? 'Sản phẩm đã ngừng kinh doanh'
                    : ($v['stock'] === 0 ? 'Đã hết hàng' : ($v['stock'] < $r['quantity'] ? "Chỉ còn {$v['stock']} sản phẩm" : null)),
            ];
        }
        $fee = self::shippingFee($subtotal);
        return [
            'items' => $items,
            'count' => array_sum(array_column($items, 'quantity')),
            'subtotal' => $subtotal,
            'shipping_fee' => $fee,
            'total' => $subtotal + $fee,
            'free_shipping_threshold' => Env::int('FREE_SHIPPING_THRESHOLD', 500000),
            'has_problem' => (bool) array_filter(array_column($items, 'problem')),
        ];
    }
}
