<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Database;

/**
 * Token dùng một lần cho đặt lại mật khẩu / xác thực email.
 * Bảng: password_resets | email_verifications (cùng cấu trúc). Chỉ lưu SHA-256.
 */
final class OneTimeToken
{
    private const TABLES = ['password_resets', 'email_verifications'];

    public static function create(string $table, int $userId, int $ttlMinutes): string
    {
        self::guard($table);
        $pdo = Database::pdo();
        // Vô hiệu hóa token cũ chưa dùng của user này
        $pdo->prepare("UPDATE $table SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL")->execute([$userId]);

        $plain = bin2hex(random_bytes(32));
        $pdo->prepare("INSERT INTO $table (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))")
            ->execute([$userId, hash('sha256', $plain), $ttlMinutes]);
        return $plain;
    }

    /** Trả user_id nếu token hợp lệ và đánh dấu đã dùng; null nếu sai/hết hạn. */
    public static function consume(string $table, string $plain): ?int
    {
        self::guard($table);
        $pdo = Database::pdo();
        $stmt = $pdo->prepare("SELECT id, user_id FROM $table WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()");
        $stmt->execute([hash('sha256', $plain)]);
        $row = $stmt->fetch();
        if (!$row) {
            return null;
        }
        // Điều kiện used_at IS NULL chống dùng lại khi 2 request đến cùng lúc
        $upd = $pdo->prepare("UPDATE $table SET used_at = NOW() WHERE id = ? AND used_at IS NULL");
        $upd->execute([$row['id']]);
        return $upd->rowCount() === 1 ? (int) $row['user_id'] : null;
    }

    private static function guard(string $table): void
    {
        if (!in_array($table, self::TABLES, true)) {
            throw new \InvalidArgumentException('Bảng token không hợp lệ');
        }
    }
}
