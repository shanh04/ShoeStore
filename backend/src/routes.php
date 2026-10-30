<?php
declare(strict_types=1);

use App\Controllers\AccountController;
use App\Controllers\AuthController;
use App\Controllers\HealthController;
use App\Core\Router;

/** Khai báo toàn bộ endpoint. Tất cả có tiền tố /api. */
return function (Router $r): void {
    $r->group('/api', [], function (Router $r) {
        $r->get('/health', [HealthController::class, 'index']);

        // ---------- Xác thực ----------
        $r->post('/auth/register', [AuthController::class, 'register']);
        $r->post('/auth/login', [AuthController::class, 'login']);
        $r->post('/auth/forgot-password', [AuthController::class, 'forgotPassword']);
        $r->post('/auth/reset-password', [AuthController::class, 'resetPassword']);
        $r->post('/auth/verify-email', [AuthController::class, 'verifyEmail']);
        $r->post('/auth/logout', [AuthController::class, 'logout'], ['auth']);
        $r->get('/auth/me', [AuthController::class, 'me'], ['auth']);
        $r->post('/auth/resend-verification', [AuthController::class, 'resendVerification'], ['auth']);

        // ---------- Tài khoản (mọi vai trò) ----------
        $r->group('/account', ['auth'], function (Router $r) {
            $r->put('/profile', [AccountController::class, 'updateProfile']);
            $r->put('/password', [AccountController::class, 'changePassword']);
        });
        // Địa chỉ nhận hàng – chỉ khách hàng
        $r->group('/account/addresses', ['auth', 'role:customer'], function (Router $r) {
            $r->get('', [AccountController::class, 'addresses']);
            $r->post('', [AccountController::class, 'createAddress']);
            $r->put('/{id}', [AccountController::class, 'updateAddress']);
            $r->patch('/{id}/default', [AccountController::class, 'setDefaultAddress']);
            $r->delete('/{id}', [AccountController::class, 'deleteAddress']);
        });

        // ---------- Quản trị ----------
        $r->post('/admin/auth/login', [AuthController::class, 'adminLogin']);
    });
};
