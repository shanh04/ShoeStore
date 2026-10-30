<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Models\Product;

/** API công khai cho khách: trang chủ, bộ lọc, danh sách, gợi ý, chi tiết. */
final class CatalogController
{
    /** GET /api/home */
    public function home(Request $req): void
    {
        $pdo = Database::pdo();
        Response::ok([
            'banners' => $pdo->query('SELECT id, title, subtitle, image, link FROM banners WHERE is_active = 1 ORDER BY sort_order, id')->fetchAll(),
            'featured_categories' => $pdo->query(
                "SELECT c.id, c.name, c.slug, c.image,
                    (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.status = 'active' AND p.deleted_at IS NULL) AS product_count
                 FROM categories c WHERE c.is_featured = 1 ORDER BY c.sort_order, c.id"
            )->fetchAll(),
            'new_products' => Product::cards('p.created_at DESC, p.id DESC', 8),
            'best_sellers' => Product::cards('p.sold_count DESC, p.id DESC', 8),
            'featured_products' => Product::cards('p.sold_count DESC', 8, 'p.is_featured = 1'),
        ]);
    }

    /** GET /api/filters – dữ liệu cho bộ lọc. */
    public function filters(Request $req): void
    {
        $pdo = Database::pdo();
        $range = $pdo->query(
            "SELECT MIN(COALESCE(sale_price, base_price)) AS min, MAX(COALESCE(sale_price, base_price)) AS max
             FROM products WHERE status = 'active' AND deleted_at IS NULL"
        )->fetch();
        Response::ok([
            'categories' => $pdo->query('SELECT id, name, slug, parent_id FROM categories ORDER BY sort_order, name')->fetchAll(),
            'brands' => $pdo->query('SELECT id, name, slug FROM brands ORDER BY name')->fetchAll(),
            'sizes' => $pdo->query('SELECT id, value FROM sizes ORDER BY sort_order, value')->fetchAll(),
            'colors' => $pdo->query('SELECT id, name, hex_code FROM colors ORDER BY id')->fetchAll(),
            'price_range' => ['min' => (float) ($range['min'] ?? 0), 'max' => (float) ($range['max'] ?? 0)],
        ]);
    }

    /** GET /api/products?q=&categories=&brands=&sizes=&colors=&min_price=&max_price=&sort=&page=&per_page= */
    public function index(Request $req): void
    {
        [$page, $per, $offset] = $req->pagination(12, 48);
        $f = array_intersect_key($req->allQuery(), array_flip(
            ['q', 'categories', 'brands', 'sizes', 'colors', 'min_price', 'max_price', 'sort', 'in_stock_only']
        ));
        [$items, $total] = Product::search($f, $per, $offset);
        Response::paginated($items, $total, $page, $per);
    }

    /** GET /api/products/suggest?q= */
    public function suggest(Request $req): void
    {
        $q = trim((string) $req->query('q', ''));
        if (mb_strlen($q) < 2) {
            Response::ok([]);
        }
        Response::ok(array_map(
            fn ($p) => array_intersect_key($p, array_flip(['id', 'name', 'slug', 'image', 'base_price', 'sale_price', 'brand_name'])),
            Product::suggest(mb_substr($q, 0, 100))
        ));
    }

    /** GET /api/products/{slug} */
    public function show(Request $req): void
    {
        $p = Product::detail('slug', (string) $req->param('slug'));
        if (!$p) {
            throw HttpException::notFound('Sản phẩm không tồn tại hoặc đã ngừng kinh doanh');
        }
        $p['related'] = Product::cards('p.sold_count DESC', 4, 'p.category_id = ? AND p.id <> ?', [$p['category_id'], $p['id']]);
        unset($p['deleted_at']);
        Response::ok($p);
    }
}
