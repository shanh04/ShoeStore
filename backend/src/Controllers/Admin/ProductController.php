<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Helpers\Str;
use App\Helpers\Upload;
use App\Helpers\Validator;
use App\Models\Product;
use PDO;

/** 1.3 Quản lý sản phẩm & tồn kho (admin + staff). */
final class ProductController
{
    private const MAX_IMAGES = 12;

    /** GET /api/admin/products?q=&category_id=&min_price=&max_price=&stock_status=&status=&sort=&page= */
    public function index(Request $req): void
    {
        [$page, $per, $offset] = $req->pagination(20, 100);
        $f = array_intersect_key($req->allQuery(), array_flip(
            ['q', 'category_id', 'min_price', 'max_price', 'stock_status', 'status', 'sort']
        ));
        $f['admin'] = true;
        [$items, $total] = Product::search($f, $per, $offset);
        Response::paginated($items, $total, $page, $per);
    }

    /** GET /api/admin/products/{id} */
    public function show(Request $req): void
    {
        Response::ok($this->findOrFail((int) $req->param('id')));
    }

    /** POST /api/admin/products */
    public function store(Request $req): void
    {
        $d = $this->validate($req);
        $pdo = Database::pdo();
        $d['slug'] = Str::uniqueSlug($pdo, 'products', $d['name']);
        $pdo->prepare(
            'INSERT INTO products (category_id, brand_id, name, slug, sku, description, material, size_guide,
                base_price, sale_price, status, is_featured)
             VALUES (:category_id, :brand_id, :name, :slug, :sku, :description, :material, :size_guide,
                :base_price, :sale_price, :status, :is_featured)'
        )->execute($d);
        Response::created($this->findOrFail((int) $pdo->lastInsertId()), 'Đã thêm sản phẩm');
    }

    /** PUT /api/admin/products/{id} */
    public function update(Request $req): void
    {
        $id = (int) $req->param('id');
        $old = $this->findOrFail($id);
        $d = $this->validate($req, $id);
        $pdo = Database::pdo();
        $d['slug'] = $old['name'] === $d['name'] ? $old['slug'] : Str::uniqueSlug($pdo, 'products', $d['name'], $id);
        $d['id'] = $id;
        $pdo->prepare(
            'UPDATE products SET category_id = :category_id, brand_id = :brand_id, name = :name, slug = :slug, sku = :sku,
                description = :description, material = :material, size_guide = :size_guide, base_price = :base_price,
                sale_price = :sale_price, status = :status, is_featured = :is_featured
             WHERE id = :id'
        )->execute($d);
        Response::ok($this->findOrFail($id), 'Đã cập nhật sản phẩm');
    }

    /** PATCH /api/admin/products/{id}/status  {status: active|hidden} */
    public function setStatus(Request $req): void
    {
        $id = (int) $req->param('id');
        $this->findOrFail($id);
        $d = Validator::make($req->body(), ['status' => 'required|in:active,hidden']);
        Database::pdo()->prepare('UPDATE products SET status = ? WHERE id = ?')->execute([$d['status'], $id]);
        Response::ok(['id' => $id, 'status' => $d['status']], $d['status'] === 'active' ? 'Đã hiển thị sản phẩm' : 'Đã ẩn sản phẩm');
    }

    /**
     * DELETE /api/admin/products/{id}
     * Đã có trong đơn hàng -> xóa mềm (giữ lịch sử đơn); chưa có -> xóa hẳn kèm ảnh.
     */
    public function destroy(Request $req): void
    {
        $id = (int) $req->param('id');
        $p = $this->findOrFail($id);
        $pdo = Database::pdo();
        if (Product::hasOrders($id)) {
            $pdo->prepare("UPDATE products SET deleted_at = NOW(), status = 'hidden' WHERE id = ?")->execute([$id]);
            Response::ok(null, 'Sản phẩm đã có trong đơn hàng nên được chuyển vào lưu trữ (xóa mềm)');
        }
        $pdo->prepare('DELETE FROM products WHERE id = ?')->execute([$id]);
        foreach ($p['images'] as $img) {
            Upload::delete($img['path']);
        }
        Response::ok(null, 'Đã xóa sản phẩm');
    }

    // ---------------- Ảnh ----------------

    /** POST /api/admin/products/{id}/images  (multipart: images[], color_id?) */
    public function uploadImages(Request $req): void
    {
        $id = (int) $req->param('id');
        $p = $this->findOrFail($id);
        $files = Upload::normalize($req->files('images'));
        if (!$files) {
            throw HttpException::badRequest('Vui lòng chọn ít nhất một ảnh');
        }
        if (count($p['images']) + count($files) > self::MAX_IMAGES) {
            throw HttpException::badRequest('Mỗi sản phẩm tối đa ' . self::MAX_IMAGES . ' ảnh');
        }
        Upload::validateImages($files);
        $colorId = (int) $req->input('color_id', 0) ?: null;

        $pdo = Database::pdo();
        $hasPrimary = (bool) array_filter($p['images'], fn ($i) => $i['is_primary']);
        $order = count($p['images']);
        $stmt = $pdo->prepare('INSERT INTO product_images (product_id, color_id, path, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)');
        foreach ($files as $f) {
            $path = Upload::store($f, 'products');
            $stmt->execute([$id, $colorId, $path, $hasPrimary ? 0 : 1, $order++]);
            $hasPrimary = true;
        }
        Response::ok($this->findOrFail($id)['images'], 'Đã tải ảnh lên');
    }

    /** PATCH /api/admin/products/{id}/images/{imageId}/primary */
    public function setPrimaryImage(Request $req): void
    {
        $id = (int) $req->param('id');
        $this->imageOrFail($id, (int) $req->param('imageId'));
        Database::pdo()->prepare('UPDATE product_images SET is_primary = (id = ?) WHERE product_id = ?')
            ->execute([(int) $req->param('imageId'), $id]);
        Response::ok($this->findOrFail($id)['images'], 'Đã đặt ảnh đại diện');
    }

    /** DELETE /api/admin/products/{id}/images/{imageId} */
    public function deleteImage(Request $req): void
    {
        $id = (int) $req->param('id');
        $img = $this->imageOrFail($id, (int) $req->param('imageId'));
        $pdo = Database::pdo();
        $pdo->prepare('DELETE FROM product_images WHERE id = ?')->execute([$img['id']]);
        Upload::delete($img['path']);
        if ($img['is_primary']) {
            $pdo->prepare('UPDATE product_images SET is_primary = 1 WHERE product_id = ? ORDER BY sort_order, id LIMIT 1')->execute([$id]);
        }
        Response::ok($this->findOrFail($id)['images'], 'Đã xóa ảnh');
    }

    // ---------------- Biến thể & tồn kho ----------------

    /** POST /api/admin/products/{id}/variants  {size_ids:[], color_ids:[], stock} – tạo hàng loạt, bỏ qua tổ hợp đã có. */
    public function createVariants(Request $req): void
    {
        $id = (int) $req->param('id');
        $p = $this->findOrFail($id);
        $d = Validator::make($req->body(), [
            'size_ids' => 'required|array',
            'color_ids' => 'required|array',
            'stock' => 'nullable|int|min:0|max:100000',
        ]);
        $sizeIds = array_values(array_unique(array_map('intval', $d['size_ids'])));
        $colorIds = array_values(array_unique(array_map('intval', $d['color_ids'])));
        $stock = (int) ($d['stock'] ?? 0);
        $uid = (int) $req->user['id'];

        $created = Database::transaction(function (PDO $pdo) use ($p, $id, $sizeIds, $colorIds, $stock, $uid) {
            $sizes = $this->lookup($pdo, 'sizes', 'value', $sizeIds);
            $colors = $this->lookup($pdo, 'colors', 'id', $colorIds);
            $ins = $pdo->prepare('INSERT IGNORE INTO product_variants (product_id, size_id, color_id, sku, stock) VALUES (?, ?, ?, ?, ?)');
            $log = $pdo->prepare("INSERT INTO stock_movements (variant_id, change_qty, reason, user_id, note) VALUES (?, ?, 'import', ?, 'Tồn đầu kỳ')");
            $n = 0;
            foreach ($colorIds as $c) {
                foreach ($sizeIds as $s) {
                    if (!isset($sizes[$s], $colors[$c])) {
                        continue;
                    }
                    $ins->execute([$id, $s, $c, "{$p['sku']}-{$sizes[$s]}-$c", $stock]);
                    if ($ins->rowCount() === 1) {
                        $n++;
                        if ($stock > 0) {
                            $log->execute([(int) $pdo->lastInsertId(), $stock, $uid]);
                        }
                    }
                }
            }
            return $n;
        });
        Response::ok($this->findOrFail($id)['variants'], "Đã tạo $created biến thể mới");
    }

    /**
     * PATCH /api/admin/products/{id}/stock  {items: [{variant_id, stock, price_override?}], note?}
     * Đặt tồn kho tuyệt đối cho nhiều biến thể; khóa dòng để không đè lên đơn hàng đang trừ tồn.
     */
    public function updateStock(Request $req): void
    {
        $id = (int) $req->param('id');
        $this->findOrFail($id);
        $items = $req->input('items');
        if (!is_array($items) || !$items) {
            throw HttpException::validation(['items' => ['Danh sách biến thể trống']]);
        }
        $note = mb_substr(strip_tags((string) $req->input('note', '')), 0, 255) ?: null;
        $uid = (int) $req->user['id'];

        $clean = [];
        foreach ($items as $i => $it) {
            $v = Validator::make(is_array($it) ? $it : [], [
                'variant_id' => 'required|int|min:1',
                'stock' => 'required|int|min:0|max:100000',
                'price_override' => 'nullable|numeric|min:0',
            ]);
            $clean[] = $v + ['price_override' => null];
        }

        $changed = Database::transaction(function (PDO $pdo) use ($id, $clean, $uid, $note) {
            $sel = $pdo->prepare('SELECT stock FROM product_variants WHERE id = ? AND product_id = ? FOR UPDATE');
            $upd = $pdo->prepare('UPDATE product_variants SET stock = ?, price_override = ? WHERE id = ?');
            $log = $pdo->prepare("INSERT INTO stock_movements (variant_id, change_qty, reason, user_id, note) VALUES (?, ?, 'adjust', ?, ?)");
            $n = 0;
            foreach ($clean as $it) {
                $sel->execute([$it['variant_id'], $id]);
                $cur = $sel->fetchColumn();
                if ($cur === false) {
                    throw HttpException::badRequest('Biến thể #' . $it['variant_id'] . ' không thuộc sản phẩm này');
                }
                $upd->execute([$it['stock'], $it['price_override'], $it['variant_id']]);
                $diff = $it['stock'] - (int) $cur;
                if ($diff !== 0) {
                    $log->execute([$it['variant_id'], $diff, $uid, $note]);
                    $n++;
                }
            }
            return $n;
        });
        Response::ok($this->findOrFail($id)['variants'], "Đã cập nhật tồn kho ($changed biến thể thay đổi số lượng)");
    }

    /** DELETE /api/admin/variants/{id} – chỉ xóa được biến thể chưa từng bán. */
    public function deleteVariant(Request $req): void
    {
        $vid = (int) $req->param('id');
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT product_id FROM product_variants WHERE id = ?');
        $stmt->execute([$vid]);
        $pid = $stmt->fetchColumn();
        if ($pid === false) {
            throw HttpException::notFound('Không tìm thấy biến thể');
        }
        $used = $pdo->prepare('SELECT 1 FROM order_items WHERE variant_id = ? LIMIT 1');
        $used->execute([$vid]);
        if ($used->fetchColumn()) {
            throw HttpException::conflict('Biến thể đã có trong đơn hàng, không thể xóa. Hãy đặt tồn kho về 0.');
        }
        $pdo->prepare('DELETE FROM product_variants WHERE id = ?')->execute([$vid]);
        Response::ok($this->findOrFail((int) $pid)['variants'], 'Đã xóa biến thể');
    }

    /** GET /api/admin/stock-movements?product_id=&page= – nhật ký nhập/xuất kho. */
    public function stockMovements(Request $req): void
    {
        [$page, $per, $offset] = $req->pagination(30, 100);
        $where = '1=1';
        $args = [];
        if ($pid = (int) $req->query('product_id', 0)) {
            $where = 'v.product_id = ?';
            $args[] = $pid;
        }
        $pdo = Database::pdo();
        $count = $pdo->prepare("SELECT COUNT(*) FROM stock_movements m JOIN product_variants v ON v.id = m.variant_id WHERE $where");
        $count->execute($args);
        $stmt = $pdo->prepare(
            "SELECT m.id, m.change_qty, m.reason, m.order_id, m.note, m.created_at, v.sku, s.value AS size, c.name AS color_name,
                    p.name AS product_name, u.full_name AS user_name
             FROM stock_movements m
             JOIN product_variants v ON v.id = m.variant_id
             JOIN products p ON p.id = v.product_id
             JOIN sizes s ON s.id = v.size_id JOIN colors c ON c.id = v.color_id
             LEFT JOIN users u ON u.id = m.user_id
             WHERE $where ORDER BY m.id DESC LIMIT $per OFFSET $offset"
        );
        $stmt->execute($args);
        Response::paginated($stmt->fetchAll(), (int) $count->fetchColumn(), $page, $per);
    }

    // ------------------------------------------------------------------

    private function findOrFail(int $id): array
    {
        return Product::detail('id', $id, true) ?? throw HttpException::notFound('Không tìm thấy sản phẩm');
    }

    private function imageOrFail(int $productId, int $imageId): array
    {
        $stmt = Database::pdo()->prepare('SELECT * FROM product_images WHERE id = ? AND product_id = ?');
        $stmt->execute([$imageId, $productId]);
        return $stmt->fetch() ?: throw HttpException::notFound('Không tìm thấy ảnh');
    }

    /** id => giá trị cột, chỉ cho các id tồn tại. */
    private function lookup(PDO $pdo, string $table, string $col, array $ids): array
    {
        if (!$ids) {
            return [];
        }
        $stmt = $pdo->prepare("SELECT id, $col FROM $table WHERE id IN (" . Str::placeholders($ids) . ')');
        $stmt->execute($ids);
        return $stmt->fetchAll(PDO::FETCH_KEY_PAIR);
    }

    private function validate(Request $req, ?int $id = null): array
    {
        $d = Validator::make($req->body(), [
            'category_id' => 'required|int|min:1',
            'brand_id' => 'required|int|min:1',
            'name' => 'required|string|min:2|max:200',
            'sku' => 'required|string|min:2|max:50',
            'description' => 'nullable|string|max:10000',
            'material' => 'nullable|string|max:255',
            'size_guide' => 'nullable|string|max:5000',
            'base_price' => 'required|numeric|min:0|max:1000000000',
            'sale_price' => 'nullable|numeric|min:0|max:1000000000',
            'status' => 'nullable|in:active,hidden',
            'is_featured' => 'nullable|bool',
        ]);
        $errors = [];
        $pdo = Database::pdo();

        $d['sku'] = strtoupper(preg_replace('/[^A-Za-z0-9\-_]/', '', $d['sku']));
        $chk = $pdo->prepare('SELECT 1 FROM products WHERE sku = ? AND id <> ?');
        $chk->execute([$d['sku'], $id ?? 0]);
        if ($chk->fetchColumn()) {
            $errors['sku'][] = 'Mã SKU đã tồn tại';
        }
        foreach (['category_id' => 'categories', 'brand_id' => 'brands'] as $f => $table) {
            $s = $pdo->prepare("SELECT 1 FROM $table WHERE id = ?");
            $s->execute([$d[$f]]);
            if (!$s->fetchColumn()) {
                $errors[$f][] = 'Không tồn tại';
            }
        }
        if (isset($d['sale_price']) && $d['sale_price'] !== null && $d['sale_price'] >= $d['base_price']) {
            $errors['sale_price'][] = 'Giá khuyến mãi phải nhỏ hơn giá gốc';
        }
        if ($errors) {
            throw HttpException::validation($errors);
        }

        // Chỉ lưu văn bản thuần; React tự escape khi hiển thị
        return [
            'category_id' => $d['category_id'],
            'brand_id' => $d['brand_id'],
            'name' => strip_tags($d['name']),
            'sku' => $d['sku'],
            'description' => isset($d['description']) ? strip_tags($d['description']) : null,
            'material' => isset($d['material']) ? strip_tags($d['material']) : null,
            'size_guide' => isset($d['size_guide']) ? strip_tags($d['size_guide']) : null,
            'base_price' => $d['base_price'],
            'sale_price' => $d['sale_price'] ?? null,
            'status' => $d['status'] ?? 'active',
            'is_featured' => !empty($d['is_featured']) ? 1 : 0,
        ];
    }
}
