-- 로그인 없이 저장하는 것들의 횟수·용량 제한 (Supabase SQL Editor에 통째로 붙여넣고 Run, 여러 번 돌려도 됨)
-- 누가 가짜 기록을 쏟아부어 서버 용량을 채우면 모든 게임의 랭킹과 로그인 기록 저장이 같이 멈추므로 막는다.
-- 대상: 탁자위의 마을(tables), 누르지 마시오(dontpush_board), 풍선(balloon_board), 하겠습니다(runs)
-- 한 인터넷(학교·통신사)을 여럿이 같이 쓰므로 넉넉하게 잡았다. 걸리면 429가 나가고, 게임들은 저장 실패로 보고 나중에 다시 올린다.
-- 이 표들을 새로 만들거나 이름을 바꾸면 여기도 같이 고칠 것.

create table if not exists public.anon_quota (
  k text not null,             -- 무엇:누구 (누구 = IP를 소금 쳐서 섞은 값, 원래 IP는 남기지 않음. all = 전체)
  t timestamptz not null,      -- 시간 칸의 시작
  n bigint not null default 0,
  primary key (k, t)
);
alter table public.anon_quota enable row level security;
revoke all on public.anon_quota from public, anon, authenticated;

create table if not exists public.anon_salt (id boolean primary key default true check (id), salt text not null default gen_random_uuid()::text);
alter table public.anon_salt enable row level security;
revoke all on public.anon_salt from public, anon, authenticated;
insert into public.anon_salt default values on conflict do nothing;

-- p_secs초 동안 p_max까지만. 넘으면 429 (되돌려지므로 센 값은 p_max를 넘지 않는다)
create or replace function public.anon_use(p_k text, p_secs int, p_add bigint, p_max bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  insert into public.anon_quota as q (k, t, n) values (p_k, to_timestamp(floor(extract(epoch from now()) / p_secs) * p_secs), p_add)
    on conflict (k, t) do update set n = q.n + excluded.n returning n into v;
  if v > p_max then raise exception 'too many' using errcode = 'PT429'; end if;
end $$;

create or replace function public.anon_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  ip text := h->>'cf-connecting-ip';   -- Cloudflare가 붙이는 값이라 보내는 사람이 꾸밀 수 없다 (x-forwarded-for는 꾸밀 수 있음)
  who text;
  grow bigint;
  mb bigint;
begin
  if h is null then return new; end if;  -- SQL Editor 등 관리자가 직접 고칠 때
  if ip is not null then
    begin
      if family(ip::inet) = 6 then ip := network(set_masklen(ip::inet, 64))::text; end if;  -- IPv6는 한 집이 /64를 통째로 받는다
      select md5(s.salt || ip) into who from public.anon_salt s;
    exception when invalid_text_representation then who := null;
    end;
  end if;

  if tg_op = 'INSERT' then  -- 마지막 안전장치 (무료 용량 500MB): 새 마을은 350MB, 새 랭킹은 430MB부터 받지 않는다
    mb := pg_database_size(current_database()) / 1048576;
    if mb > (case when tg_table_name = 'tables' then 350 else 430 end) then raise exception 'full' using errcode = 'PT429'; end if;
  end if;

  if tg_table_name = 'tables' then
    grow := octet_length(new.data) + coalesce(octet_length(new.thumb), 0);
    if tg_op = 'UPDATE' then grow := greatest(grow - octet_length(old.data) - coalesce(octet_length(old.thumb), 0), 0); end if;
    if who is not null then
      perform public.anon_use('village:' || who, 3600, 1, 3000);           -- 저장 횟수: 한 사람은 5분에 한 번
      perform public.anon_use('village_b:' || who, 86400, grow, 20000000); -- 하루에 늘린 용량 20MB (마을 하나는 6만 바이트 안팎)
    end if;
    if grow > 0 then perform public.anon_use('village_b:all', 86400, grow, 150000000); end if;
  else
    if tg_table_name = 'dontpush_board' then
      if cardinality(new.found_ids) > 300 or octet_length(array_to_string(new.found_ids, ',')) > 4000 then
        raise exception 'bad ids' using errcode = 'PT400';
      end if;
    end if;
    if tg_op = 'INSERT' then
      if who is not null then perform public.anon_use(tg_table_name || ':' || who, 3600, 1, 300); end if;
      perform public.anon_use(tg_table_name || ':all', 86400, 1, 20000);
    end if;
  end if;

  if random() < .02 then
    delete from public.anon_quota q using (select k, t from public.anon_quota where t < now() - interval '2 days' limit 500 for update skip locked) o where q.k = o.k and q.t = o.t;
  end if;
  return new;
end $$;
revoke all on function public.anon_use(text, int, bigint, bigint), public.anon_limit() from public, anon, authenticated;

create or replace trigger anon_limit before insert or update of data on public.tables for each row execute function public.anon_limit();
create or replace trigger anon_limit before insert or update of found_ids on public.dontpush_board for each row execute function public.anon_limit();
create or replace trigger anon_limit before insert on public.balloon_board for each row execute function public.anon_limit();
create or replace trigger anon_limit before insert on public.runs for each row execute function public.anon_limit();
