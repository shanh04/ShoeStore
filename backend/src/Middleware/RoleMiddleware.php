<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Core\HttpException;
use App\Core\Request;

/**
 * Kiểm tra vai trò ở phía server. Dùng sau 'auth':
 *   'role:admin'        – chỉ quản trị viên
 *   'role:admin,staff'  – quản trị viên hoặc nhân viên
 */
final class RoleMiddleware
{
    public function handle(Request $req, array $roles = []): void
    {
        if ($req->user === null) {
            throw HttpException::unauthorized();
        }
        if (!in_array($req->user['role'], $roles, true)) {
            throw HttpException::forbidden();
        }
    }
}
