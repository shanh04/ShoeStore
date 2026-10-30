<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Core\Request;

/** Đăng nhập không bắt buộc: có token hợp lệ thì gán user, không thì bỏ qua. */
final class OptionalAuthMiddleware
{
    public function handle(Request $req, array $args = []): void
    {
        $user = AuthMiddleware::resolveUser($req);
        if ($user !== null && $user['status'] === 'active') {
            $req->user = $user;
        }
    }
}
