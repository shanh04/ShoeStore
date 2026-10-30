<?php
declare(strict_types=1);

namespace App\Helpers;

final class Str
{
    private const VN = [
        'à|á|ạ|ả|ã|â|ầ|ấ|ậ|ẩ|ẫ|ă|ằ|ắ|ặ|ẳ|ẵ' => 'a',
        'è|é|ẹ|ẻ|ẽ|ê|ề|ế|ệ|ể|ễ' => 'e',
        'ì|í|ị|ỉ|ĩ' => 'i',
        'ò|ó|ọ|ỏ|õ|ô|ồ|ố|ộ|ổ|ỗ|ơ|ờ|ớ|ợ|ở|ỡ' => 'o',
        'ù|ú|ụ|ủ|ũ|ư|ừ|ứ|ự|ử|ữ' => 'u',
        'ỳ|ý|ỵ|ỷ|ỹ' => 'y',
        'đ' => 'd',
    ];

    /** "Giày Công Sở Nam" -> "giay-cong-so-nam" */
    public static function slug(string $s): string
    {
        $s = mb_strtolower(trim($s), 'UTF-8');
        foreach (self::VN as $from => $to) {
            $s = preg_replace("/($from)/u", $to, $s);
        }
        $s = preg_replace('/[^a-z0-9]+/', '-', $s);
        return trim($s, '-') ?: 'item';
    }

    /** Tạo slug không trùng trong bảng (thêm -2, -3…). */
    public static function uniqueSlug(\PDO $pdo, string $table, string $name, ?int $exceptId = null): string
    {
        $base = self::slug($name);
        $slug = $base;
        $stmt = $pdo->prepare("SELECT 1 FROM $table WHERE slug = ? AND id <> ?");
        for ($i = 2; ; $i++) {
            $stmt->execute([$slug, $exceptId ?? 0]);
            if (!$stmt->fetchColumn()) {
                return $slug;
            }
            $slug = "$base-$i";
        }
    }

    /** Tạo chuỗi placeholder "?,?,?" cho mệnh đề IN. */
    public static function placeholders(array $items): string
    {
        return implode(',', array_fill(0, count($items), '?'));
    }

    /** Đọc danh sách từ query: "a,b" hoặc mảng a[]=..; lọc phần tử rỗng. */
    public static function list(mixed $v): array
    {
        if ($v === null || $v === '') {
            return [];
        }
        $arr = is_array($v) ? $v : explode(',', (string) $v);
        return array_values(array_filter(array_map(fn ($x) => trim((string) $x), $arr), fn ($x) => $x !== ''));
    }
}
