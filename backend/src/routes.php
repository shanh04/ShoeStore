<?php
declare(strict_types=1);

use App\Controllers\AccountController;
use App\Controllers\Admin\CatalogController as AdminCatalogController;
use App\Controllers\Admin\CustomerController as AdminCustomerController;
use App\Controllers\Admin\OrderController as AdminOrderController;
use App\Controllers\Admin\ReportController;
use App\Controllers\Admin\StaffController;
use App\Controllers\Admin\ProductController as AdminProductController;
use App\Controllers\AuthController;
use App\Controllers\CartController;
use App\Controllers\CatalogController;
use App\Controllers\ChatController;
use App\Controllers\HealthController;
use App\Controllers\OrderController;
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

        // ---------- Sản phẩm (công khai) ----------
        $r->get('/home', [CatalogController::class, 'home']);
        $r->get('/filters', [CatalogController::class, 'filters']);
        $r->get('/products', [CatalogController::class, 'index']);
        $r->get('/products/suggest', [CatalogController::class, 'suggest']);   // phải đứng trước {slug}
        $r->get('/products/{slug}', [CatalogController::class, 'show']);

        // ---------- Trợ lý ảo AI ----------
        $r->post('/chat', [ChatController::class, 'send']);

        // ---------- Giỏ hàng & đơn hàng (khách hàng) ----------
        $r->post('/cart/preview', [CartController::class, 'preview']);
        $r->group('', ['auth', 'role:customer'], function (Router $r) {
            $r->get('/cart', [CartController::class, 'show']);
            $r->post('/cart/items', [CartController::class, 'add']);
            $r->put('/cart/items/{id}', [CartController::class, 'update']);
            $r->delete('/cart/items/{id}', [CartController::class, 'remove']);
            $r->post('/cart/merge', [CartController::class, 'merge']);

            $r->post('/orders', [OrderController::class, 'store']);
            $r->get('/orders', [OrderController::class, 'index']);
            $r->get('/orders/{code}', [OrderController::class, 'show']);
            $r->post('/orders/{code}/cancel', [OrderController::class, 'cancel']);
        });

        // ---------- Quản trị ----------
        $r->post('/admin/auth/login', [AuthController::class, 'adminLogin']);

        $r->group('/admin', ['auth', 'role:admin,staff'], function (Router $r) {
            // Sản phẩm, ảnh, biến thể, tồn kho
            $r->get('/products', [AdminProductController::class, 'index']);
            $r->post('/products', [AdminProductController::class, 'store']);
            $r->get('/products/{id}', [AdminProductController::class, 'show']);
            $r->put('/products/{id}', [AdminProductController::class, 'update']);
            $r->delete('/products/{id}', [AdminProductController::class, 'destroy']);
            $r->patch('/products/{id}/status', [AdminProductController::class, 'setStatus']);
            $r->post('/products/{id}/images', [AdminProductController::class, 'uploadImages']);
            $r->patch('/products/{id}/images/{imageId}/primary', [AdminProductController::class, 'setPrimaryImage']);
            $r->delete('/products/{id}/images/{imageId}', [AdminProductController::class, 'deleteImage']);
            $r->post('/products/{id}/variants', [AdminProductController::class, 'createVariants']);
            $r->patch('/products/{id}/stock', [AdminProductController::class, 'updateStock']);
            $r->delete('/variants/{id}', [AdminProductController::class, 'deleteVariant']);
            $r->get('/stock-movements', [AdminProductController::class, 'stockMovements']);

            // Đơn hàng
            $r->get('/orders', [AdminOrderController::class, 'index']);
            $r->get('/orders/{id}', [AdminOrderController::class, 'show']);
            $r->patch('/orders/{id}/status', [AdminOrderController::class, 'updateStatus']);
            $r->patch('/orders/{id}/payment', [AdminOrderController::class, 'updatePayment']);

            // Khách hàng & lịch sử mua
            $r->get('/customers', [AdminCustomerController::class, 'index']);
            $r->get('/customers/{id}', [AdminCustomerController::class, 'show']);
            $r->get('/customers/{id}/orders', [AdminCustomerController::class, 'orders']);

            // Danh mục, thương hiệu, size, màu, banner
            $r->post('/uploads', [AdminCatalogController::class, 'upload']);
            $r->get('/catalog/{type}', [AdminCatalogController::class, 'index']);
            $r->post('/catalog/{type}', [AdminCatalogController::class, 'store']);
            $r->put('/catalog/{type}/{id}', [AdminCatalogController::class, 'update']);
            $r->delete('/catalog/{type}/{id}', [AdminCatalogController::class, 'destroy']);
        });

        // Chỉ quản trị viên: nhân viên, phân quyền, khóa tài khoản, báo cáo
        $r->group('/admin', ['auth', 'role:admin'], function (Router $r) {
            $r->get('/staff', [StaffController::class, 'index']);
            $r->post('/staff', [StaffController::class, 'store']);
            $r->put('/staff/{id}', [StaffController::class, 'update']);
            $r->post('/staff/{id}/reset-password', [StaffController::class, 'resetPassword']);
            $r->patch('/users/{id}/status', [StaffController::class, 'setStatus']);

            $r->get('/reports/summary', [ReportController::class, 'summary']);
            $r->get('/reports/revenue', [ReportController::class, 'revenue']);
            $r->get('/reports/top-products', [ReportController::class, 'topProducts']);
            $r->get('/reports/low-stock', [ReportController::class, 'lowStock']);
        });
    });
};
