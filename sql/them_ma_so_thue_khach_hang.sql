-- Thêm cột Mã số thuế cho bảng khách hàng
alter table public.customers
  add column if not exists tax_code text;
