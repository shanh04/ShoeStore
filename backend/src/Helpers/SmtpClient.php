<?php
declare(strict_types=1);

namespace App\Helpers;

/**
 * SMTP client tối giản (không cần Composer/PHPMailer):
 * hỗ trợ SSL (465), STARTTLS (587), AUTH LOGIN, nội dung HTML UTF-8.
 * Đủ dùng với Gmail (App Password), Mailtrap, SMTP của hosting.
 */
final class SmtpClient
{
    /** @var resource|null */
    private $sock = null;

    public function __construct(
        private string $host,
        private int $port,
        private string $user,
        private string $pass,
        private string $secure,      // tls | ssl | none
        private int $timeout = 15,
    ) {
    }

    public function send(string $fromEmail, string $fromName, string $to, string $subject, string $html): void
    {
        $remote = ($this->secure === 'ssl' ? 'ssl://' : 'tcp://') . $this->host . ':' . $this->port;
        $this->sock = @stream_socket_client($remote, $errno, $errstr, $this->timeout);
        if (!$this->sock) {
            throw new \RuntimeException("SMTP: không kết nối được $remote ($errstr)");
        }
        stream_set_timeout($this->sock, $this->timeout);
        try {
            $this->expect(220);
            $ehlo = 'EHLO ' . (gethostname() ?: 'localhost');
            $this->cmd($ehlo, 250);
            if ($this->secure === 'tls') {
                $this->cmd('STARTTLS', 220);
                if (!stream_socket_enable_crypto($this->sock, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) {
                    throw new \RuntimeException('SMTP: STARTTLS thất bại');
                }
                $this->cmd($ehlo, 250);
            }
            if ($this->user !== '') {
                $this->cmd('AUTH LOGIN', 334);
                $this->cmd(base64_encode($this->user), 334);
                $this->cmd(base64_encode($this->pass), 235);
            }
            $this->cmd('MAIL FROM:<' . $this->clean($fromEmail) . '>', 250);
            $this->cmd('RCPT TO:<' . $this->clean($to) . '>', [250, 251]);
            $this->cmd('DATA', 354);

            $headers = [
                'Date: ' . date('r'),
                'From: ' . $this->encode($fromName) . ' <' . $this->clean($fromEmail) . '>',
                'To: <' . $this->clean($to) . '>',
                'Subject: ' . $this->encode($subject),
                'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . $this->host . '>',
                'MIME-Version: 1.0',
                'Content-Type: text/html; charset=UTF-8',
                'Content-Transfer-Encoding: base64',
            ];
            $body = rtrim(chunk_split(base64_encode($html), 76, "\r\n"));
            // Không cần dot-stuffing vì nội dung là base64 (không có dòng bắt đầu bằng ".")
            $this->cmd(implode("\r\n", $headers) . "\r\n\r\n" . $body . "\r\n.", 250);
            $this->cmd('QUIT', 221);
        } finally {
            fclose($this->sock);
            $this->sock = null;
        }
    }

    private function cmd(string $line, int|array $expect): string
    {
        fwrite($this->sock, $line . "\r\n");
        return $this->expect($expect);
    }

    private function expect(int|array $codes): string
    {
        $resp = '';
        while (($l = fgets($this->sock, 515)) !== false) {
            $resp .= $l;
            if (strlen($l) < 4 || $l[3] === ' ') {
                break;   // dòng cuối của phản hồi nhiều dòng có dạng "250 ..."
            }
        }
        $code = (int) substr($resp, 0, 3);
        if (!in_array($code, (array) $codes, true)) {
            throw new \RuntimeException('SMTP lỗi: ' . trim($resp));
        }
        return $resp;
    }

    /** Chống chèn header (CRLF injection). */
    private function clean(string $s): string
    {
        return str_replace(["\r", "\n", '<', '>'], '', $s);
    }

    private function encode(string $s): string
    {
        return '=?UTF-8?B?' . base64_encode($this->clean($s)) . '?=';
    }
}
