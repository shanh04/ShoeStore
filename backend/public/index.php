<?php
declare(strict_types=1);

/** Entry point duy nhất của API. */

require dirname(__DIR__) . '/src/bootstrap.php';

use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Core\Router;
use App\Helpers\Env;
use App\Helpers\Logger;
use App\Middleware\AuthMiddleware;
use App\Middleware\Cors;
use App\Middleware\OptionalAuthMiddleware;
use App\Middleware\RoleMiddleware;

header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: same-origin');
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");

Cors::apply();

$router = new Router([
    'auth' => AuthMiddleware::class,
    'auth.optional' => OptionalAuthMiddleware::class,
    'role' => RoleMiddleware::class,
]);
(require BASE_PATH . '/src/routes.php')($router);

try {
    $router->dispatch(Request::capture());
} catch (HttpException $e) {
    Response::error($e->getMessage(), $e->status(), $e->errors());
} catch (PDOException $e) {
    Logger::error($e);
    // Vi phạm ràng buộc UNIQUE/khóa ngoại -> 409, còn lại -> 500
    if ($e->getCode() === '23000') {
        Response::error('Dữ liệu bị trùng hoặc đang được sử dụng', 409);
    }
    Response::error(Env::bool('APP_DEBUG') ? $e->getMessage() : 'Lỗi cơ sở dữ liệu', 500);
} catch (Throwable $e) {
    Logger::error($e);
    Response::error(Env::bool('APP_DEBUG') ? $e->getMessage() : 'Lỗi máy chủ', 500);
}
