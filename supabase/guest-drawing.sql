begin;
alter table public.guestbook add column drawing text
 check (drawing is null or (
  length(drawing) between 64 and 174764
  and drawing like 'iVBORw0KGgoAAAANSUhEUgAAAZAAAAGQ%'
  and octet_length(decode(drawing, 'base64')) <= 131072
 ));
grant insert (drawing) on public.guestbook to anon, authenticated;
commit;