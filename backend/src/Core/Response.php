<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Chuẩn response JSON:
 *   thành công: { success: true, data, meta? , message? }
 *   lỗi:        { success: false, message, errors? }
 */
final class Response
{
    public static function json(array $body, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
        exit;
    }

    public static function ok(mixed $data = null, ?string $message = null, array $meta = [], int $status = 200): never
    {
        $body = ['success' => true, 'data' => $data];
        if ($message !== null) {
            $body['message'] = $message;
        }
        if ($meta) {
            $body['meta'] = $meta;
        }
        self::json($body, $status);
    }

    public static function created(mixed $data = null, string $message = 'Tạo thành công'): never
    {
        self::ok($data, $message, [], 201);
    }

    /** Trả danh sách có phân trang. */
    public static function paginated(array $items, int $total, int $page, int $perPage): never
    {
        self::ok($items, null, [
            'page' => $page,
            'per_page' => $perPage,
            'total' => $total,
            'last_page' => max(1, (int) ceil($total / max(1, $perPage))),
        ]);
    }

    public static function error(string $message, int $status = 400, array $errors = []): never
    {
        $body = ['success' => false, 'message' => $message];
        if ($errors) {
            $body['errors'] = $errors;
        }
        self::json($body, $status);
    }
}
