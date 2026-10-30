<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Database;
use App\Core\Request;
use App\Core\Response;

final class HealthController
{
    /** GET /api/health – kiểm tra API và kết nối CSDL. */
    public function index(Request $req): void
    {
        $db = Database::pdo()->query('SELECT COUNT(*) AS products FROM products')->fetch();
        Response::ok([
            'status' => 'ok',
            'php' => PHP_VERSION,
            'time' => date('c'),
            'products' => (int) $db['products'],
        ]);
    }

    /** GET /api/health/me – thử middleware auth (cần token). */
    public function me(Request $req): void
    {
        Response::ok(['id' => $req->user['id'], 'role' => $req->user['role']]);
    }
}
