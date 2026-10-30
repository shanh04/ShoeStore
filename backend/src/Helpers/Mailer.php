<?php
declare(strict_types=1);

namespace App\Helpers;

/**
 * Lớp gửi email. GĐ2: chưa cấu hình SMTP -> ghi nội dung email ra storage/logs/mail.log
 * (mở file này để lấy link đặt lại mật khẩu / xác thực khi dev).
 * GĐ6 sẽ bổ sung gửi SMTP thật khi SMTP_HOST có giá trị.
 */
final class Mailer
{
    public static function send(string $to, string $subject, string $html): bool
    {
        Logger::write('mail', "TO: $to | SUBJECT: $subject", ['body' => strip_tags(str_replace(['<br>', '</p>'], "\n", $html))]);
        return true;
    }

    /** Escape dữ liệu người dùng khi chèn vào nội dung email HTML. */
    public static function e(?string $s): string
    {
        return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
    }

    public static function layout(string $title, string $content): string
    {
        return '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111">'
            . '<h2 style="color:#f97316">ShoeStore</h2><h3>' . self::e($title) . '</h3>' . $content
            . '<p style="color:#888;font-size:12px;margin-top:24px">Email tự động từ ShoeStore, vui lòng không trả lời.</p></div>';
    }
}
