<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Helpers\Str;
use App\Helpers\Validator;

/**
 * CRUD dùng chung cho danh mục, thương hiệu, size, màu, banner.
 * URL: /api/admin/catalog/{type}[/{id}] – {type} chỉ nhận các khóa trong TYPES (chống SQL injection tên bảng).
 */
final class CatalogController
{
    private const TYPES = [
        'categories' => [
            'rules' => ['name' => 'required|string|min:2|max:100', 'parent_id' => 'nullable|int|min:1',
                'is_featured' => 'nullable|bool', 'sort_order' => 'nullable|int|min:0|max:10000'],
            'slug' => true,
            'order' => 'sort_order, name',
            'usage' => 'SELECT COUNT(*) FROM products WHERE category_id = c.id AND deleted_at IS NULL',
        ],
        'brands' => [
            'rules' => ['name' => 'required|string|min:1|max:100'],
            'slug' => true,
            'order' => 'name',
            'usage' => 'SELECT COUNT(*) FROM products WHERE brand_id = c.id AND deleted_at IS NULL',
        ],
        'sizes' => [
            'rules' => ['value' => 'required|string|min:1|max:10', 'sort_order' => 'nullable|int|min:0|max:10000'],
            'order' => 'sort_order, value',
            'usage' => 'SELECT COUNT(*) FROM product_variants WHERE size_id = c.id',
        ],
        'colors' => [
            'rules' => ['name' => 'required|string|min:1|max:50', 'hex_code' => 'required|string|min:7|max:7'],
            'order' => 'id',
            'usage' => 'SELECT COUNT(*) FROM product_variants WHERE color_id = c.id',
        ],
        'banners' => [
            'rules' => ['title' => 'required|string|min:2|max:150', 'subtitle' => 'nullable|string|max:255',
                'image' => 'required|string|max:255', 'link' => 'nullable|string|max:255',
                'sort_order' => 'nullable|int|min:0|max:10000', 'is_active' => 'nullable|bool'],
            'order' => 'sort_order, id',
            'usage' => 'SELECT 0',
        ],
    ];

    /** GET /api/admin/catalog/{type} */
    public function index(Request $req): void
    {
        [$table, $cfg] = $this->type($req);
        $rows = Database::pdo()->query("SELECT c.*, ({$cfg['usage']}) AS usage_count FROM $table c ORDER BY {$cfg['order']}")->fetchAll();
        Response::ok($rows);
    }

    /** POST /api/admin/catalog/{type} */
    public function store(Request $req): void
    {
        [$table, $cfg] = $this->type($req);
        $d = $this->validate($req, $table, $cfg);
        $pdo = Database::pdo();
        if (!empty($cfg['slug'])) {
            $d['slug'] = Str::uniqueSlug($pdo, $table, $d['name']);
        }
        $cols = array_keys($d);
        $pdo->prepare("INSERT INTO $table (" . implode(',', $cols) . ') VALUES (' . Str::placeholders($cols) . ')')
            ->execute(array_values($d));
        Response::created($this->find($table, (int) $pdo->lastInsertId()), 'Đã thêm mới');
    }

    /** PUT /api/admin/catalog/{type}/{id} */
    public function update(Request $req): void
    {
        [$table, $cfg] = $this->type($req);
        $id = (int) $req->param('id');
        $this->find($table, $id);
        $d = $this->validate($req, $table, $cfg, $id);
        $pdo = Database::pdo();
        if (!empty($cfg['slug'])) {
            $d['slug'] = Str::uniqueSlug($pdo, $table, $d['name'], $id);
        }
        $set = implode(', ', array_map(fn ($c) => "$c = ?", array_keys($d)));
        $pdo->prepare("UPDATE $table SET $set WHERE id = ?")->execute([...array_values($d), $id]);
        Response::ok($this->find($table, $id), 'Đã cập nhật');
    }

    /** DELETE /api/admin/catalog/{type}/{id} – đang được dùng thì từ chối. */
    public function destroy(Request $req): void
    {
        [$table, $cfg] = $this->type($req);
        $id = (int) $req->param('id');
        $this->find($table, $id);
        $pdo = Database::pdo();
        $usage = $pdo->prepare("SELECT ({$cfg['usage']}) FROM $table c WHERE c.id = ?");
        $usage->execute([$id]);
        if ((int) $usage->fetchColumn() > 0) {
            throw HttpException::conflict('Mục này đang được sản phẩm sử dụng, không thể xóa');
        }
        $pdo->prepare("DELETE FROM $table WHERE id = ?")->execute([$id]);
        Response::ok(null, 'Đã xóa');
    }

    /** POST /api/admin/uploads (multipart: image) – upload 1 ảnh cho banner/danh mục, trả về đường dẫn. */
    public function upload(Request $req): void
    {
        $files = \App\Helpers\Upload::normalize($req->files('image'));
        if (count($files) !== 1) {
            throw HttpException::badRequest('Vui lòng chọn một ảnh');
        }
        \App\Helpers\Upload::validateImages($files);
        Response::created(['path' => \App\Helpers\Upload::store($files[0], 'misc')], 'Đã tải ảnh lên');
    }

    // ------------------------------------------------------------------

    private function type(Request $req): array
    {
        $t = (string) $req->param('type');
        if (!isset(self::TYPES[$t])) {
            throw HttpException::notFound('Loại dữ liệu không hợp lệ');
        }
        return [$t, self::TYPES[$t]];
    }

    private function find(string $table, int $id): array
    {
        $stmt = Database::pdo()->prepare("SELECT * FROM $table WHERE id = ?");
        $stmt->execute([$id]);
        return $stmt->fetch() ?: throw HttpException::notFound();
    }

    private function validate(Request $req, string $table, array $cfg, ?int $id = null): array
    {
        $d = Validator::make($req->body(), $cfg['rules']);
        foreach ($cfg['rules'] as $field => $rule) {
            if (!array_key_exists($field, $d)) {
                $d[$field] = null;
            }
            if (is_string($d[$field])) {
                $d[$field] = strip_tags($d[$field]);
            }
            if (str_contains($rule, 'bool')) {
                $d[$field] = !empty($d[$field]) ? 1 : 0;
            }
            if ($field === 'sort_order') {
                $d[$field] = (int) ($d[$field] ?? 0);
            }
        }
        if ($table === 'colors' && !preg_match('/^#[0-9A-Fa-f]{6}$/', $d['hex_code'])) {
            throw HttpException::validation(['hex_code' => ['Mã màu dạng #RRGGBB']]);
        }
        // Chặn URL kiểu javascript:/data: trong banner
        if ($table === 'banners') {
            foreach (['link', 'image'] as $f) {
                if ($d[$f] !== null && $d[$f] !== '' && !preg_match('#^(/|https?://|uploads/)#i', $d[$f])) {
                    throw HttpException::validation([$f => ['Chỉ chấp nhận đường dẫn bắt đầu bằng /, http(s):// hoặc ảnh đã tải lên']]);
                }
            }
        }
        if ($table === 'categories' &&$d['parent_id'] !== null && $d['parent_id'] === $id) {
            throw HttpException::validation(['parent_id' => ['Danh mục cha không hợp lệ']]);
        }
        // Tên / giá trị không được trùng
        $uniqueCol = isset($cfg['rules']['value']) ? 'value' : (isset($cfg['rules']['name']) ? 'name' : null);
        if ($uniqueCol) {
            $s = Database::pdo()->prepare("SELECT 1 FROM $table WHERE $uniqueCol = ? AND id <> ?");
            $s->execute([$d[$uniqueCol], $id ?? 0]);
            if ($s->fetchColumn()) {
                throw HttpException::validation([$uniqueCol => ['Đã tồn tại']]);
            }
        }
        return $d;
    }
}
