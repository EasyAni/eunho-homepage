-- Run after schema.sql and comments.sql. Guestbook rows are publicly readable,
-- so keep deletion digests in a separate, non-exposed table. No backfill.
begin;
-- Existing entries do not identify the signed-in author. The column isn't
-- included in the client INSERT grants, so only the database assigns the flag.
alter table public.guestbook add column if not exists is_owner boolean not null default false;
alter table public.guestbook alter column is_owner set default public.is_admin();

create table if not exists comment_private.guest_keys (
  entry_id bigint primary key references public.guestbook(id) on delete cascade,
  delete_hash bytea not null check(octet_length(delete_hash)=32)
);
alter table comment_private.guest_keys enable row level security;
revoke all on table comment_private.guest_keys from public,anon,authenticated;

create or replace function comment_private.write_guest(p_name text,p_text text,p_drawing text,p_delete_hash text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare new_id bigint;
begin
  if p_delete_hash is null or p_delete_hash !~ '^[0-9a-f]{64}$' then
    raise sqlstate 'PT400' using message='invalid deletion digest';
  end if;
  -- The existing drawing checks and guestbook_limit trigger still apply.
  insert into public.guestbook(name,text,drawing) values(btrim(p_name),btrim(p_text),p_drawing)
    returning id into new_id;
  insert into comment_private.guest_keys(entry_id,delete_hash) values(new_id,decode(p_delete_hash,'hex'));
  return new_id;
end $$;
create or replace function public.add_guest_entry(p_name text,p_text text,p_drawing text,p_delete_hash text)
returns bigint language sql security invoker set search_path = '' as $$
  select comment_private.write_guest(p_name,p_text,p_drawing,p_delete_hash);
$$;

create or replace function comment_private.remove_guest(p_id bigint,p_token text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return false; end if;
  delete from public.guestbook g using comment_private.guest_keys k
    where g.id=p_id and k.entry_id=g.id and k.delete_hash=sha256(decode(p_token,'hex'));
  return found;
end $$;
create or replace function public.delete_own_guest(p_id bigint,p_token text)
returns boolean language sql security invoker set search_path = '' as $$
  select comment_private.remove_guest(p_id,p_token);
$$;
revoke all on function comment_private.write_guest(text,text,text,text),comment_private.remove_guest(bigint,text),
  public.add_guest_entry(text,text,text,text),public.delete_own_guest(bigint,text) from public,anon,authenticated;
grant execute on function comment_private.write_guest(text,text,text,text),comment_private.remove_guest(bigint,text),
  public.add_guest_entry(text,text,text,text),public.delete_own_guest(bigint,text) to anon,authenticated;
notify pgrst, 'reload schema';
commit;
