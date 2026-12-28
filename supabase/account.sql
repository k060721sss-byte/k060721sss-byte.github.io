-- 5분만 계정 기록 저장 (Supabase → SQL Editor에 통째로 붙여넣고 Run). 여러 번 실행해도 안전.
-- 게임 랭킹과 같은 Supabase 프로젝트를 쓴다. 로그인은 Supabase Auth(구글), 화면 쪽 코드는 account.js.
-- 표는 아무도 직접 못 건드리고, 로그인한 사람이 아래 함수로 자기 것만 읽고 쓴다.

create table if not exists public.account_saves (
  user_id    uuid not null references auth.users (id) on delete cascade,   -- 계정을 지우면 기록도 같이 지워짐
  game       text not null,
  data       jsonb not null,
  ver        int  not null default 1,          -- 저장할 때마다 +1. 다른 기기가 먼저 저장했는지 알아내는 데 씀
  updated_at timestamptz not null default now(),
  primary key (user_id, game)
);
alter table public.account_saves enable row level security;   -- 정책 없음 = 직접 접근 전부 막힘
revoke all on public.account_saves from anon, authenticated;

-- 내 기록 전부: { "dont-push": { "ver": 3, "data": {...} }, ... }
create or replace function public.account_load()
returns json language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(json_object_agg(game, json_build_object('ver', ver, 'data', data)), '{}'::json)
  from account_saves where user_id = auth.uid();
$$;

-- 위와 같지만, 이미 갖고 있는 버전(p_known = { "dont-push": 3, ... })과 같은 게임은 data 없이 ver만 돌려준다. 화면은 이걸 쓴다
create or replace function public.account_pull(p_known jsonb default '{}')
returns json language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(json_object_agg(game, case when p_known ->> game = ver::text then json_build_object('ver', ver)
                                             else json_build_object('ver', ver, 'data', data) end), '{}'::json)
  from account_saves where user_id = auth.uid();
$$;

-- 한 게임 저장. p_ver = 내가 마지막으로 본 버전(처음이면 0). 그사이 다른 기기가 저장했으면 그 기록을 돌려주고 저장하지 않음
create or replace function public.account_save(p_game text, p_data jsonb, p_ver int)
returns json language plpgsql security definer set search_path = public, pg_temp as $$
declare
  me uuid := auth.uid();
  r account_saves%rowtype;
begin
  if me is null then return json_build_object('ok', false, 'err', 'login'); end if;
  if p_game is null or p_game not in ('dont-push', 'balloon-push', 'draw-roll', 'office-survival', 'table-village', 'draw-korea', 'what-if-wars', 'robot-escape')
     or p_data is null or jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 300000 then
    return json_build_object('ok', false, 'err', 'bad');
  end if;

  update account_saves set data = p_data, ver = ver + 1, updated_at = now()
    where user_id = me and game = p_game and ver = p_ver returning * into r;
  if found then return json_build_object('ok', true, 'ver', r.ver); end if;

  insert into account_saves (user_id, game, data) values (me, p_game, p_data)
    on conflict (user_id, game) do nothing returning * into r;
  if found then return json_build_object('ok', true, 'ver', r.ver); end if;

  select * into r from account_saves where user_id = me and game = p_game;
  return json_build_object('ok', false, 'err', 'old', 'ver', r.ver, 'data', r.data);
end $$;

-- 계정 삭제: 로그인 정보와 저장한 기록을 모두 지움 (랭킹에 올린 별명과 기록은 랭킹 표에 따로 남음)
create or replace function public.account_delete()
returns json language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then return json_build_object('ok', false, 'err', 'login'); end if;
  delete from auth.users where id = auth.uid();
  return json_build_object('ok', true);
end $$;

revoke all on function public.account_load() from public, anon, authenticated;
revoke all on function public.account_pull(jsonb) from public, anon, authenticated;
revoke all on function public.account_save(text, jsonb, int) from public, anon, authenticated;
revoke all on function public.account_delete() from public, anon, authenticated;
grant execute on function public.account_load() to authenticated;
grant execute on function public.account_pull(jsonb) to authenticated;
grant execute on function public.account_save(text, jsonb, int) to authenticated;
grant execute on function public.account_delete() to authenticated;
