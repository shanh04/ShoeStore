<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Router tối giản.
 *   $r->get('/products/{id}', [ProductController::class, 'show'], ['auth', 'role:admin,staff']);
 *   $r->group('/admin', ['auth', 'role:admin,staff'], function (Router $r) { ... });
 * Middleware được khai báo bằng alias (xem $middlewareMap) và chạy theo thứ tự.
 */
final class Router
{
    private array $routes = [];
    private string $prefix = '';
    private array $groupMiddleware = [];

    public function __construct(private array $middlewareMap)
    {
    }

    public function get(string $p, array|callable $h, array $mw = []): void { $this->add('GET', $p, $h, $mw); }
    public function post(string $p, array|callable $h, array $mw = []): void { $this->add('POST', $p, $h, $mw); }
    public function put(string $p, array|callable $h, array $mw = []): void { $this->add('PUT', $p, $h, $mw); }
    public function patch(string $p, array|callable $h, array $mw = []): void { $this->add('PATCH', $p, $h, $mw); }
    public function delete(string $p, array|callable $h, array $mw = []): void { $this->add('DELETE', $p, $h, $mw); }

    public function group(string $prefix, array $middleware, callable $fn): void
    {
        [$oldPrefix, $oldMw] = [$this->prefix, $this->groupMiddleware];
        $this->prefix .= $prefix;
        $this->groupMiddleware = array_merge($this->groupMiddleware, $middleware);
        $fn($this);
        [$this->prefix, $this->groupMiddleware] = [$oldPrefix, $oldMw];
    }

    private function add(string $method, string $path, array|callable $handler, array $mw): void
    {
        $full = '/' . trim($this->prefix . $path, '/');
        // {id} -> nhóm có tên, chỉ khớp một đoạn URL
        $regex = '#^' . preg_replace('#\{(\w+)\}#', '(?P<$1>[^/]+)', $full) . '$#';
        $this->routes[] = [$method, $regex, $handler, array_merge($this->groupMiddleware, $mw)];
    }

    public function dispatch(Request $req): void
    {
        $methodAllowed = false;
        foreach ($this->routes as [$method, $regex, $handler, $middleware]) {
            if (!preg_match($regex, $req->path, $m)) {
                continue;
            }
            if ($method !== $req->method) {
                $methodAllowed = true;
                continue;
            }
            $req->params = array_filter($m, 'is_string', ARRAY_FILTER_USE_KEY);

            foreach ($middleware as $alias) {
                [$name, $arg] = array_pad(explode(':', $alias, 2), 2, null);
                $class = $this->middlewareMap[$name] ?? throw new \LogicException("Middleware '$name' chưa đăng ký");
                (new $class())->handle($req, $arg === null ? [] : explode(',', $arg));
            }

            if (is_array($handler)) {
                [$class, $action] = $handler;
                (new $class())->$action($req);
            } else {
                $handler($req);
            }
            return;
        }
        if ($methodAllowed) {
            throw new HttpException(405, 'Phương thức không được hỗ trợ');
        }
        throw HttpException::notFound('Không tìm thấy endpoint ' . $req->path);
    }
}
