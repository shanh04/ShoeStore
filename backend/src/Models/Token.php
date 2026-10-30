<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Database;
use App\Helpers\Env;

/**
 * Token đăng nhập dạng opaque: client giữ chuỗi ngẫu nhiên 64 hex,
 * DB chỉ lưu SHA-256 nên lộ DB cũng không dùng lại được token.
 */
final class Token
{
    public static function issue(int $userId): array
    {
        $plain = bin2hex(random_bytes(32));
        $expires = date('Y-m-d H:i:s', time() + Env::int('TOKEN_TTL_HOURS', 72) * 3600);
        Database::pdo()
            ->prepare('INSERT INTO api_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)')
            ->execute([$userId, hash('sha256', $plain), $expires]);
        return ['token' => $plain, 'expires_at' => $expires];
    }

    public static function findUserByToken(string $plain): ?array
    {
        $stmt = Database::pdo()->prepare(
            'SELECT t.id AS token_id, u.id, u.full_name, u.email, u.phone, u.employee_code,
                    u.status, u.email_verified_at, u.created_at, r.code AS role, r.name AS role_name
             FROM api_tokens t
             JOIN users u ON u.id = t.user_id
             JOIN roles r ON r.id = u.role_id
             WHERE t.token_hash = ? AND t.expires_at > NOW()'
        );
        $stmt->execute([hash('sha256', $plain)]);
        $row = $stmt->fetch();
        if (!$row) {
            return null;
        }
        Database::pdo()->prepare('UPDATE api_tokens SET last_used_at = NOW() WHERE id = ?')->execute([$row['token_id']]);
        return $row;
    }

    public static function revoke(int $tokenId): void
    {
        Database::pdo()->prepare('DELETE FROM api_tokens WHERE id = ?')->execute([$tokenId]);
    }

    public static function revokeAllForUser(int $userId, ?int $exceptTokenId = null): void
    {
        Database::pdo()
            ->prepare('DELETE FROM api_tokens WHERE user_id = ? AND id <> ?')
            ->execute([$userId, $exceptTokenId ?? 0]);
    }
}
