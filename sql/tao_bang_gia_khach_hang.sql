-- Bảng lưu giá bán theo từng khách hàng & mặt hàng, kèm lịch sử thay đổi theo ngày áp dụng
create table if not exists public.customer_item_prices (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  unit_price numeric not null check (unit_price >= 0),
  effective_date date not null default current_date,
  note text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists idx_customer_item_prices_lookup
  on public.customer_item_prices (customer_id, item_id, effective_date desc, created_at desc);

alter table public.customer_item_prices enable row level security;

drop policy if exists "Authenticated users can read customer_item_prices" on public.customer_item_prices;
create policy "Authenticated users can read customer_item_prices"
  on public.customer_item_prices for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can insert customer_item_prices" on public.customer_item_prices;
create policy "Authenticated users can insert customer_item_prices"
  on public.customer_item_prices for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated users can update customer_item_prices" on public.customer_item_prices;
create policy "Authenticated users can update customer_item_prices"
  on public.customer_item_prices for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can delete customer_item_prices" on public.customer_item_prices;
create policy "Authenticated users can delete customer_item_prices"
  on public.customer_item_prices for delete
  to authenticated
  using (true);
