<?php
declare(strict_types=1);

namespace App\Helpers;

use App\Core\HttpException;

/**
 * Upload ảnh an toàn:
 *  - kiểm tra MIME thật bằng finfo (không tin phần mở rộng/Content-Type của client)
 *  - chỉ nhận jpg/png/webp/gif, giới hạn dung lượng UPLOAD_MAX_MB
 *  - đặt tên ngẫu nhiên, lưu vào public/uploads/<dir>/
 */
final class Upload
{
    private const MIME_EXT = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
    ];

    /** Chuẩn hóa $_FILES['x'] (1 file hoặc nhiều file) thành danh sách. */
    public static function normalize(array $f): array
    {
        if (!isset($f['name'])) {
            return [];
        }
        if (!is_array($f['name'])) {
            return [$f];
        }
        $out = [];
        foreach ($f['name'] as $i => $_) {
            $out[] = [
                'name' => $f['name'][$i], 'type' => $f['type'][$i], 'tmp_name' => $f['tmp_name'][$i],
                'error' => $f['error'][$i], 'size' => $f['size'][$i],
            ];
        }
        return $out;
    }

    /** Kiểm tra toàn bộ trước khi lưu file nào (tránh lưu dở dang). */
    public static function validateImages(array $files): void
    {
        $max = Env::int('UPLOAD_MAX_MB', 3) * 1024 * 1024;
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        foreach ($files as $f) {
            $name = $f['name'] ?? 'file';
            if (($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
                throw HttpException::badRequest("Tải lên thất bại: $name");
            }
            if ($f['size'] > $max) {
                throw HttpException::badRequest("Ảnh $name vượt quá " . Env::int('UPLOAD_MAX_MB', 3) . 'MB');
            }
            if (!isset(self::MIME_EXT[$finfo->file($f['tmp_name'])]) || @getimagesize($f['tmp_name']) === false) {
                throw HttpException::badRequest("File $name không phải ảnh hợp lệ (chỉ nhận JPG, PNG, WEBP, GIF)");
            }
        }
    }

    /** Lưu file đã validate, trả về đường dẫn tương đối tính từ public/. */
    public static function store(array $f, string $dir): string
    {
        $ext = self::MIME_EXT[(new \finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name'])];
        $rel = "uploads/$dir/" . date('Ym');
        $abs = BASE_PATH . "/public/$rel";
        if (!is_dir($abs) && !mkdir($abs, 0755, true) && !is_dir($abs)) {
            throw new \RuntimeException('Không tạo được thư mục upload');
        }
        $file = bin2hex(random_bytes(16)) . ".$ext";
        if (!move_uploaded_file($f['tmp_name'], "$abs/$file")) {
            throw new \RuntimeException('Không lưu được file upload');
        }
        return "$rel/$file";
    }

    /** Xóa file đã upload (bỏ qua URL ngoài như ảnh dữ liệu mẫu). */
    public static function delete(?string $relPath): void
    {
        if (!$relPath || !str_starts_with($relPath, 'uploads/') || str_contains($relPath, '..')) {
            return;
        }
        $abs = BASE_PATH . '/public/' . $relPath;
        if (is_file($abs)) {
            @unlink($abs);
        }
    }
}
