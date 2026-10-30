<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Core\HttpException;
use App\Core\Request;
use App\Models\Token;

/** Bắt buộc đăng nhập: đọc Bearer token, gán $req->user. */
class AuthMiddleware
{
    public function handle(Request $req, array $args = []): void
    {
        $user = self::resolveUser($req);
        if ($user === null) {
            throw HttpException::unauthorized();
        }
        if ($user['status'] !== 'active') {
            throw HttpException::forbidden('Tài khoản đã bị khóa');
        }
        $req->user = $user;
    }

    public static function resolveUser(Request $req): ?array
    {
        $token = $req->bearerToken();
        return $token ? Token::findUserByToken($token) : null;
    }
}
