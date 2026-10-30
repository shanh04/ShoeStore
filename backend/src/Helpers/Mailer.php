<?php
declare(strict_types=1);

namespace App\Helpers;

/**
 * Gửi email hệ thống.
 *  - Có SMTP_HOST trong .env  -> gửi thật qua SMTP (SmtpClient)
 *  - Chưa cấu hình            -> ghi toàn bộ email ra storage/logs/mail.log (dùng khi dev)
 * Lỗi gửi mail chỉ được ghi log, không làm hỏng nghiệp vụ (đặt hàng, đăng ký...).
 */
final class Mailer
{
    public static function send(string $to, string $subject, string $html): bool
    {
        $host = (string) Env::get('SMTP_HOST', '');
        if ($host === '') {
            Logger::write('mail', "TO: $to | SUBJECT: $subject", ['body' => self::toText($html)]);
            return true;
        }
        try {
            (new SmtpClient(
                $host,
                Env::int('SMTP_PORT', 587),
                (string) Env::get('SMTP_USER', ''),
                (string) Env::get('SMTP_PASS', ''),
                strtolower((string) Env::get('SMTP_SECURE', 'tls')),
            ))->send(
                (string) Env::get('MAIL_FROM', 'no-reply@shoestore.vn'),
                (string) Env::get('MAIL_FROM_NAME', 'ShoeStore'),
                $to,
                $subject,
                $html
            );
            Logger::write('mail', "SENT TO: $to | SUBJECT: $subject");
            return true;
        } catch (\Throwable $e) {
            Logger::write('mail', "FAILED TO: $to | SUBJECT: $subject | " . $e->getMessage(), ['body' => self::toText($html)]);
            return false;
        }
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

    private static function toText(string $html): string
    {
        // Giữ lại URL trong thẻ <a> để dev copy link xác thực / đặt lại mật khẩu từ log
        $html = preg_replace('/<a [^>]*href="([^"]+)"[^>]*>.*?<\/a>/i', '$1', $html);
        return html_entity_decode(trim(strip_tags(str_replace(['<br>', '</p>', '</tr>'], "\n", $html))), ENT_QUOTES, 'UTF-8');
    }
}
