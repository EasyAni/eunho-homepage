-- Run after guest-owners.sql and before activity.sql.
begin;
create table if not exists public.guest_replies (
  id bigint generated always as identity primary key,
  entry_id bigint not null references public.guestbook(id) on delete cascade,
  is_owner boolean not null,
  drawing text,
  body text not null constraint guest_replies_body_check check (char_length(body)<=400 and (body<>'' or drawing is not null)),
  created_at timestamptz not null default now()
);
-- Replace the original owner-only drawing check, keeping its PNG limits.
alter table public.guest_replies
  drop constraint if exists guest_replies_check,
  add constraint guest_replies_check check (drawing is null or (
    length(drawing) between 64 and 174764
    and drawing like 'iVBORw0KGgoAAAANSUhEUgAAAZAAAAGQ%'
    and octet_length(decode(drawing,'base64')) <= 131072
  ));
create index if not exists guest_replies_entry_idx on public.guest_replies(entry_id,id desc);
alter table public.guest_replies enable row level security;
revoke all on public.guest_replies from public,anon,authenticated;
grant select on public.guest_replies to anon,authenticated;
drop policy if exists "read replies" on public.guest_replies;
create policy "read replies" on public.guest_replies for select to anon,authenticated using (true);

-- Only called by the private write functions. False means the original guest.
-- The client cannot supply a display name or an owner flag.
create or replace function comment_private.reply_as_owner(p_entry bigint,p_token text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is not null and public.is_admin() then return true; end if;
  if p_token is not null and p_token ~ '^[0-9a-f]{64}$' then
    if exists(select from comment_private.guest_keys
              where entry_id=p_entry and delete_hash=sha256(decode(p_token,'hex'))) then
      return false;
    end if;
  end if;
  raise insufficient_privilege using message='original author or admin only';
end $$;
revoke all on function comment_private.reply_as_owner(bigint,text) from public,anon,authenticated;

create or replace function comment_private.add_guest_reply(p_entry bigint,p_text text,p_token text,p_drawing text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  owner_reply boolean := comment_private.reply_as_owner(p_entry,p_token);
  msg text := regexp_replace(p_text,'^[[:space:]]+|[[:space:]]+$','','g');
  new_id bigint;
begin
  if msg is null or char_length(msg)>400 or (msg='' and p_drawing is null) then
    raise sqlstate 'PT400' using message='invalid reply';
  end if;
  -- Serialize duplicate and rate checks for this entry without tracking visitors.
  perform 1 from public.guestbook where id=p_entry for update;
  if not found then raise sqlstate 'PT404' using message='entry removed'; end if;
  if (select count(*) from public.guest_replies where entry_id=p_entry and is_owner=owner_reply
      and created_at>now()-interval '1 minute')>=6
    or exists(select from public.guest_replies where entry_id=p_entry and is_owner=owner_reply
      and created_at>now()-interval '2 minutes' and body=msg and drawing is not distinct from p_drawing) then
    raise sqlstate 'PT429' using message='duplicate or rate limit';
  end if;
  insert into public.guest_replies(entry_id,is_owner,body,drawing) values(p_entry,owner_reply,msg,p_drawing)
    returning id into new_id;
  return new_id;
end $$;
create or replace function public.add_guest_reply(p_entry bigint,p_text text,p_token text default null,p_drawing text default null)
returns bigint language sql security invoker set search_path = '' as $$
  select comment_private.add_guest_reply(p_entry,p_text,p_token,p_drawing);
$$;

create or replace function comment_private.delete_guest_reply(p_entry bigint,p_id bigint,p_token text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  admin_user boolean := comment_private.reply_as_owner(p_entry,p_token);
begin
  delete from public.guest_replies where entry_id=p_entry and id=p_id and (admin_user or not is_owner);
  return found;
end $$;
create or replace function public.delete_guest_reply(p_entry bigint,p_id bigint,p_token text default null)
returns boolean language sql security invoker set search_path = '' as $$
  select comment_private.delete_guest_reply(p_entry,p_id,p_token);
$$;
revoke all on function comment_private.add_guest_reply(bigint,text,text,text),comment_private.delete_guest_reply(bigint,bigint,text),
  public.add_guest_reply(bigint,text,text,text),public.delete_guest_reply(bigint,bigint,text) from public,anon,authenticated;
grant execute on function comment_private.add_guest_reply(bigint,text,text,text),comment_private.delete_guest_reply(bigint,bigint,text),
  public.add_guest_reply(bigint,text,text,text),public.delete_guest_reply(bigint,bigint,text) to anon,authenticated;
notify pgrst, 'reload schema';
commit;
