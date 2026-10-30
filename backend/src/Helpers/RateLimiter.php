<?php
declare(strict_types=1);

namespace App\Helpers;

use App\Core\Database;
use App\Core\HttpException;

/**
 * Giới hạn số lần thử (chống dò mật khẩu / spam email).
 * Lưu vào bảng rate_limits theo khóa băm (vd "login|email|ip").
 */
final class RateLimiter
{
    /** Ném 429 nếu đã vượt $max lần trong $minutes phút. */
    public static function check(string $key, int $max, int $minutes, string $message): void
    {
        $stmt = Database::pdo()->prepare('SELECT COUNT(*) FROM rate_limits WHERE key_hash = ? AND created_at > DATE_SUB(NOW(), INTERVAL ? MINUTE)');
        $stmt->execute([hash('sha256', $key), $minutes]);
        if ((int) $stmt->fetchColumn() >= $max) {
            throw new HttpException(429, $message);
        }
    }

    public static function hit(string $key): void
    {
        $pdo = Database::pdo();
        $pdo->prepare('INSERT INTO rate_limits (key_hash) VALUES (?)')->execute([hash('sha256', $key)]);
        // Dọn bản ghi cũ thỉnh thoảng (~1% request)
        if (random_int(1, 100) === 1) {
            $pdo->exec('DELETE FROM rate_limits WHERE created_at < DATE_SUB(NOW(), INTERVAL 1 DAY)');
        }
    }

    public static function clear(string $key): void
    {
        Database::pdo()->prepare('DELETE FROM rate_limits WHERE key_hash = ?')->execute([hash('sha256', $key)]);
    }

    public static function ip(): string
    {
        return $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    }
}
