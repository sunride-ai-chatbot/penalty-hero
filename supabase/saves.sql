-- "שמירה בענן": one saved game per player code. Run this once in the Supabase dashboard: SQL Editor → New query → paste → Run.
-- The table is closed: the publishable key cannot read it, list it or write to it directly. The game can only call two functions,
-- one that files a save under a code and one that reads it back. The code is 12 random symbols (about 59 bits), so the code is the key:
-- whoever knows it can restore the save, and nobody can walk through the table to find codes. Running the file again is safe.

create table if not exists public.player_saves (
  code       text        primary key check (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{12}$'),
  data       jsonb       not null,
  updated_at timestamptz not null default now()
);

alter table public.player_saves enable row level security;
revoke all on public.player_saves from anon, authenticated;

create or replace function public.save_put(p_code text, p_data jsonb) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare t timestamptz := now();
begin
  if p_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{12}$' then raise exception 'bad code'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or length(p_data::text) > 60000 then raise exception 'bad data'; end if;
  insert into public.player_saves (code, data, updated_at) values (p_code, p_data, t)
  on conflict (code) do update set data = excluded.data, updated_at = excluded.updated_at;
  return t;
end $$;

create or replace function public.save_get(p_code text) returns table (data jsonb, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.data, s.updated_at from public.player_saves s where s.code = p_code;
$$;

revoke all on function public.save_put(text, jsonb) from public;
revoke all on function public.save_get(text) from public;
grant execute on function public.save_put(text, jsonb) to anon, authenticated;
grant execute on function public.save_get(text) to anon, authenticated;
