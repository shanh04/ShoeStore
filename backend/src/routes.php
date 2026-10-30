<?php
declare(strict_types=1);

use App\Controllers\HealthController;
use App\Core\Router;

/** Khai báo toàn bộ endpoint. Tất cả có tiền tố /api. */
return function (Router $r): void {
    $r->group('/api', [], function (Router $r) {
        $r->get('/health', [HealthController::class, 'index']);
        $r->get('/health/me', [HealthController::class, 'me'], ['auth']);
        $r->get('/health/admin', [HealthController::class, 'me'], ['auth', 'role:admin,staff']);
    });
};
