<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Database;

final class User
{
    /** Cột an toàn để trả về client (không bao giờ trả password_hash). */
    private const PUBLIC_COLS = 'u.id, u.full_name, u.email, u.phone, u.employee_code, u.status,
        u.email_verified_at, u.created_at, r.code AS role, r.name AS role_name';

    public static function findById(int $id): ?array
    {
        $stmt = Database::pdo()->prepare('SELECT ' . self::PUBLIC_COLS . ' FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?');
        $stmt->execute([$id]);
        return $stmt->fetch() ?: null;
    }

    /** Dùng cho đăng nhập: có kèm password_hash. */
    public static function findByEmailWithPassword(string $email): ?array
    {
        $stmt = Database::pdo()->prepare('SELECT ' . self::PUBLIC_COLS . ', u.password_hash FROM users u JOIN roles r ON r.id = u.role_id WHERE u.email = ?');
        $stmt->execute([$email]);
        return $stmt->fetch() ?: null;
    }

    public static function emailExists(string $email, ?int $exceptId = null): bool
    {
        $stmt = Database::pdo()->prepare('SELECT 1 FROM users WHERE email = ? AND id <> ?');
        $stmt->execute([$email, $exceptId ?? 0]);
        return (bool) $stmt->fetchColumn();
    }

    public static function createCustomer(string $name, string $email, ?string $phone, string $password): int
    {
        $pdo = Database::pdo();
        $pdo->prepare(
            "INSERT INTO users (role_id, full_name, email, phone, password_hash)
             VALUES ((SELECT id FROM roles WHERE code = 'customer'), ?, ?, ?, ?)"
        )->execute([$name, $email, $phone, password_hash($password, PASSWORD_DEFAULT)]);
        return (int) $pdo->lastInsertId();
    }

    /** Chỉ cập nhật thông tin cơ bản – không bao giờ cho sửa role/mã NV/email ở đây. */
    public static function updateProfile(int $id, string $name, ?string $phone): void
    {
        Database::pdo()->prepare('UPDATE users SET full_name = ?, phone = ? WHERE id = ?')->execute([$name, $phone, $id]);
    }

    public static function passwordHash(int $id): ?string
    {
        $stmt = Database::pdo()->prepare('SELECT password_hash FROM users WHERE id = ?');
        $stmt->execute([$id]);
        return $stmt->fetchColumn() ?: null;
    }

    public static function setPassword(int $id, string $password): void
    {
        Database::pdo()->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
            ->execute([password_hash($password, PASSWORD_DEFAULT), $id]);
    }

    public static function markVerified(int $id): void
    {
        Database::pdo()->prepare('UPDATE users SET email_verified_at = NOW() WHERE id = ? AND email_verified_at IS NULL')->execute([$id]);
    }
}
