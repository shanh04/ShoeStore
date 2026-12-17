-- Mã vận đơn được tạo khi nhân viên bắt đầu chuẩn bị đơn hàng.
ALTER TABLE orders
  ADD COLUMN tracking_code VARCHAR(32) NULL AFTER status,
  ADD UNIQUE KEY uq_order_tracking_code (tracking_code);
