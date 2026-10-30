<?php
declare(strict_types=1);

namespace App\Helpers;

use App\Core\HttpException;

/**
 * Validate + chuẩn hóa input phía server.
 *   $data = Validator::make($req->body(), [
 *       'email'     => 'required|email|max:150',
 *       'full_name' => 'required|string|min:2|max:100',
 *       'qty'       => 'required|int|min:1',
 *   ]);
 * Trả về mảng chỉ chứa các field đã khai báo (đã trim). Lỗi -> HttpException 422.
 * Rule: required, nullable, string, int, numeric, bool, email, phone, min:n, max:n,
 *       in:a,b,c, password, date, array
 */
final class Validator
{
    public static function make(array $input, array $rules): array
    {
        $errors = [];
        $clean = [];

        foreach ($rules as $field => $ruleString) {
            $rules_ = explode('|', $ruleString);
            $value = $input[$field] ?? null;
            if (is_string($value)) {
                $value = trim($value);
            }
            $empty = $value === null || $value === '' || $value === [];

            if ($empty) {
                if (in_array('required', $rules_, true)) {
                    $errors[$field][] = 'Trường này là bắt buộc';
                } elseif (array_key_exists($field, $input)) {
                    $clean[$field] = null;   // gửi rỗng -> xóa giá trị
                }
                continue;
            }

            // Chặn mảng/object gửi vào field kiểu đơn (tránh lỗi "Array to string")
            if (is_array($value) !== in_array('array', $rules_, true)) {
                $errors[$field][] = 'Giá trị không hợp lệ';
                continue;
            }
            $isNumeric = (bool) array_intersect(['int', 'numeric'], $rules_);
            foreach ($rules_ as $rule) {
                [$name, $arg] = array_pad(explode(':', $rule, 2), 2, null);
                $err = match ($name) {
                    'string' => is_string($value) ? null : 'Phải là chuỗi ký tự',
                    'int' => filter_var($value, FILTER_VALIDATE_INT) !== false ? null : 'Phải là số nguyên',
                    'numeric' => is_numeric($value) ? null : 'Phải là số',
                    'bool' => in_array($value, [true, false, 0, 1, '0', '1', 'true', 'false'], true) ? null : 'Phải là true/false',
                    'email' => filter_var($value, FILTER_VALIDATE_EMAIL) ? null : 'Email không hợp lệ',
                    'phone' => preg_match('/^(0|\+84)\d{9,10}$/', (string) $value) ? null : 'Số điện thoại không hợp lệ',
                    'password' => (strlen((string) $value) >= 8 && preg_match('/[A-Za-z]/', (string) $value) && preg_match('/\d/', (string) $value))
                        ? null : 'Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số',
                    'date' => strtotime((string) $value) !== false ? null : 'Ngày không hợp lệ',
                    'array' => is_array($value) ? null : 'Phải là danh sách',
                    'in' => in_array((string) $value, explode(',', (string) $arg), true) ? null : 'Giá trị không hợp lệ',
                    'min' => $isNumeric
                        ? ((float) $value >= (float) $arg ? null : "Giá trị tối thiểu là $arg")
                        : (mb_strlen((string) $value) >= (int) $arg ? null : "Tối thiểu $arg ký tự"),
                    'max' => $isNumeric
                        ? ((float) $value <= (float) $arg ? null : "Giá trị tối đa là $arg")
                        : (mb_strlen((string) $value) <= (int) $arg ? null : "Tối đa $arg ký tự"),
                    default => null,   // required, nullable
                };
                if ($err !== null) {
                    $errors[$field][] = $err;
                    break;
                }
            }

            if (!isset($errors[$field])) {
                $clean[$field] = match (true) {
                    in_array('int', $rules_, true) => (int) $value,
                    in_array('numeric', $rules_, true) => (float) $value,
                    in_array('bool', $rules_, true) => in_array($value, [true, 1, '1', 'true'], true),
                    in_array('email', $rules_, true) => strtolower((string) $value),
                    default => $value,
                };
            }
        }

        if ($errors) {
            throw HttpException::validation($errors);
        }
        return $clean;
    }
}
