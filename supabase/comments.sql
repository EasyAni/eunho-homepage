-- Run once after schema.sql. Existing posts stay closed until their owner opts in.
begin;
alter table public.posts add column if not exists comments_enabled boolean not null default false;
grant insert(comments_enabled), update(comments_enabled) on public.posts to authenticated;

create table if not exists public.post_comments (
  id bigint generated always as identity primary key,
  thread text not null check (length(thread) between 1 and 64),
  name text not null default ('Guest' || (1000 + floor(random()*9000))::int),
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);
create index if not exists post_comments_thread_idx on public.post_comments(thread,id desc);
create index if not exists post_comments_time_idx on public.post_comments(created_at);
alter table public.post_comments enable row level security;
revoke all on public.post_comments from public, anon, authenticated;

-- Resolve against the published article, never the visitor's or editor's local state.
create or replace function public.comments_open(p_thread text) returns boolean
language plpgsql stable security invoker set search_path = '' as $$
declare
  settings jsonb;
  category text := split_part(p_thread, ':', 1);
begin
  if p_thread ~ '^journal:[0-9]{1,19}$' then
    return exists(select 1 from public.posts p where p.comments_enabled and p.id::text=substr(p_thread,9));
  end if;
  select s.data->'settings' into settings from public.site s where s.id=1;
  if p_thread='journal:intro' then
    return coalesce((settings->>'journal-intro')::jsonb @> '{"comments_enabled":true}',false);
  end if;
  if p_thread ~ '^(games|comics):[a-f0-9-]{36}$' then
    return exists(
      select from jsonb_array_elements((settings->>'archive-v1')::jsonb->category) r
      where r @> '{"comments_enabled":true}' and r->>'comment_id'=split_part(p_thread,':',2)
    );
  end if;
  return false;
end $$;

create or replace function public.read_comments(p_thread text, p_before bigint default null, p_count_only boolean default false)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  rows_json jsonb;
begin
  if not public.comments_open(p_thread) then return null; end if;
  if not p_count_only then
    select jsonb_agg(t order by t.id desc) into rows_json from (
      select id, name, body, created_at from public.post_comments
      where thread=p_thread and (p_before is null or id<p_before)
      order by id desc limit 10
    ) t;
  end if;
  return jsonb_build_object('total',(select count(*) from public.post_comments where thread=p_thread),
                            'items',coalesce(rows_json,'[]'::jsonb));
end $$;

create or replace function public.add_comment(p_thread text, p_text text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  msg text := regexp_replace(p_text,'^[[:space:]]+|[[:space:]]+$','','g');
begin
  if msg is null or char_length(msg) not between 1 and 300 or msg ~* '(https?://|www[.])' then
    raise sqlstate 'PT400' using message='invalid comment';
  end if;
  if not public.comments_open(p_thread) then raise sqlstate 'PT403' using message='closed'; end if;
  -- No visitor identifier. Serialize rate and duplicate checks for concurrent sends.
  perform pg_advisory_xact_lock(hashtext('post_comments'));
  if (select count(*) from public.post_comments where created_at>now()-interval '1 minute')>=12
    or (select count(*) from public.post_comments where thread=p_thread and created_at>now()-interval '1 minute')>=6
    or exists(select from public.post_comments where thread=p_thread and created_at>now()-interval '2 minutes'
              and lower(body)=lower(msg)) then
    raise sqlstate 'PT429' using message='duplicate or rate limit';
  end if;
  insert into public.post_comments(thread,body) values(p_thread,msg);
end $$;

create or replace function public.delete_comment(p_thread text, p_id bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if public.is_admin() is not true then raise sqlstate 'PT403' using message='admin only'; end if;
  delete from public.post_comments where id=p_id and thread=p_thread;
  return found;
end $$;

revoke all on function public.comments_open(text), public.read_comments(text,bigint,boolean),
  public.add_comment(text,text), public.delete_comment(text,bigint) from public, anon, authenticated;
grant execute on function public.read_comments(text,bigint,boolean), public.add_comment(text,text) to anon, authenticated;
grant execute on function public.delete_comment(text,bigint) to authenticated;
notify pgrst, 'reload schema';
commit;
