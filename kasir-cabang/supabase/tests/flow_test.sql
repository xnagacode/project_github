-- Uji alur utama + RLS. Jalankan setelah auth_stub.sql dan migrasi.
\set ON_ERROR_STOP 1
insert into auth.users values
 ('00000000-0000-0000-0000-00000000000a','owner@x'),
 ('00000000-0000-0000-0000-00000000000b','aceh@x'),
 ('00000000-0000-0000-0000-00000000000c','jkt@x');
insert into profiles (id, full_name, username, role, branch_id) values
 ('00000000-0000-0000-0000-00000000000a','Owner','owner','owner',null),
 ('00000000-0000-0000-0000-00000000000b','Kasir Aceh','aceh','kasir',(select id from branches where code='ACH')),
 ('00000000-0000-0000-0000-00000000000c','Kasir Jkt','jkt','kasir',(select id from branches where code='JKT'));

create function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, false); $$;

-- ===== owner: buat produk & stok
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into products (id, sku, barcode, name, retail_price, wholesale_price, wholesale_min_qty)
values ('11111111-1111-1111-1111-111111111111','P1','899000000001','Pomade Oil 100g',55000,45000,6);
insert into product_costs values ('11111111-1111-1111-1111-111111111111',30000);
select stock_in((select id from branches where code='ACH'),'11111111-1111-1111-1111-111111111111',20,null,'awal') as aceh_stock;
select stock_in((select id from branches where code='ACH'),'11111111-1111-1111-1111-111111111111',10,36000,'beli') as aceh_stock2;
select cost_price as avg_cost_expect_32000 from product_costs;

-- ===== kasir aceh
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select count(*) as kasir_sees_costs_expect_0 from product_costs;
do $$ begin
  perform 1 from sale_items limit 1;  -- ok
  begin perform cost_price from sale_items limit 1; raise exception 'BOCOR cost_price';
  exception when insufficient_privilege then raise notice 'OK: cost_price tertutup'; end;
  begin perform stock_in((select id from branches where code='ACH'),'11111111-1111-1111-1111-111111111111',1,null,null); raise exception 'kasir bisa stock_in';
  exception when insufficient_privilege then raise notice 'OK: kasir tidak bisa stok masuk'; end;
  begin perform create_sale((select id from branches where code='JKT'),'[{"product_id":"11111111-1111-1111-1111-111111111111","qty":1}]',0,'tunai',null,null); raise exception 'kasir jual di cabang lain';
  exception when insufficient_privilege then raise notice 'OK: kasir tidak bisa jual di cabang lain'; end;
  begin perform create_sale((select id from branches where code='ACH'),'[{"product_id":"11111111-1111-1111-1111-111111111111","qty":2,"tier":"grosir"}]',0,'tunai',null,null); raise exception 'grosir dipaksa';
  exception when raise_exception then raise notice 'OK: grosir di bawah minimal ditolak: %', sqlerrm; end;
  begin perform create_sale((select id from branches where code='ACH'),'[{"product_id":"11111111-1111-1111-1111-111111111111","qty":99}]',0,'tunai',null,null); raise exception 'stok minus';
  exception when raise_exception then raise notice 'OK: %', sqlerrm; end;
end $$;
select create_sale((select id from branches where code='ACH'),'[{"product_id":"11111111-1111-1111-1111-111111111111","qty":2}]',10000,'tunai',200000,'22222222-2222-2222-2222-222222222222') as sale1;
select create_sale((select id from branches where code='ACH'),'[{"product_id":"11111111-1111-1111-1111-111111111111","qty":2}]',10000,'tunai',200000,'22222222-2222-2222-2222-222222222222') as sale1_retry_duplicate;
select create_sale((select id from branches where code='ACH'),'[{"product_id":"11111111-1111-1111-1111-111111111111","qty":6}]',0,'qris',null,null) as sale2_auto_grosir;
select no, subtotal, discount, total, paid, change from sales order by created_at;
select product_name, qty, price_tier, unit_price, line_total from sale_items order by id;
select create_transfer((select id from branches where code='ACH'),(select id from branches where code='JKT'),'[{"product_id":"11111111-1111-1111-1111-111111111111","qty":5}]','kirim') as trf;

-- ===== kasir jakarta
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select count(*) as jkt_sees_aceh_sales_expect_0 from sales;
select no, status from stock_transfers;
select receive_transfer((select id from stock_transfers limit 1));
select b.code, s.qty from stock s join branches b on b.id=s.branch_id order by 1;

-- ===== owner: laporan + void
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select * from report_profit_by_product(now()-interval '1 day', now()+interval '1 day', null);
select branch_code, transactions, revenue, cost, profit, tunai, qris from report_branch_summary(now()-interval '1 day', now()+interval '1 day');
select void_sale((select id from sales where payment_method='qris'),'salah input');
select b.code, s.qty from stock s join branches b on b.id=s.branch_id order by 1;
select kind, qty_change, qty_after from stock_movements order by id;

-- ===== anon tidak bisa apa-apa
reset role; set role anon;
do $$ begin
  begin perform 1 from products; raise exception 'anon baca produk';
  exception when insufficient_privilege then raise notice 'OK: anon ditolak'; end;
end $$;
