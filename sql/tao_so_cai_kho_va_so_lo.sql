-- Bổ sung ngày hạch toán (posting_date) và số lô sản xuất / nhập kho (lot_no) vào bảng stock_movements
alter table public.stock_movements
  add column if not exists posting_date date not null default current_date;

alter table public.stock_movements
  add column if not exists lot_no text;

-- Đồng bộ posting_date cho dữ liệu cũ theo giờ Việt Nam
update public.stock_movements
set posting_date = (created_at at time zone 'Asia/Ho_Chi_Minh')::date
where posting_date = current_date
  and (created_at at time zone 'Asia/Ho_Chi_Minh')::date <> current_date;

-- Tự động gắn số lô (mã lệnh sản xuất) cho các giao dịch sản xuất cũ chưa có lot_no
update public.stock_movements sm
set lot_no = po.code
from public.production_orders po
where sm.reference_type = 'production_order'
  and sm.reference_id = po.id
  and sm.lot_no is null;

create index if not exists idx_stock_movements_ledger
  on public.stock_movements (item_id, posting_date, created_at);

create index if not exists idx_stock_movements_lot_no
  on public.stock_movements (lot_no)
  where lot_no is not null;
