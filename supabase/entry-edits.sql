-- Run after comments.sql, guest-owners.sql and guest-replies.sql.
begin;
alter table public.guestbook add column if not exists edited_at timestamptz;
alter table public.guest_replies add column if not exists edited_at timestamptz;

-- A signed-in admin can edit admin entries only. Visitors and older entries
-- use the same per-entry proof as deletion. No direct UPDATE grant is needed.
-- p_drawing: NULL keeps the picture, '' removes it, otherwise replace it.
create or replace function comment_private.edit_own_entry(
  p_kind text,p_id bigint,p_text text,p_name text,p_token text,p_thread text,
  p_entry bigint,p_drawing text,p_previous timestamptz
) returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  admin_entry boolean;
  expected bytea;
  previous timestamptz;
  msg text := regexp_replace(p_text,'^[[:space:]]+|[[:space:]]+$','','g');
  nick text := regexp_replace(p_name,'^[[:space:]]+|[[:space:]]+$','','g');
  has_picture boolean;
  changed timestamptz;
begin
  if p_kind='comment' then
    if not public.comments_open(p_thread) then
      raise sqlstate 'PT403' using message='closed';
    end if;
    select c.is_owner,c.delete_hash,c.edited_at into admin_entry,expected,previous
      from public.post_comments c where c.id=p_id and c.thread=p_thread for update;
  elsif p_kind='guest' then
    select g.is_owner,k.delete_hash,g.edited_at,g.drawing is not null
      into admin_entry,expected,previous,has_picture
      from public.guestbook g left join comment_private.guest_keys k on k.entry_id=g.id
      where g.id=p_id for update of g;
  elsif p_kind='reply' then
    select r.is_owner,k.delete_hash,r.edited_at,r.drawing is not null
      into admin_entry,expected,previous,has_picture
      from public.guest_replies r left join comment_private.guest_keys k on k.entry_id=r.entry_id
      where r.id=p_id and r.entry_id=p_entry for update of r;
  else
    raise sqlstate 'PT400' using message='invalid entry type';
  end if;

  if admin_entry is true then
    if auth.uid() is null or public.is_admin() is not true then
      raise sqlstate 'PT403' using message='author only';
    end if;
  elsif expected is null or p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise sqlstate 'PT403' using message='author only';
  elsif expected<>sha256(decode(p_token,'hex')) then
    raise sqlstate 'PT403' using message='author only';
  end if;
  if previous is distinct from p_previous then
    raise sqlstate 'PT409' using message='entry changed';
  end if;
  if p_kind<>'reply' and (nick is null or char_length(nick) not between 1 and 25 or nick ~ '[[:cntrl:]]') then
    raise sqlstate 'PT400' using message='invalid nickname';
  end if;
  if msg is null or char_length(msg)>400 then
    raise sqlstate 'PT400' using message='invalid body';
  end if;
  if p_kind='comment' then
    if char_length(msg) not between 1 and 300 or msg ~* '(https?://|www[.])'
      or nick ~* '(https?://|www[.])' or p_drawing is not null then
      raise sqlstate 'PT400' using message='invalid comment';
    end if;
    if exists(select from public.post_comments where thread=p_thread and id<>p_id
        and lower(body)=lower(msg) and created_at>now()-interval '2 minutes') then
      raise sqlstate 'PT429' using message='duplicate comment';
    end if;
    update public.post_comments set name=nick,body=msg,edited_at=clock_timestamp()
      where id=p_id returning edited_at into changed;
  else
    if p_drawing is not null then has_picture := p_drawing<>''; end if;
    if msg='' and not has_picture then raise sqlstate 'PT400' using message='empty entry'; end if;
    if p_kind='guest' then
      update public.guestbook set name=nick,text=case when msg='' then '✎' else msg end,
        drawing=case when p_drawing is null then drawing else nullif(p_drawing,'') end,
        edited_at=clock_timestamp() where id=p_id returning edited_at into changed;
    else
      update public.guest_replies set body=msg,
        drawing=case when p_drawing is null then drawing else nullif(p_drawing,'') end,
        edited_at=clock_timestamp() where id=p_id returning edited_at into changed;
    end if;
  end if;
  return changed;
end $$;

create or replace function public.edit_own_entry(
  p_kind text,p_id bigint,p_text text,p_name text default null,p_token text default null,
  p_thread text default null,p_entry bigint default null,p_drawing text default null,
  p_previous timestamptz default null
) returns timestamptz language sql security invoker set search_path = '' as $$
  select comment_private.edit_own_entry(p_kind,p_id,p_text,p_name,p_token,p_thread,p_entry,p_drawing,p_previous);
$$;
revoke all on function comment_private.edit_own_entry(text,bigint,text,text,text,text,bigint,text,timestamptz),
  public.edit_own_entry(text,bigint,text,text,text,text,bigint,text,timestamptz) from public,anon,authenticated;
grant execute on function comment_private.edit_own_entry(text,bigint,text,text,text,text,bigint,text,timestamptz),
  public.edit_own_entry(text,bigint,text,text,text,text,bigint,text,timestamptz) to anon,authenticated;
notify pgrst, 'reload schema';
commit;
