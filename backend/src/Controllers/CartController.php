<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Helpers\Validator;
use App\Models\Cart;

/** 2.4 Giỏ hàng. Số lượng luôn bị chặn bởi tồn kho hiện tại. */
final class CartController
{
    private const MAX_QTY = 10;   // tối đa mỗi dòng

    /** GET /api/cart */
    public function show(Request $req): void
    {
        Response::ok(Cart::forUser($this->uid($req)));
    }

    /** POST /api/cart/preview {items:[{variant_id, quantity}]} – giỏ của khách chưa đăng nhập. */
    public function preview(Request $req): void
    {
        $items = $req->input('items', []);
        Response::ok(Cart::preview(is_array($items) ? $items : []));
    }

    /** POST /api/cart/items {variant_id, quantity} – cộng dồn nếu đã có. */
    public function add(Request $req): void
    {
        $d = Validator::make($req->body(), [
            'variant_id' => 'required|int|min:1',
            'quantity' => 'required|int|min:1|max:' . self::MAX_QTY,
        ]);
        $cartId = Cart::idFor($this->uid($req));
        $v = $this->variant($d['variant_id']);

        $cur = $this->currentQty($cartId, $d['variant_id']);
        $want = $cur + $d['quantity'];
        $this->assertStock($v, $want);

        Database::pdo()->prepare(
            'INSERT INTO cart_items (cart_id, variant_id, quantity) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)'
        )->execute([$cartId, $d['variant_id'], $want]);
        Response::ok(Cart::forUser($this->uid($req)), 'Đã thêm vào giỏ hàng');
    }

    /** PUT /api/cart/items/{id} {quantity?, variant_id?} – đổi số lượng hoặc đổi size/màu. */
    public function update(Request $req): void
    {
        $d = Validator::make($req->body(), [
            'quantity' => 'nullable|int|min:1|max:' . self::MAX_QTY,
            'variant_id' => 'nullable|int|min:1',
        ]);
        $uid = $this->uid($req);
        $cartId = Cart::idFor($uid);
        $item = $this->item($cartId, (int) $req->param('id'));
        $qty = $d['quantity'] ?? (int) $item['quantity'];
        $newVariant = $d['variant_id'] ?? (int) $item['variant_id'];
        $pdo = Database::pdo();

        if ($newVariant !== (int) $item['variant_id']) {
            // Đổi biến thể: chỉ cho đổi sang biến thể của cùng sản phẩm
            $old = $this->variant((int) $item['variant_id'], false);
            $v = $this->variant($newVariant);
            if ($v['product_id'] !== $old['product_id']) {
                throw HttpException::badRequest('Chỉ được đổi size/màu của cùng sản phẩm');
            }
            // Nếu biến thể mới đã có trong giỏ -> gộp dòng
            $existing = $this->currentQty($cartId, $newVariant);
            $qty = min(self::MAX_QTY, $qty + $existing);
            $this->assertStock($v, $qty);
            Database::transaction(function () use ($pdo, $cartId, $item, $newVariant, $qty) {
                $pdo->prepare('DELETE FROM cart_items WHERE id = ?')->execute([$item['id']]);
                $pdo->prepare('INSERT INTO cart_items (cart_id, variant_id, quantity) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)')
                    ->execute([$cartId, $newVariant, $qty]);
            });
        } else {
            $this->assertStock($this->variant($newVariant), $qty);
            $pdo->prepare('UPDATE cart_items SET quantity = ? WHERE id = ?')->execute([$qty, $item['id']]);
        }
        Response::ok(Cart::forUser($uid), 'Đã cập nhật giỏ hàng');
    }

    /** DELETE /api/cart/items/{id} */
    public function remove(Request $req): void
    {
        $uid = $this->uid($req);
        $item = $this->item(Cart::idFor($uid), (int) $req->param('id'));
        Database::pdo()->prepare('DELETE FROM cart_items WHERE id = ?')->execute([$item['id']]);
        Response::ok(Cart::forUser($uid), 'Đã xóa khỏi giỏ hàng');
    }

    /** POST /api/cart/merge {items:[...]} – gộp giỏ localStorage vào giỏ server sau khi đăng nhập. */
    public function merge(Request $req): void
    {
        $uid = $this->uid($req);
        $cartId = Cart::idFor($uid);
        $items = $req->input('items', []);
        $rows = Cart::preview(is_array($items) ? $items : [])['items'];
        $stmt = Database::pdo()->prepare(
            'INSERT INTO cart_items (cart_id, variant_id, quantity) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE quantity = LEAST(quantity + VALUES(quantity), ?)'
        );
        foreach ($rows as $r) {
            $cap = max(1, min(self::MAX_QTY, $r['stock']));
            if ($r['stock'] > 0) {
                $stmt->execute([$cartId, $r['variant_id'], min($r['quantity'], $cap), $cap]);
            }
        }
        Response::ok(Cart::forUser($uid));
    }

    // ------------------------------------------------------------------

    private function uid(Request $req): int
    {
        return (int) $req->user['id'];
    }

    private function variant(int $id, bool $mustBeAvailable = true): array
    {
        $v = Cart::variants([$id])[$id] ?? throw HttpException::notFound('Sản phẩm không tồn tại');
        if ($mustBeAvailable && !$v['available']) {
            throw HttpException::badRequest('Sản phẩm đã ngừng kinh doanh');
        }
        return $v;
    }

    private function assertStock(array $v, int $qty): void
    {
        if ($v['stock'] <= 0) {
            throw HttpException::conflict("Size {$v['size']} – {$v['color_name']} đã hết hàng");
        }
        if ($qty > $v['stock']) {
            throw HttpException::conflict("Size {$v['size']} – {$v['color_name']} chỉ còn {$v['stock']} sản phẩm");
        }
        if ($qty > self::MAX_QTY) {
            throw HttpException::conflict('Mỗi sản phẩm chỉ được đặt tối đa ' . self::MAX_QTY . ' đôi');
        }
    }

    private function currentQty(int $cartId, int $variantId): int
    {
        $stmt = Database::pdo()->prepare('SELECT quantity FROM cart_items WHERE cart_id = ? AND variant_id = ?');
        $stmt->execute([$cartId, $variantId]);
        return (int) $stmt->fetchColumn();
    }

    private function item(int $cartId, int $id): array
    {
        $stmt = Database::pdo()->prepare('SELECT * FROM cart_items WHERE id = ? AND cart_id = ?');
        $stmt->execute([$id, $cartId]);
        return $stmt->fetch() ?: throw HttpException::notFound('Sản phẩm không có trong giỏ');
    }
}
