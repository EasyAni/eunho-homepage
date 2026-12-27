-- Supabase SQL Editor 에서 전체를 한 번 실행하세요. 다시 실행해도 데이터는 유지됩니다.
begin;

create table if not exists public.admins(
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table if not exists public.site(
  id int primary key check (id = 1),
  version int not null default 0,
  data jsonb not null default '{}'
);
insert into public.site(id) values (1) on conflict do nothing;
create table if not exists public.posts(
  id bigint generated always as identity primary key,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  body text not null check (char_length(btrim(body)) between 1 and 20000),
  created_at timestamptz not null default now()
);
create table if not exists public.guestbook(
  id bigint generated always as identity primary key,
  name text not null check (char_length(btrim(name)) between 1 and 25),
  text text not null check (char_length(btrim(text)) between 1 and 400),
  created_at timestamptz not null default now()
);
alter table public.guestbook add column if not exists drawing text
 check (drawing is null or (
  length(drawing) between 64 and 174764
  and drawing like 'iVBORw0KGgoAAAANSUhEUgAAAZAAAAGQ%'
  and octet_length(decode(drawing, 'base64')) <= 131072
 ));
create table if not exists public.visits(
  day date primary key,
  count int not null default 0
);

alter table public.admins enable row level security;
alter table public.site enable row level security;
alter table public.posts enable row level security;
alter table public.guestbook enable row level security;
alter table public.visits enable row level security;

revoke all on public.admins, public.site, public.posts, public.guestbook, public.visits from anon, authenticated;
grant select on public.site, public.posts, public.guestbook, public.visits to anon, authenticated;
grant insert (name, text, drawing) on public.guestbook to anon, authenticated;
grant delete on public.guestbook to authenticated;
grant update (version, data) on public.site to authenticated;
grant insert (title, body), update (title, body), delete on public.posts to authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists(select 1 from public.admins where user_id = auth.uid()) $$;

drop policy if exists "read" on public.site;
drop policy if exists "admin update" on public.site;
create policy "read" on public.site for select using (true);
create policy "admin update" on public.site for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "read" on public.posts;
drop policy if exists "admin write" on public.posts;
create policy "read" on public.posts for select using (true);
create policy "admin write" on public.posts for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "read" on public.guestbook;
drop policy if exists "sign" on public.guestbook;
drop policy if exists "admin delete" on public.guestbook;
create policy "read" on public.guestbook for select using (true);
create policy "sign" on public.guestbook for insert with check (true);
create policy "admin delete" on public.guestbook for delete to authenticated using (public.is_admin());

drop policy if exists "read" on public.visits;
create policy "read" on public.visits for select using (true);

-- 도배 방지용 IP. 아무도 읽을 수 없고, 1시간이 지난 기록은 다음 댓글 때 지운다
create table if not exists public.guestbook_ips(
  ip inet not null,
  created_at timestamptz not null default now()
);
alter table public.guestbook_ips enable row level security;
revoke all on public.guestbook_ips from anon, authenticated;

-- 같은 IP 는 1시간에 4개, 전체 합산 1분에 10개까지
-- shortcut: IP 를 바꿔 가며 쓰는 스팸은 전체 제한만 걸린다, 계속되면 CAPTCHA 를 추가
create or replace function public.guestbook_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  headers json := nullif(current_setting('request.headers', true), '')::json;
  client inet := nullif(btrim(coalesce(headers->>'cf-connecting-ip', split_part(headers->>'x-forwarded-for', ',', 1))), '')::inet;
begin
  -- 동시에 여러 개를 보내 개수 확인을 피하지 못하게 한 줄로 세운다
  perform pg_advisory_xact_lock(hashtext('guestbook'));
  if (select count(*) from public.guestbook where created_at > now() - interval '1 minute') >= 10 then
    raise sqlstate 'PT429' using message = 'too many entries, try again later';
  end if;
  if client is not null then
    -- IPv6 는 한 회선이 주소를 무수히 가지므로 /64 로 묶는다
    if family(client) = 6 then client := network(set_masklen(client, 64)); end if;
    delete from public.guestbook_ips where created_at <= now() - interval '1 hour';
    if (select count(*) from public.guestbook_ips where ip = client) >= 4 then
      raise sqlstate 'PT429' using message = 'too many entries from this address, try again later';
    end if;
    insert into public.guestbook_ips(ip) values (client);
  end if;
  return new;
end $$;
create or replace trigger guestbook_limit before insert on public.guestbook
  for each row execute function public.guestbook_limit();

create or replace function public.visit(is_new boolean) returns int
language sql security definer set search_path = '' as $$
  insert into public.visits as v(day, count) values ((now() at time zone 'Asia/Seoul')::date, is_new::int)
  on conflict (day) do update set count = v.count + excluded.count
  returning count
$$;

revoke all on function public.is_admin(), public.visit(boolean), public.guestbook_limit() from public, anon, authenticated;
grant execute on function public.is_admin(), public.visit(boolean) to anon, authenticated;

create or replace function public.visit_total() returns bigint
language sql stable security definer set search_path = '' as $
  select coalesce(sum(v.count), 0) from public.visits v
$;
revoke all on function public.visit_total() from public;
grant execute on function public.visit_total() to anon, authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 20971520, array['image/png','image/jpeg','image/webp','image/gif','video/mp4'])
on conflict (id) do nothing;
drop policy if exists "media admin" on storage.objects;
create policy "media admin" on storage.objects for all to authenticated
  using (bucket_id = 'media' and public.is_admin()) with check (bucket_id = 'media' and public.is_admin());

commit;
