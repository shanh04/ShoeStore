<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Database;
use App\Helpers\Str;

/**
 * Truy vấn sản phẩm cho cả trang khách hàng và trang quản trị.
 * Giá hiệu lực = COALESCE(sale_price, base_price).
 */
final class Product
{
    private const PRICE = 'COALESCE(p.sale_price, p.base_price)';

    /** Cột dùng cho thẻ sản phẩm trong danh sách. */
    private const CARD_COLS = "p.id, p.name, p.slug, p.sku, p.base_price, p.sale_price, p.status, p.is_featured,
        p.sold_count, p.created_at, b.name AS brand_name, c.name AS category_name, c.id AS category_id,
        (SELECT path FROM product_images i WHERE i.product_id = p.id ORDER BY i.is_primary DESC, i.sort_order, i.id LIMIT 1) AS image,
        (SELECT COALESCE(SUM(v.stock), 0) FROM product_variants v WHERE v.product_id = p.id) AS total_stock,
        (SELECT GROUP_CONCAT(DISTINCT co.hex_code ORDER BY co.id) FROM product_variants v
            JOIN colors co ON co.id = v.color_id WHERE v.product_id = p.id) AS color_hexes";

    private const SORTS = [
        'newest' => 'p.created_at DESC, p.id DESC',
        'price_asc' => self::PRICE . ' ASC, p.id DESC',
        'price_desc' => self::PRICE . ' DESC, p.id DESC',
        'best_selling' => 'p.sold_count DESC, p.id DESC',
        'name' => 'p.name ASC',
    ];

    /**
     * Tìm kiếm + lọc kết hợp.
     * $f: q, categories[slug], brands[slug], sizes[value], colors[id], min_price, max_price, sort,
     *     admin (bool), category_id, stock_status (in_stock|low|out), status
     */
    public static function search(array $f, int $limit, int $offset): array
    {
        $where = ['p.deleted_at IS NULL'];
        $args = [];

        if (empty($f['admin'])) {
            $where[] = "p.status = 'active'";
        } elseif (!empty($f['status'])) {
            $where[] = 'p.status = ?';
            $args[] = $f['status'];
        }

        if (($q = is_string($f['q'] ?? null) ? trim($f['q']) : '') !== '') {
            $like = '%' . addcslashes($q, '%_\\') . '%';
            if (!empty($f['admin'])) {
                // Admin: tìm theo tên, SKU sản phẩm hoặc SKU biến thể
                $where[] = '(p.name LIKE ? OR p.sku LIKE ? OR EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.sku LIKE ?))';
                array_push($args, $like, $like, $like);
            } else {
                $where[] = '(p.name LIKE ? OR b.name LIKE ?)';
                array_push($args, $like, $like);
            }
        }
        if ($cats = Str::list($f['categories'] ?? null)) {
            $where[] = 'c.slug IN (' . Str::placeholders($cats) . ')';
            array_push($args, ...$cats);
        }
        if (!empty($f['category_id'])) {
            $where[] = 'p.category_id = ?';
            $args[] = (int) $f['category_id'];
        }
        if ($brands = Str::list($f['brands'] ?? null)) {
            $where[] = 'b.slug IN (' . Str::placeholders($brands) . ')';
            array_push($args, ...$brands);
        }

        // Size + màu phải cùng nằm trên MỘT biến thể còn hàng
        $sizes = Str::list($f['sizes'] ?? null);
        $colors = array_map('intval', Str::list($f['colors'] ?? null));
        if ($sizes || $colors) {
            $sub = 'SELECT 1 FROM product_variants v JOIN sizes s ON s.id = v.size_id WHERE v.product_id = p.id AND v.stock > 0';
            if ($sizes) {
                $sub .= ' AND s.value IN (' . Str::placeholders($sizes) . ')';
                array_push($args, ...$sizes);
            }
            if ($colors) {
                $sub .= ' AND v.color_id IN (' . Str::placeholders($colors) . ')';
                array_push($args, ...$colors);
            }
            $where[] = "EXISTS ($sub)";
        }

        if (is_numeric($f['min_price'] ?? null)) {
            $where[] = self::PRICE . ' >= ?';
            $args[] = (float) $f['min_price'];
        }
        if (is_numeric($f['max_price'] ?? null)) {
            $where[] = self::PRICE . ' <= ?';
            $args[] = (float) $f['max_price'];
        }

        $stockSum = '(SELECT COALESCE(SUM(v.stock), 0) FROM product_variants v WHERE v.product_id = p.id)';
        match ($f['stock_status'] ?? null) {
            'in_stock' => $where[] = "$stockSum > 5",
            'low' => $where[] = "$stockSum BETWEEN 1 AND 5",
            'out' => $where[] = "$stockSum = 0",
            default => null,
        };
        if (!empty($f['in_stock_only'])) {
            $where[] = "$stockSum > 0";
        }

        $from = 'FROM products p JOIN brands b ON b.id = p.brand_id JOIN categories c ON c.id = p.category_id WHERE ' . implode(' AND ', $where);
        $order = self::SORTS[$f['sort'] ?? 'newest'] ?? self::SORTS['newest'];

        $pdo = Database::pdo();
        $count = $pdo->prepare("SELECT COUNT(*) $from");
        $count->execute($args);

        $stmt = $pdo->prepare('SELECT ' . self::CARD_COLS . " $from ORDER BY $order LIMIT $limit OFFSET $offset");
        $stmt->execute($args);
        return [array_map([self::class, 'castCard'], $stmt->fetchAll()), (int) $count->fetchColumn()];
    }

    public static function cards(string $orderBy, int $limit, string $extraWhere = '1=1', array $args = []): array
    {
        $stmt = Database::pdo()->prepare(
            'SELECT ' . self::CARD_COLS . ' FROM products p JOIN brands b ON b.id = p.brand_id JOIN categories c ON c.id = p.category_id
             WHERE p.deleted_at IS NULL AND p.status = \'active\' AND ' . $extraWhere . " ORDER BY $orderBy LIMIT $limit"
        );
        $stmt->execute($args);
        return array_map([self::class, 'castCard'], $stmt->fetchAll());
    }

    /** Gợi ý tìm kiếm nhanh theo tên. */
    public static function suggest(string $q, int $limit = 6): array
    {
        $like = '%' . addcslashes($q, '%_\\') . '%';
        return self::cards("(p.name LIKE ?) DESC, p.sold_count DESC", $limit, '(p.name LIKE ? OR b.name LIKE ?)', [$like, $like, $q . '%']);
        // thứ tự tham số: 2 dấu ? của WHERE trước, rồi dấu ? của ORDER BY
    }

    /** Chi tiết đầy đủ: thông tin + ảnh + biến thể. $admin=true thì lấy cả sản phẩm ẩn. */
    public static function detail(string $by, string|int $value, bool $admin = false): ?array
    {
        $col = $by === 'id' ? 'p.id' : 'p.slug';
        $cond = $admin ? '' : "AND p.status = 'active'";
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            "SELECT p.*, b.name AS brand_name, b.slug AS brand_slug, c.name AS category_name, c.slug AS category_slug
             FROM products p JOIN brands b ON b.id = p.brand_id JOIN categories c ON c.id = p.category_id
             WHERE $col = ? AND p.deleted_at IS NULL $cond"
        );
        $stmt->execute([$value]);
        $p = $stmt->fetch();
        if (!$p) {
            return null;
        }
        $id = (int) $p['id'];

        $img = $pdo->prepare('SELECT id, color_id, path, is_primary, sort_order FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order, id');
        $img->execute([$id]);
        $p['images'] = array_map(fn ($r) => ['id' => (int) $r['id'], 'color_id' => $r['color_id'] === null ? null : (int) $r['color_id'],
            'path' => $r['path'], 'is_primary' => (bool) $r['is_primary'], 'sort_order' => (int) $r['sort_order']], $img->fetchAll());

        $var = $pdo->prepare(
            'SELECT v.id, v.sku, v.stock, v.price_override, v.size_id, s.value AS size, v.color_id, co.name AS color_name, co.hex_code
             FROM product_variants v JOIN sizes s ON s.id = v.size_id JOIN colors co ON co.id = v.color_id
             WHERE v.product_id = ? ORDER BY co.id, s.sort_order'
        );
        $var->execute([$id]);
        $basePrice = (float) ($p['sale_price'] ?? $p['base_price']);
        $p['variants'] = array_map(fn ($v) => [
            'id' => (int) $v['id'], 'sku' => $v['sku'], 'stock' => (int) $v['stock'],
            'price_override' => $v['price_override'] === null ? null : (float) $v['price_override'],
            'price' => $v['price_override'] === null ? $basePrice : (float) $v['price_override'],
            'size_id' => (int) $v['size_id'], 'size' => $v['size'],
            'color_id' => (int) $v['color_id'], 'color_name' => $v['color_name'], 'hex_code' => $v['hex_code'],
        ], $var->fetchAll());

        foreach (['id', 'category_id', 'brand_id', 'sold_count'] as $k) {
            $p[$k] = (int) $p[$k];
        }
        $p['base_price'] = (float) $p['base_price'];
        $p['sale_price'] = $p['sale_price'] === null ? null : (float) $p['sale_price'];
        $p['is_featured'] = (bool) $p['is_featured'];
        $p['total_stock'] = array_sum(array_column($p['variants'], 'stock'));
        return $p;
    }

    public static function hasOrders(int $id): bool
    {
        $stmt = Database::pdo()->prepare('SELECT 1 FROM order_items WHERE product_id = ? LIMIT 1');
        $stmt->execute([$id]);
        return (bool) $stmt->fetchColumn();
    }

    private static function castCard(array $r): array
    {
        return [
            'id' => (int) $r['id'], 'name' => $r['name'], 'slug' => $r['slug'], 'sku' => $r['sku'],
            'base_price' => (float) $r['base_price'],
            'sale_price' => $r['sale_price'] === null ? null : (float) $r['sale_price'],
            'status' => $r['status'], 'is_featured' => (bool) $r['is_featured'], 'sold_count' => (int) $r['sold_count'],
            'created_at' => $r['created_at'], 'brand_name' => $r['brand_name'],
            'category_id' => (int) $r['category_id'], 'category_name' => $r['category_name'],
            'image' => $r['image'], 'total_stock' => (int) $r['total_stock'],
            'colors' => $r['color_hexes'] ? explode(',', $r['color_hexes']) : [],
        ];
    }
}
