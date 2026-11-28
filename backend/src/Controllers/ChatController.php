<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Helpers\Env;
use App\Helpers\Logger;
use App\Helpers\RateLimiter;
use App\Models\Product;

/** Trợ lý ảo AI tư vấn mua giày (Google Gemini – Interactions API). */
final class ChatController
{
    private const MAX_HISTORY = 20;       // số tin nhắn gần nhất gửi lên model
    private const MAX_MESSAGE_LEN = 1000; // ký tự / tin nhắn
    private const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
    private const API_REVISION = '2026-05-20';
    private const FALLBACK = 'Xin lỗi, mình chưa có câu trả lời. Bạn thử hỏi lại hoặc liên hệ cửa hàng nhé!';

    /**
     * POST /api/chat
     * body: { messages: [{ role: "user"|"assistant", content: string }, ...] }
     */
    public function send(Request $req): void
    {
        $apiKey = Env::get('GEMINI_API_KEY', '');
        if ($apiKey === '') {
            throw new HttpException(503, 'Trợ lý ảo chưa được cấu hình (thiếu GEMINI_API_KEY)');
        }

        $messages = $this->sanitizeMessages($req->input('messages'));

        $key = 'chat|' . RateLimiter::ip();
        RateLimiter::check($key, 30, 10, 'Bạn gửi tin nhắn quá nhanh, vui lòng thử lại sau ít phút');
        RateLimiter::hit($key);

        // Gửi toàn bộ lịch sử mỗi lần (store=false, không lưu hội thoại phía Google)
        $input = array_map(fn (array $m) => [
            'type' => $m['role'] === 'user' ? 'user_input' : 'model_output',
            'content' => [['type' => 'text', 'text' => $m['content']]],
        ], $messages);

        $result = $this->request($apiKey, [
            'model' => Env::get('GEMINI_MODEL', 'gemini-3.5-flash-lite'),
            'system_instruction' => $this->systemPrompt(),
            'input' => $input,
            'store' => false,
            'generation_config' => [
                'max_output_tokens' => 2048,
                'thinking_level' => 'minimal',
            ],
        ]);

        $reply = '';
        foreach ($result['steps'] ?? [] as $step) {
            if (($step['type'] ?? '') !== 'model_output') {
                continue;
            }
            foreach ($step['content'] ?? [] as $block) {
                if (($block['type'] ?? '') === 'text' && is_string($block['text'] ?? null)) {
                    $reply .= $block['text'];
                }
            }
        }
        $reply = trim($reply);
        if ($reply === '') {
            Logger::write('chat', 'Gemini trả về rỗng', ['status' => $result['status'] ?? null]);
        }
        Response::ok(['reply' => $reply !== '' ? $reply : self::FALLBACK]);
    }

    /** Gọi Gemini Interactions API bằng cURL, trả về JSON đã decode. */
    private function request(string $apiKey, array $payload): array
    {
        $ch = curl_init(self::ENDPOINT);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_TIMEOUT => 50,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'x-goog-api-key: ' . $apiKey,
                'Api-Revision: ' . self::API_REVISION,
            ],
            CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE),
        ]);
        $raw = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $curlError = curl_error($ch);
        curl_close($ch);

        if ($raw === false) {
            Logger::write('chat', 'Lỗi kết nối Gemini', ['error' => $curlError]);
            throw new HttpException(502, 'Không kết nối được tới trợ lý ảo, vui lòng thử lại');
        }
        $data = json_decode((string) $raw, true);
        if ($status >= 400 || !is_array($data)) {
            Logger::write('chat', 'Gemini trả lỗi', ['status' => $status, 'body' => mb_substr((string) $raw, 0, 2000)]);
            throw match (true) {
                $status === 429 => new HttpException(429, 'Trợ lý ảo đang quá tải, vui lòng thử lại sau giây lát'),
                in_array($status, [400, 401, 403, 404], true) => new HttpException(503, 'Trợ lý ảo đang gặp sự cố cấu hình, vui lòng thử lại sau'),
                default => new HttpException(502, 'Trợ lý ảo tạm thời không phản hồi, vui lòng thử lại'),
            };
        }
        return $data;
    }

    /** Kiểm tra & chuẩn hóa lịch sử chat từ client. */
    private function sanitizeMessages(mixed $raw): array
    {
        if (!is_array($raw) || $raw === []) {
            throw HttpException::badRequest('Vui lòng nhập tin nhắn');
        }
        $out = [];
        foreach (array_slice(array_values($raw), -self::MAX_HISTORY) as $m) {
            $role = is_array($m) ? ($m['role'] ?? null) : null;
            $content = is_array($m) && is_string($m['content'] ?? null) ? trim($m['content']) : '';
            if (!in_array($role, ['user', 'assistant'], true) || $content === '') {
                continue;
            }
            $content = mb_substr($content, 0, self::MAX_MESSAGE_LEN);
            // Gộp các tin liên tiếp cùng vai trò (API yêu cầu xen kẽ user/assistant)
            if ($out && $out[count($out) - 1]['role'] === $role) {
                $out[count($out) - 1]['content'] .= "\n\n" . $content;
            } else {
                $out[] = ['role' => $role, 'content' => $content];
            }
        }
        // Hội thoại phải bắt đầu và kết thúc bằng tin của khách
        while ($out && $out[0]['role'] !== 'user') {
            array_shift($out);
        }
        if (!$out || $out[count($out) - 1]['role'] !== 'user') {
            throw HttpException::badRequest('Vui lòng nhập tin nhắn');
        }
        return $out;
    }

    /** Prompt hệ thống kèm danh sách sản phẩm đang bán để AI tư vấn đúng hàng thực tế. */
    private function systemPrompt(): string
    {
        [$items] = Product::search(['sort' => 'best_selling'], 60, 0);
        $lines = array_map(function (array $p): string {
            $price = $p['sale_price'] !== null
                ? number_format((float) $p['sale_price'], 0, ',', '.') . 'đ (giá gốc ' . number_format((float) $p['base_price'], 0, ',', '.') . 'đ)'
                : number_format((float) $p['base_price'], 0, ',', '.') . 'đ';
            $stock = (int) ($p['total_stock'] ?? 0) > 0 ? 'còn hàng' : 'hết hàng';
            return "- {$p['name']} | {$p['brand_name']} | {$p['category_name']} | {$price} | {$stock} | /products/{$p['slug']}";
        }, $items);

        $shipping = number_format((float) Env::int('SHIPPING_FEE', 30000), 0, ',', '.');
        $free = number_format((float) Env::int('FREE_SHIPPING_THRESHOLD', 500000), 0, ',', '.');

        return <<<PROMPT
        Bạn là trợ lý ảo của ShoeStore – cửa hàng giày dép chính hãng, giao hàng toàn quốc.
        Nhiệm vụ: tư vấn chọn giày (kiểu dáng, size, phối đồ, mục đích sử dụng), giải đáp về sản phẩm, đặt hàng, vận chuyển và tài khoản.

        Cách trả lời:
        - Luôn trả lời bằng tiếng Việt, thân thiện, ngắn gọn (thường dưới 120 từ), dùng gạch đầu dòng khi liệt kê.
        - Chỉ giới thiệu sản phẩm có trong danh sách bên dưới; không bịa tên, giá hay tình trạng hàng. Khi gợi ý sản phẩm, kèm đường dẫn dạng Markdown, ví dụ [Tên giày](/products/slug).
        - Nếu không chắc (ví dụ size cụ thể còn hàng, tình trạng một đơn hàng), hướng dẫn khách xem trang sản phẩm, mục "Tài khoản > Đơn hàng" hoặc trang Liên hệ.
        - Từ chối lịch sự các câu hỏi không liên quan tới mua sắm giày dép.

        Chính sách:
        - Phí vận chuyển {$shipping}đ; miễn phí cho đơn từ {$free}đ.
        - Thanh toán khi nhận hàng (COD) hoặc chuyển khoản ngân hàng.
        - Khách có thể hủy đơn khi đơn đang chờ xác nhận, trong mục Tài khoản > Đơn hàng.

        Sản phẩm đang bán (tên | thương hiệu | danh mục | giá | tồn kho | đường dẫn):
        {$this->joinLines($lines)}
        PROMPT;
    }

    private function joinLines(array $lines): string
    {
        return $lines ? implode("\n", $lines) : '(chưa có sản phẩm)';
    }
}
