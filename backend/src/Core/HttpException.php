<?php
declare(strict_types=1);

namespace App\Core;

/** Ném ra ở bất kỳ đâu để trả lỗi HTTP có kiểm soát. */
class HttpException extends \RuntimeException
{
    public function __construct(int $status, string $message, private array $errors = [])
    {
        parent::__construct($message, $status);
    }

    public function status(): int
    {
        return $this->getCode();
    }

    public function errors(): array
    {
        return $this->errors;
    }

    public static function badRequest(string $m = 'Yêu cầu không hợp lệ'): self { return new self(400, $m); }
    public static function unauthorized(string $m = 'Bạn chưa đăng nhập hoặc phiên đã hết hạn'): self { return new self(401, $m); }
    public static function forbidden(string $m = 'Bạn không có quyền thực hiện thao tác này'): self { return new self(403, $m); }
    public static function notFound(string $m = 'Không tìm thấy dữ liệu'): self { return new self(404, $m); }
    public static function conflict(string $m): self { return new self(409, $m); }
    public static function validation(array $errors, string $m = 'Dữ liệu không hợp lệ'): self { return new self(422, $m, $errors); }
}
