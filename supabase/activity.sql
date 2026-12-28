-- Run after guest-replies.sql. Only signed-in admins have read positions.
begin;
create table if not exists comment_private.read_positions (
  user_id uuid not null references public.admins(user_id) on delete cascade,
  thread text not null,
  last_id bigint not null,
  primary key(user_id,thread)
);
alter table comment_private.read_positions enable row level security;
revoke all on comment_private.read_positions from public,anon,authenticated;

-- Start with existing entries read. The guest row also prevents a repeat
-- installation from acknowledging comments posted since the first run.
insert into comment_private.read_positions(user_id,thread,last_id)
select a.user_id,t.thread,t.last_id
from public.admins a cross join (
  select thread,max(id) as last_id from public.post_comments group by thread
  union all select 'guest',coalesce(max(id),0) from public.guestbook
) t
where not exists (select from comment_private.read_positions r where r.user_id=a.user_id)
on conflict do nothing;

create or replace function comment_private.admin_activity(p_thread text,p_through bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  unread jsonb;
begin
  if viewer is null or not public.is_admin() then
    raise insufficient_privilege using message='admin only';
  end if;
  -- Only acknowledge an ID actually returned to the reader. A late response
  -- on a second device cannot move the position backwards or mark newer rows.
  if p_through is not null and (
    (p_thread='guest' and exists(select from public.guestbook where id=p_through))
    or (p_thread like 'guest:%' and exists(select from public.guest_replies
        where id=p_through and not is_owner and 'guest:'||entry_id=p_thread))
    or (p_thread<>'guest' and exists(select from public.post_comments
        where thread=p_thread and id=p_through) and public.comments_open(p_thread))
  ) then
    insert into comment_private.read_positions as r(user_id,thread,last_id)
    values(viewer,p_thread,p_through)
    on conflict (user_id,thread) do update set last_id=excluded.last_id
    where r.last_id<excluded.last_id;
  end if;
  select coalesce(jsonb_object_agg(t.thread,t.last_id),'{}'::jsonb) into unread
  from (
    select thread,max(id) as last_id from public.post_comments group by thread
    union all select 'guest',max(id) from public.guestbook
    union all select 'guest:'||entry_id,max(id) from public.guest_replies where not is_owner group by entry_id
  ) t
  left join comment_private.read_positions r on r.user_id=viewer and r.thread=t.thread
  where t.last_id>coalesce(r.last_id,0)
    and (t.thread='guest' or t.thread like 'guest:%' or public.comments_open(t.thread));
  return unread;
end $$;

create or replace function public.admin_activity(p_thread text default null,p_through bigint default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select comment_private.admin_activity(p_thread,p_through);
$$;
revoke all on function comment_private.admin_activity(text,bigint),public.admin_activity(text,bigint)
  from public,anon,authenticated;
grant execute on function comment_private.admin_activity(text,bigint),public.admin_activity(text,bigint)
  to authenticated;
notify pgrst, 'reload schema';
commit;
