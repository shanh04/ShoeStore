<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Database;

final class Address
{
    public const FIELDS = ['recipient_name', 'phone', 'province', 'district', 'ward', 'street'];

    public static function listByUser(int $userId): array
    {
        $stmt = Database::pdo()->prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC');
        $stmt->execute([$userId]);
        return array_map([self::class, 'cast'], $stmt->fetchAll());
    }

    /** Luôn lọc theo user_id để khách không đọc/sửa được địa chỉ người khác. */
    public static function findForUser(int $id, int $userId): ?array
    {
        $stmt = Database::pdo()->prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?');
        $stmt->execute([$id, $userId]);
        $row = $stmt->fetch();
        return $row ? self::cast($row) : null;
    }

    public static function countByUser(int $userId): int
    {
        $stmt = Database::pdo()->prepare('SELECT COUNT(*) FROM addresses WHERE user_id = ?');
        $stmt->execute([$userId]);
        return (int) $stmt->fetchColumn();
    }

    public static function create(int $userId, array $d, bool $isDefault): int
    {
        $pdo = Database::pdo();
        $pdo->prepare(
            'INSERT INTO addresses (user_id, recipient_name, phone, province, district, ward, street, is_default)
             VALUES (?, ?, ?, ?, ?, ?, ?, 0)'
        )->execute([$userId, $d['recipient_name'], $d['phone'], $d['province'], $d['district'], $d['ward'], $d['street']]);
        $id = (int) $pdo->lastInsertId();
        if ($isDefault) {
            self::setDefault($id, $userId);
        }
        return $id;
    }

    public static function update(int $id, int $userId, array $d): void
    {
        Database::pdo()->prepare(
            'UPDATE addresses SET recipient_name = ?, phone = ?, province = ?, district = ?, ward = ?, street = ?
             WHERE id = ? AND user_id = ?'
        )->execute([$d['recipient_name'], $d['phone'], $d['province'], $d['district'], $d['ward'], $d['street'], $id, $userId]);
    }

    public static function setDefault(int $id, int $userId): void
    {
        Database::pdo()->prepare('UPDATE addresses SET is_default = (id = ?) WHERE user_id = ?')->execute([$id, $userId]);
    }

    public static function delete(int $id, int $userId): void
    {
        $pdo = Database::pdo();
        $pdo->prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?')->execute([$id, $userId]);
        // Nếu xóa địa chỉ mặc định thì chọn địa chỉ mới nhất làm mặc định
        $stmt = $pdo->prepare('SELECT MAX(is_default) AS has_default, MAX(id) AS newest FROM addresses WHERE user_id = ?');
        $stmt->execute([$userId]);
        $row = $stmt->fetch();
        if ($row['newest'] !== null && !(int) $row['has_default']) {
            self::setDefault((int) $row['newest'], $userId);
        }
    }

    private static function cast(array $r): array
    {
        $r['is_default'] = (bool) $r['is_default'];
        return $r;
    }
}
