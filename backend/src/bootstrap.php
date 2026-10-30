<?php
declare(strict_types=1);

// Autoload đơn giản: App\Core\Router -> src/Core/Router.php
spl_autoload_register(function (string $class): void {
    if (!str_starts_with($class, 'App\\')) {
        return;
    }
    $file = __DIR__ . '/' . str_replace('\\', '/', substr($class, 4)) . '.php';
    if (is_file($file)) {
        require $file;
    }
});

use App\Helpers\Env;

define('BASE_PATH', dirname(__DIR__));

Env::load(BASE_PATH . '/.env');
date_default_timezone_set('Asia/Ho_Chi_Minh');

$debug = Env::bool('APP_DEBUG', false);
ini_set('display_errors', '0');          // lỗi luôn trả về dạng JSON, không in HTML
error_reporting(E_ALL);

// Chuyển warning/notice thành exception để xử lý tập trung
set_error_handler(function (int $no, string $msg, string $file, int $line): bool {
    if (!(error_reporting() & $no)) {
        return false;   // lỗi đã bị chặn bằng toán tử @
    }
    throw new ErrorException($msg, 0, $no, $file, $line);
});
