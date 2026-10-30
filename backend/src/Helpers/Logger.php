<?php
declare(strict_types=1);

namespace App\Helpers;

/** Ghi log ra storage/logs/<channel>.log */
final class Logger
{
    public static function write(string $channel, string $message, array $context = []): void
    {
        $line = sprintf(
            "[%s] %s %s\n",
            date('Y-m-d H:i:s'),
            $message,
            $context ? json_encode($context, JSON_UNESCAPED_UNICODE) : ''
        );
        @file_put_contents(BASE_PATH . "/storage/logs/$channel.log", $line, FILE_APPEND | LOCK_EX);
    }

    public static function error(\Throwable $e): void
    {
        self::write('error', get_class($e) . ': ' . $e->getMessage(), [
            'file' => $e->getFile() . ':' . $e->getLine(),
        ]);
    }
}
