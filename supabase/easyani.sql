begin;
create table public.easyani_counter (
 singleton boolean primary key default true check (singleton),
 votes bigint not null default 0,
 last_vote timestamptz
);
alter table public.easyani_counter enable row level security;
revoke all on public.easyani_counter from public, anon, authenticated;
insert into public.easyani_counter default values;
create function public.easyani_requests(add_vote boolean default false)
returns bigint language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
 if add_vote then
  update public.easyani_counter set votes=votes+1, last_vote=clock_timestamp()
  where singleton and (last_vote is null or last_vote < clock_timestamp()-interval '250 milliseconds')
  returning votes into n;
  if not found then raise sqlstate 'PT429' using message='Try again'; end if;
 else
  select votes into n from public.easyani_counter where singleton;
 end if;
 return n;
end $$;
revoke all on function public.easyani_requests(boolean) from public;
grant execute on function public.easyani_requests(boolean) to anon, authenticated;
savepoint vote_test;
select public.easyani_requests(true);
rollback to savepoint vote_test;
select public.easyani_requests(false) as initial_count;
commit;