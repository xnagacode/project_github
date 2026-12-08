-- =====================================================================
-- Kasir & Akuntansi multi-cabang — skema tahap 1
-- Jalankan di Supabase: SQL Editor → tempel seluruh file → Run
-- (atau `supabase db push` bila memakai Supabase CLI).
--
-- Prinsip:
--  * Semua tabel memakai Row Level Security.
--  * Stok, penjualan, dan transfer HANYA berubah lewat fungsi RPC di bawah
--    (security definer, atomik, dengan row lock), sehingga setiap perubahan
--    stok punya jejak di stock_movements.
--  * Harga modal (HPP) hanya bisa dibaca owner: disimpan di product_costs
--    dan kolom sale_items.cost_price tidak di-grant ke klien.
-- =====================================================================

create type public.user_role as enum ('owner', 'kasir');

-- ---------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------
create table public.branches (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique check (code ~ '^[A-Z0-9]{2,6}$'),
  name       text not null,
  address    text,
  phone      text,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null,
  username   text not null unique,
  role       public.user_role not null default 'kasir',
  branch_id  uuid references public.branches (id),
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  constraint kasir_has_branch check (role = 'owner' or branch_id is not null)
);

create table public.products (
  id                uuid primary key default gen_random_uuid(),
  sku               text unique,
  barcode           text unique,
  name              text not null,
  category          text,
  unit              text not null default 'pcs',
  retail_price      numeric(14, 2) not null check (retail_price >= 0),
  wholesale_price   numeric(14, 2) not null check (wholesale_price >= 0),
  wholesale_min_qty integer not null default 12 check (wholesale_min_qty >= 1),
  min_stock         integer not null default 5 check (min_stock >= 0),
  active            boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index products_name_idx on public.products (lower(name));

create table public.product_costs (
  product_id uuid primary key references public.products (id) on delete cascade,
  cost_price numeric(14, 2) not null default 0 check (cost_price >= 0),
  updated_at timestamptz not null default now()
);

create table public.stock (
  branch_id  uuid not null references public.branches (id),
  product_id uuid not null references public.products (id) on delete cascade,
  qty        integer not null default 0 check (qty >= 0),
  updated_at timestamptz not null default now(),
  primary key (branch_id, product_id)
);

create table public.stock_movements (
  id         bigint generated always as identity primary key,
  branch_id  uuid not null references public.branches (id),
  product_id uuid not null references public.products (id) on delete cascade,
  qty_change integer not null,
  qty_after  integer not null,
  kind       text not null check (kind in (
               'penjualan', 'batal_penjualan', 'transfer_keluar', 'transfer_masuk',
               'transfer_batal', 'stok_masuk', 'penyesuaian')),
  ref_id     uuid,
  note       text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
create index stock_movements_branch_idx on public.stock_movements (branch_id, created_at desc);
create index stock_movements_product_idx on public.stock_movements (product_id, created_at desc);

create table public.doc_counters (
  key  text primary key,
  last integer not null
);

create table public.sales (
  id             uuid primary key default gen_random_uuid(),
  no             text not null unique,
  client_ref     uuid unique,              -- mencegah transaksi ganda saat koneksi putus-sambung
  branch_id      uuid not null references public.branches (id),
  cashier_id     uuid not null references public.profiles (id),
  subtotal       numeric(14, 2) not null,
  discount       numeric(14, 2) not null default 0,
  total          numeric(14, 2) not null,
  payment_method text not null check (payment_method in ('tunai', 'qris', 'transfer')),
  paid           numeric(14, 2) not null,
  change         numeric(14, 2) not null default 0,
  status         text not null default 'selesai' check (status in ('selesai', 'batal')),
  void_reason    text,
  voided_by      uuid references public.profiles (id),
  voided_at      timestamptz,
  created_at     timestamptz not null default now()
);
create index sales_branch_created_idx on public.sales (branch_id, created_at desc);

create table public.sale_items (
  id           bigint generated always as identity primary key,
  sale_id      uuid not null references public.sales (id) on delete cascade,
  product_id   uuid not null references public.products (id),
  product_name text not null,
  qty          integer not null check (qty > 0),
  price_tier   text not null check (price_tier in ('eceran', 'grosir')),
  unit_price   numeric(14, 2) not null,
  cost_price   numeric(14, 2) not null,     -- HPP saat transaksi; tidak di-grant ke klien
  line_total   numeric(14, 2) not null
);
create index sale_items_sale_idx on public.sale_items (sale_id);
create index sale_items_product_idx on public.sale_items (product_id);

create table public.stock_transfers (
  id          uuid primary key default gen_random_uuid(),
  no          text not null unique,
  from_branch uuid not null references public.branches (id),
  to_branch   uuid not null references public.branches (id),
  status      text not null default 'dikirim' check (status in ('dikirim', 'diterima', 'batal')),
  note        text,
  created_by  uuid not null references public.profiles (id),
  created_at  timestamptz not null default now(),
  closed_by   uuid references public.profiles (id),
  closed_at   timestamptz,
  constraint different_branches check (from_branch <> to_branch)
);

create table public.stock_transfer_items (
  transfer_id  uuid not null references public.stock_transfers (id) on delete cascade,
  product_id   uuid not null references public.products (id),
  product_name text not null,
  qty          integer not null check (qty > 0),
  primary key (transfer_id, product_id)
);

-- ---------------------------------------------------------------------
-- Fungsi bantu hak akses
-- ---------------------------------------------------------------------
create or replace function public.is_active_user() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and active);
$$;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and active and role = 'owner');
$$;

create or replace function public.my_branch() returns uuid
language sql stable security definer set search_path = public as $$
  select branch_id from profiles where id = auth.uid() and active;
$$;

create or replace function public.can_access_branch(p_branch uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_owner() or (public.is_active_user() and p_branch = public.my_branch());
$$;

create or replace function public.next_doc_no(p_prefix text, p_branch uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_code text;
  v_day  text := to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD');
  v_key  text;
  v_n    integer;
begin
  select code into v_code from branches where id = p_branch;
  v_key := p_prefix || '-' || v_code || '-' || v_day;
  insert into doc_counters (key, last) values (v_key, 1)
  on conflict (key) do update set last = doc_counters.last + 1
  returning last into v_n;
  return v_key || '-' || lpad(v_n::text, 4, '0');
end;
$$;

-- Ubah stok satu produk di satu cabang + catat mutasinya. Dipanggil hanya dari fungsi lain.
create or replace function public._move_stock(
  p_branch uuid, p_product uuid, p_delta integer, p_kind text, p_ref uuid, p_note text
) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_qty integer;
  v_name text;
begin
  insert into stock (branch_id, product_id, qty) values (p_branch, p_product, 0)
  on conflict do nothing;
  select qty into v_qty from stock where branch_id = p_branch and product_id = p_product for update;
  if v_qty + p_delta < 0 then
    select name into v_name from products where id = p_product;
    raise exception 'Stok % tidak cukup (tersedia %, diminta %)', v_name, v_qty, -p_delta
      using errcode = 'P0001';
  end if;
  update stock set qty = v_qty + p_delta, updated_at = now()
   where branch_id = p_branch and product_id = p_product;
  insert into stock_movements (branch_id, product_id, qty_change, qty_after, kind, ref_id, note, created_by)
  values (p_branch, p_product, p_delta, v_qty + p_delta, p_kind, p_ref, p_note, auth.uid());
  return v_qty + p_delta;
end;
$$;

-- ---------------------------------------------------------------------
-- RPC: penjualan
-- p_items: [{"product_id": "...", "qty": 2, "tier": "eceran" | "grosir" | null}]
-- tier null → otomatis grosir jika qty >= wholesale_min_qty.
-- Kasir tidak boleh memaksa harga grosir di bawah minimal qty; owner boleh.
-- ---------------------------------------------------------------------
create or replace function public.create_sale(
  p_branch uuid, p_items jsonb, p_discount numeric, p_method text, p_paid numeric, p_client_ref uuid
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_sale     sales;
  v_existing sales;
  v_item     jsonb;
  v_prod     products;
  v_cost     numeric;
  v_qty      integer;
  v_tier     text;
  v_price    numeric;
  v_subtotal numeric := 0;
  v_discount numeric := round(coalesce(p_discount, 0), 2);
  v_paid     numeric;
  v_seen     uuid[] := '{}';
begin
  if not public.can_access_branch(p_branch) then
    raise exception 'Anda tidak punya akses ke cabang ini' using errcode = '42501';
  end if;
  if p_method not in ('tunai', 'qris', 'transfer') then
    raise exception 'Metode bayar tidak dikenal';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Keranjang kosong';
  end if;

  if p_client_ref is not null then
    select * into v_existing from sales where client_ref = p_client_ref;
    if found then
      return jsonb_build_object('id', v_existing.id, 'no', v_existing.no, 'duplicate', true);
    end if;
  end if;

  insert into sales (no, client_ref, branch_id, cashier_id, subtotal, discount, total, payment_method, paid, change)
  values (public.next_doc_no('INV', p_branch), p_client_ref, p_branch, auth.uid(), 0, 0, 0, p_method, 0, 0)
  returning * into v_sale;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'qty')::integer;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Jumlah barang harus lebih dari 0';
    end if;
    select * into v_prod from products where id = (v_item ->> 'product_id')::uuid and active;
    if not found then
      raise exception 'Produk tidak ditemukan atau nonaktif';
    end if;
    if v_prod.id = any (v_seen) then
      raise exception 'Produk % muncul dua kali di keranjang', v_prod.name;
    end if;
    v_seen := v_seen || v_prod.id;

    v_tier := coalesce(nullif(v_item ->> 'tier', ''),
                       case when v_qty >= v_prod.wholesale_min_qty then 'grosir' else 'eceran' end);
    if v_tier not in ('eceran', 'grosir') then
      raise exception 'Jenis harga tidak dikenal';
    end if;
    if v_tier = 'grosir' and v_qty < v_prod.wholesale_min_qty and not public.is_owner() then
      raise exception 'Harga grosir % minimal % %', v_prod.name, v_prod.wholesale_min_qty, v_prod.unit;
    end if;
    v_price := case when v_tier = 'grosir' then v_prod.wholesale_price else v_prod.retail_price end;
    select coalesce((select cost_price from product_costs where product_id = v_prod.id), 0) into v_cost;

    perform public._move_stock(p_branch, v_prod.id, -v_qty, 'penjualan', v_sale.id, v_sale.no);

    insert into sale_items (sale_id, product_id, product_name, qty, price_tier, unit_price, cost_price, line_total)
    values (v_sale.id, v_prod.id, v_prod.name, v_qty, v_tier, v_price, v_cost, v_price * v_qty);
    v_subtotal := v_subtotal + v_price * v_qty;
  end loop;

  if v_discount < 0 or v_discount > v_subtotal then
    raise exception 'Diskon tidak valid';
  end if;
  v_paid := case when p_method = 'tunai' then coalesce(p_paid, v_subtotal - v_discount) else v_subtotal - v_discount end;
  if v_paid < v_subtotal - v_discount then
    raise exception 'Uang diterima kurang dari total';
  end if;

  update sales set subtotal = v_subtotal, discount = v_discount, total = v_subtotal - v_discount,
                   paid = v_paid, change = v_paid - (v_subtotal - v_discount)
   where id = v_sale.id;

  return jsonb_build_object('id', v_sale.id, 'no', v_sale.no, 'duplicate', false);
end;
$$;

create or replace function public.void_sale(p_sale uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_sale sales;
  v_it   sale_items;
begin
  if not public.is_owner() then
    raise exception 'Hanya owner yang boleh membatalkan transaksi' using errcode = '42501';
  end if;
  select * into v_sale from sales where id = p_sale for update;
  if not found then raise exception 'Transaksi tidak ditemukan'; end if;
  if v_sale.status = 'batal' then raise exception 'Transaksi sudah dibatalkan'; end if;
  for v_it in select * from sale_items where sale_id = p_sale loop
    perform public._move_stock(v_sale.branch_id, v_it.product_id, v_it.qty, 'batal_penjualan', p_sale, v_sale.no);
  end loop;
  update sales set status = 'batal', void_reason = nullif(trim(p_reason), ''), voided_by = auth.uid(), voided_at = now()
   where id = p_sale;
end;
$$;

-- ---------------------------------------------------------------------
-- RPC: stok
-- ---------------------------------------------------------------------
-- Stok masuk (pembelian dari supplier). p_cost opsional → HPP dihitung ulang rata-rata tertimbang
-- terhadap total stok semua cabang.
create or replace function public.stock_in(
  p_branch uuid, p_product uuid, p_qty integer, p_cost numeric, p_note text
) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_total integer;
  v_old   numeric;
  v_after integer;
begin
  if not public.is_owner() then
    raise exception 'Hanya owner yang boleh mencatat stok masuk' using errcode = '42501';
  end if;
  if p_qty is null or p_qty <= 0 then raise exception 'Jumlah harus lebih dari 0'; end if;
  if p_cost is not null then
    if p_cost < 0 then raise exception 'Harga modal tidak valid'; end if;
    select coalesce(sum(qty), 0) into v_total from stock where product_id = p_product;
    select cost_price into v_old from product_costs where product_id = p_product for update;
    insert into product_costs (product_id, cost_price, updated_at)
    values (p_product, p_cost, now())
    on conflict (product_id) do update
      set cost_price = round(((greatest(v_total, 0) * coalesce(v_old, 0)) + (p_qty * p_cost)) / (greatest(v_total, 0) + p_qty), 2),
          updated_at = now();
  end if;
  v_after := public._move_stock(p_branch, p_product, p_qty, 'stok_masuk', null, nullif(trim(p_note), ''));
  return v_after;
end;
$$;

-- Stok opname: set stok ke hasil hitung fisik.
create or replace function public.adjust_stock(
  p_branch uuid, p_product uuid, p_new_qty integer, p_note text
) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_qty integer;
begin
  if not public.is_owner() then
    raise exception 'Hanya owner yang boleh menyesuaikan stok' using errcode = '42501';
  end if;
  if p_new_qty is null or p_new_qty < 0 then raise exception 'Stok tidak boleh negatif'; end if;
  insert into stock (branch_id, product_id, qty) values (p_branch, p_product, 0) on conflict do nothing;
  select qty into v_qty from stock where branch_id = p_branch and product_id = p_product for update;
  if v_qty = p_new_qty then return v_qty; end if;
  return public._move_stock(p_branch, p_product, p_new_qty - v_qty, 'penyesuaian', null,
                            coalesce(nullif(trim(p_note), ''), 'Stok opname'));
end;
$$;

-- ---------------------------------------------------------------------
-- RPC: transfer stok antar cabang
-- Kirim  → stok asal langsung berkurang (barang dalam perjalanan).
-- Terima → stok tujuan bertambah. Batal → stok kembali ke asal.
-- ---------------------------------------------------------------------
create or replace function public.create_transfer(
  p_from uuid, p_to uuid, p_items jsonb, p_note text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_tr   stock_transfers;
  v_item jsonb;
  v_prod products;
  v_qty  integer;
begin
  if not public.can_access_branch(p_from) then
    raise exception 'Anda hanya bisa mengirim stok dari cabang Anda sendiri' using errcode = '42501';
  end if;
  if p_from = p_to then raise exception 'Cabang asal dan tujuan harus berbeda'; end if;
  if not exists (select 1 from branches where id = p_to) then raise exception 'Cabang tujuan tidak ditemukan'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Daftar barang kosong';
  end if;

  insert into stock_transfers (no, from_branch, to_branch, note, created_by)
  values (public.next_doc_no('TRF', p_from), p_from, p_to, nullif(trim(p_note), ''), auth.uid())
  returning * into v_tr;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'qty')::integer;
    if v_qty is null or v_qty <= 0 then raise exception 'Jumlah barang harus lebih dari 0'; end if;
    select * into v_prod from products where id = (v_item ->> 'product_id')::uuid;
    if not found then raise exception 'Produk tidak ditemukan'; end if;
    insert into stock_transfer_items (transfer_id, product_id, product_name, qty)
    values (v_tr.id, v_prod.id, v_prod.name, v_qty);
    perform public._move_stock(p_from, v_prod.id, -v_qty, 'transfer_keluar', v_tr.id, v_tr.no);
  end loop;

  return jsonb_build_object('id', v_tr.id, 'no', v_tr.no);
end;
$$;

create or replace function public.receive_transfer(p_transfer uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_tr stock_transfers;
  v_it stock_transfer_items;
begin
  select * into v_tr from stock_transfers where id = p_transfer for update;
  if not found then raise exception 'Transfer tidak ditemukan'; end if;
  if not public.can_access_branch(v_tr.to_branch) then
    raise exception 'Hanya cabang tujuan atau owner yang bisa menerima transfer' using errcode = '42501';
  end if;
  if v_tr.status <> 'dikirim' then raise exception 'Transfer sudah %', v_tr.status; end if;
  for v_it in select * from stock_transfer_items where transfer_id = p_transfer loop
    perform public._move_stock(v_tr.to_branch, v_it.product_id, v_it.qty, 'transfer_masuk', v_tr.id, v_tr.no);
  end loop;
  update stock_transfers set status = 'diterima', closed_by = auth.uid(), closed_at = now() where id = p_transfer;
end;
$$;

create or replace function public.cancel_transfer(p_transfer uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_tr stock_transfers;
  v_it stock_transfer_items;
begin
  select * into v_tr from stock_transfers where id = p_transfer for update;
  if not found then raise exception 'Transfer tidak ditemukan'; end if;
  if not public.can_access_branch(v_tr.from_branch) then
    raise exception 'Hanya cabang pengirim atau owner yang bisa membatalkan' using errcode = '42501';
  end if;
  if v_tr.status <> 'dikirim' then raise exception 'Transfer sudah %', v_tr.status; end if;
  for v_it in select * from stock_transfer_items where transfer_id = p_transfer loop
    perform public._move_stock(v_tr.from_branch, v_it.product_id, v_it.qty, 'transfer_batal', v_tr.id, v_tr.no);
  end loop;
  update stock_transfers set status = 'batal', closed_by = auth.uid(), closed_at = now() where id = p_transfer;
end;
$$;

-- ---------------------------------------------------------------------
-- RPC: laporan (owner)
-- Diskon per struk dialokasikan proporsional ke setiap baris.
-- ---------------------------------------------------------------------
create or replace function public.report_profit_by_product(
  p_from timestamptz, p_to timestamptz, p_branch uuid default null
) returns table (
  product_id uuid, sku text, product_name text, qty bigint, qty_grosir bigint,
  revenue numeric, cost numeric, profit numeric, margin numeric
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_owner() then
    raise exception 'Laporan laba hanya untuk owner' using errcode = '42501';
  end if;
  return query
  with lines as (
    select si.product_id, si.qty, si.price_tier,
           si.line_total * (1 - case when s.subtotal > 0 then s.discount / s.subtotal else 0 end) as net,
           si.cost_price * si.qty as hpp
      from sale_items si
      join sales s on s.id = si.sale_id
     where s.status = 'selesai'
       and s.created_at >= p_from and s.created_at < p_to
       and (p_branch is null or s.branch_id = p_branch)
  )
  select l.product_id, p.sku, p.name,
         sum(l.qty)::bigint,
         sum(case when l.price_tier = 'grosir' then l.qty else 0 end)::bigint,
         round(sum(l.net), 2),
         round(sum(l.hpp), 2),
         round(sum(l.net) - sum(l.hpp), 2),
         case when sum(l.net) > 0 then round((sum(l.net) - sum(l.hpp)) / sum(l.net) * 100, 1) else 0 end
    from lines l
    join products p on p.id = l.product_id
   group by l.product_id, p.sku, p.name
   order by 8 desc;
end;
$$;

create or replace function public.report_branch_summary(p_from timestamptz, p_to timestamptz)
returns table (
  branch_id uuid, branch_code text, branch_name text, transactions bigint,
  gross numeric, discount numeric, revenue numeric, cost numeric, profit numeric,
  tunai numeric, qris numeric, transfer numeric
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_owner() then
    raise exception 'Laporan hanya untuk owner' using errcode = '42501';
  end if;
  return query
  with s as (
    select * from sales where status = 'selesai' and created_at >= p_from and created_at < p_to
  ), c as (
    select si.sale_id, sum(si.cost_price * si.qty) as hpp from sale_items si join s on s.id = si.sale_id group by si.sale_id
  )
  select b.id, b.code, b.name,
         count(s.id),
         coalesce(sum(s.subtotal), 0), coalesce(sum(s.discount), 0), coalesce(sum(s.total), 0),
         coalesce(sum(c.hpp), 0), coalesce(sum(s.total), 0) - coalesce(sum(c.hpp), 0),
         coalesce(sum(s.total) filter (where s.payment_method = 'tunai'), 0),
         coalesce(sum(s.total) filter (where s.payment_method = 'qris'), 0),
         coalesce(sum(s.total) filter (where s.payment_method = 'transfer'), 0)
    from branches b
    left join s on s.branch_id = b.id
    left join c on c.sale_id = s.id
   group by b.id, b.code, b.name
   order by b.code;
end;
$$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.branches             enable row level security;
alter table public.profiles             enable row level security;
alter table public.products             enable row level security;
alter table public.product_costs        enable row level security;
alter table public.stock                enable row level security;
alter table public.stock_movements      enable row level security;
alter table public.doc_counters         enable row level security;
alter table public.sales                enable row level security;
alter table public.sale_items           enable row level security;
alter table public.stock_transfers      enable row level security;
alter table public.stock_transfer_items enable row level security;

create policy branches_read  on public.branches for select to authenticated using (public.is_active_user());
create policy branches_write on public.branches for all    to authenticated using (public.is_owner()) with check (public.is_owner());

create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_owner());
create policy profiles_owner_write on public.profiles for update to authenticated
  using (public.is_owner()) with check (public.is_owner());

create policy products_read  on public.products for select to authenticated using (public.is_active_user());
create policy products_write on public.products for all    to authenticated using (public.is_owner()) with check (public.is_owner());

create policy product_costs_owner on public.product_costs for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

-- Semua karyawan aktif boleh melihat stok semua cabang (berguna untuk transfer).
create policy stock_read on public.stock for select to authenticated using (public.is_active_user());

create policy movements_read on public.stock_movements for select to authenticated
  using (public.can_access_branch(branch_id));

create policy sales_read on public.sales for select to authenticated
  using (public.can_access_branch(branch_id));

create policy sale_items_read on public.sale_items for select to authenticated
  using (exists (select 1 from public.sales s where s.id = sale_id and public.can_access_branch(s.branch_id)));

create policy transfers_read on public.stock_transfers for select to authenticated
  using (public.can_access_branch(from_branch) or public.can_access_branch(to_branch));

create policy transfer_items_read on public.stock_transfer_items for select to authenticated
  using (exists (select 1 from public.stock_transfers t where t.id = transfer_id
                 and (public.can_access_branch(t.from_branch) or public.can_access_branch(t.to_branch))));

-- ---------------------------------------------------------------------
-- Hak akses (grant). Anon tidak boleh apa pun.
-- ---------------------------------------------------------------------
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

grant select on public.branches, public.profiles, public.products, public.stock,
                public.stock_movements, public.sales, public.stock_transfers,
                public.stock_transfer_items to authenticated;
grant insert, update, delete on public.branches, public.products to authenticated;
grant update (full_name, role, branch_id, active) on public.profiles to authenticated;
grant select, insert, update, delete on public.product_costs to authenticated;
-- cost_price sengaja tidak di-grant.
grant select (id, sale_id, product_id, product_name, qty, price_tier, unit_price, line_total)
  on public.sale_items to authenticated;

grant execute on function
  public.is_active_user(), public.is_owner(), public.my_branch(), public.can_access_branch(uuid),
  public.create_sale(uuid, jsonb, numeric, text, numeric, uuid),
  public.void_sale(uuid, text),
  public.stock_in(uuid, uuid, integer, numeric, text),
  public.adjust_stock(uuid, uuid, integer, text),
  public.create_transfer(uuid, uuid, jsonb, text),
  public.receive_transfer(uuid),
  public.cancel_transfer(uuid),
  public.report_profit_by_product(timestamptz, timestamptz, uuid),
  public.report_branch_summary(timestamptz, timestamptz)
to authenticated;

-- Fungsi baru di masa depan tidak otomatis bisa dieksekusi anon.
alter default privileges in schema public revoke execute on functions from public, anon;

-- ---------------------------------------------------------------------
-- Data awal: dua cabang
-- ---------------------------------------------------------------------
insert into public.branches (code, name, address) values
  ('ACH', 'Cabang Aceh', 'Banda Aceh'),
  ('JKT', 'Cabang Jakarta', 'Jakarta');
