<?php
declare(strict_types=1);

namespace App\Core;

final class Request
{
    /** Người dùng đã xác thực (do AuthMiddleware gán). */
    public ?array $user = null;
    /** Tham số động trong URL, vd {id}. */
    public array $params = [];
    private ?array $jsonBody = null;

    public function __construct(
        public readonly string $method,
        public readonly string $path,
    ) {
    }

    public static function capture(): self
    {
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        $uri = rawurldecode($uri);

        // Bỏ phần tiền tố thư mục khi chạy dưới htdocs, vd /shoestore/backend/public
        $base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');
        if ($base !== '' && str_starts_with($uri, $base)) {
            $uri = substr($uri, strlen($base));
        }
        $path = '/' . trim($uri, '/');
        return new self($method, $path);
    }

    public function query(string $key, mixed $default = null): mixed
    {
        return $_GET[$key] ?? $default;
    }

    public function allQuery(): array
    {
        return $_GET;
    }

    /** Body JSON (hoặc form-data khi upload). */
    public function body(): array
    {
        if ($this->jsonBody === null) {
            $type = $_SERVER['CONTENT_TYPE'] ?? '';
            if (str_contains($type, 'application/json')) {
                $raw = file_get_contents('php://input') ?: '';
                $decoded = $raw === '' ? [] : json_decode($raw, true);
                if (!is_array($decoded)) {
                    throw HttpException::badRequest('JSON không hợp lệ');
                }
                $this->jsonBody = $decoded;
            } else {
                $this->jsonBody = $_POST;
            }
        }
        return $this->jsonBody;
    }

    public function input(string $key, mixed $default = null): mixed
    {
        return $this->body()[$key] ?? $default;
    }

    public function header(string $name): ?string
    {
        $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
        return $_SERVER[$key] ?? null;
    }

    public function bearerToken(): ?string
    {
        $h = $this->header('Authorization') ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? null;
        if ($h && preg_match('/^Bearer\s+([A-Za-z0-9]+)$/', trim($h), $m)) {
            return $m[1];
        }
        return null;
    }

    public function files(string $key): array
    {
        return $_FILES[$key] ?? [];
    }

    public function param(string $key): ?string
    {
        return $this->params[$key] ?? null;
    }

    /** Lấy page/per_page an toàn cho API danh sách. */
    public function pagination(int $defaultPer = 12, int $maxPer = 100): array
    {
        $page = max(1, (int) $this->query('page', 1));
        $per = min($maxPer, max(1, (int) $this->query('per_page', $defaultPer)));
        return [$page, $per, ($page - 1) * $per];
    }
}
