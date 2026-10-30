<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Helpers\Env;
use App\Helpers\Mailer;
use App\Helpers\RateLimiter;
use App\Helpers\Validator;
use App\Models\OneTimeToken;
use App\Models\Token;
use App\Models\User;

final class AuthController
{
    private const VERIFY_TTL_MINUTES = 24 * 60;

    /** POST /api/auth/register – khách hàng tự đăng ký. */
    public function register(Request $req): void
    {
        $d = Validator::make($req->body(), [
            'full_name' => 'required|string|min:2|max:100',
            'email' => 'required|email|max:150',
            'phone' => 'nullable|phone',
            'password' => 'required|password|max:72',
        ]);
        $rlKey = 'register|' . RateLimiter::ip();
        RateLimiter::check($rlKey, 5, 60, 'Bạn đã đăng ký quá nhiều lần, vui lòng thử lại sau');
        if (User::emailExists($d['email'])) {
            throw HttpException::validation(['email' => ['Email đã được sử dụng']]);
        }
        RateLimiter::hit($rlKey);
        $id = User::createCustomer(strip_tags($d['full_name']), $d['email'], $d['phone'] ?? null, $d['password']);
        $this->sendVerification($id, $d['email'], $d['full_name']);

        $token = Token::issue($id);
        Response::created(['token' => $token['token'], 'user' => User::findById($id)], 'Đăng ký thành công. Vui lòng kiểm tra email để xác thực tài khoản.');
    }

    /** POST /api/auth/login – phân hệ khách hàng (mọi vai trò đều đăng nhập được). */
    public function login(Request $req): void
    {
        $user = $this->attempt($req);
        $this->respondWithToken($user);
    }

    /** POST /api/admin/auth/login – chỉ admin/staff. */
    public function adminLogin(Request $req): void
    {
        $user = $this->attempt($req);
        if (!in_array($user['role'], ['admin', 'staff'], true)) {
            throw HttpException::forbidden('Tài khoản không có quyền truy cập trang quản trị');
        }
        $this->respondWithToken($user);
    }

    /** POST /api/auth/logout */
    public function logout(Request $req): void
    {
        Token::revoke((int) $req->user['token_id']);
        Response::ok(null, 'Đã đăng xuất');
    }

    /** GET /api/auth/me */
    public function me(Request $req): void
    {
        Response::ok(User::findById((int) $req->user['id']));
    }

    /** POST /api/auth/forgot-password – luôn trả cùng thông báo để không lộ email nào tồn tại. */
    public function forgotPassword(Request $req): void
    {
        $d = Validator::make($req->body(), ['email' => 'required|email']);
        $rlKey = 'forgot|' . $d['email'] . '|' . RateLimiter::ip();
        RateLimiter::check($rlKey, 3, 15, 'Bạn đã yêu cầu quá nhiều lần, vui lòng thử lại sau 15 phút');
        RateLimiter::hit($rlKey);
        $user = User::findByEmailWithPassword($d['email']);
        if ($user && $user['status'] === 'active') {
            $ttl = Env::int('PASSWORD_RESET_TTL_MINUTES', 60);
            $token = OneTimeToken::create('password_resets', (int) $user['id'], $ttl);
            $link = rtrim(Env::get('FRONTEND_URL', ''), '/') . '/reset-password?token=' . $token;
            Mailer::send($user['email'], 'Đặt lại mật khẩu ShoeStore', Mailer::layout(
                'Đặt lại mật khẩu',
                '<p>Xin chào ' . Mailer::e($user['full_name']) . ',</p>'
                . '<p>Nhấn vào liên kết sau để đặt lại mật khẩu (hiệu lực ' . $ttl . ' phút):</p>'
                . '<p><a href="' . Mailer::e($link) . '">' . Mailer::e($link) . '</a></p>'
                . '<p>Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>'
            ));
        }
        Response::ok(null, 'Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu.');
    }

    /** POST /api/auth/reset-password */
    public function resetPassword(Request $req): void
    {
        $d = Validator::make($req->body(), [
            'token' => 'required|string|max:100',
            'password' => 'required|password|max:72',
        ]);
        $userId = OneTimeToken::consume('password_resets', $d['token']);
        if ($userId === null) {
            throw HttpException::badRequest('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn');
        }
        User::setPassword($userId, $d['password']);
        Token::revokeAllForUser($userId);       // đăng xuất mọi thiết bị
        Response::ok(null, 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.');
    }

    /** POST /api/auth/verify-email */
    public function verifyEmail(Request $req): void
    {
        $d = Validator::make($req->body(), ['token' => 'required|string|max:100']);
        $userId = OneTimeToken::consume('email_verifications', $d['token']);
        if ($userId === null) {
            throw HttpException::badRequest('Liên kết xác thực không hợp lệ hoặc đã hết hạn');
        }
        User::markVerified($userId);
        Response::ok(null, 'Xác thực email thành công');
    }

    /** POST /api/auth/resend-verification (đã đăng nhập) */
    public function resendVerification(Request $req): void
    {
        if ($req->user['email_verified_at']) {
            Response::ok(null, 'Email đã được xác thực');
        }
        $rlKey = 'resend|' . $req->user['id'];
        RateLimiter::check($rlKey, 3, 15, 'Bạn đã gửi lại quá nhiều lần, vui lòng thử lại sau 15 phút');
        RateLimiter::hit($rlKey);
        $this->sendVerification((int) $req->user['id'], $req->user['email'], $req->user['full_name']);
        Response::ok(null, 'Đã gửi lại email xác thực');
    }

    // ------------------------------------------------------------------

    private function attempt(Request $req): array
    {
        $d = Validator::make($req->body(), [
            'email' => 'required|email',
            'password' => 'required|string|max:72',
        ]);
        // Sai quá 5 lần / 15 phút cho cùng email + IP -> tạm khóa đăng nhập
        $rlKey = 'login|' . $d['email'] . '|' . RateLimiter::ip();
        RateLimiter::check($rlKey, 5, 15, 'Bạn đã nhập sai quá nhiều lần, vui lòng thử lại sau 15 phút');
        $user = User::findByEmailWithPassword($d['email']);
        // Không có user vẫn tốn thời gian băm tương đương -> không dò được email nào tồn tại
        $hash = $user['password_hash'] ?? password_hash('dummy-password', PASSWORD_DEFAULT);
        if (!password_verify($d['password'], $hash) || !$user) {
            RateLimiter::hit($rlKey);
            throw HttpException::unauthorized('Email hoặc mật khẩu không đúng');
        }
        if ($user['status'] !== 'active') {
            throw HttpException::forbidden('Tài khoản đã bị khóa, vui lòng liên hệ cửa hàng');
        }
        RateLimiter::clear($rlKey);
        if (password_needs_rehash($user['password_hash'], PASSWORD_DEFAULT)) {
            User::setPassword((int) $user['id'], $d['password']);
        }
        unset($user['password_hash']);
        return $user;
    }

    private function respondWithToken(array $user): void
    {
        $token = Token::issue((int) $user['id']);
        Response::ok(['token' => $token['token'], 'expires_at' => $token['expires_at'], 'user' => $user], 'Đăng nhập thành công');
    }

    private function sendVerification(int $userId, string $email, string $name): void
    {
        $token = OneTimeToken::create('email_verifications', $userId, self::VERIFY_TTL_MINUTES);
        $link = rtrim(Env::get('FRONTEND_URL', ''), '/') . '/verify-email?token=' . $token;
        Mailer::send($email, 'Xác thực tài khoản ShoeStore', Mailer::layout(
            'Chào mừng bạn đến với ShoeStore',
            '<p>Xin chào ' . Mailer::e($name) . ',</p><p>Nhấn vào liên kết sau để xác thực email (hiệu lực 24 giờ):</p>'
            . '<p><a href="' . Mailer::e($link) . '">' . Mailer::e($link) . '</a></p>'
        ));
    }
}
