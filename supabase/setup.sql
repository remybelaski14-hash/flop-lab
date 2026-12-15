-- Flop Lab accounts: run once in Supabase (SQL Editor > New query > paste > Run).
-- One row per athlete holds their synced profile. Videos are never uploaded.

create table if not exists public.flop_profiles (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  rev        integer not null default 1,
  updated_at timestamptz not null default now(),
  constraint flop_profiles_size check (octet_length(data::text) < 2000000)
);

alter table public.flop_profiles enable row level security;

drop policy if exists "read own profile" on public.flop_profiles;
drop policy if exists "add own profile" on public.flop_profiles;
drop policy if exists "change own profile" on public.flop_profiles;
create policy "read own profile" on public.flop_profiles
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own profile" on public.flop_profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change own profile" on public.flop_profiles
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.flop_profiles from anon;
grant select, insert, update on public.flop_profiles to authenticated;

create or replace function public.flop_touch() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists flop_profiles_touch on public.flop_profiles;
create trigger flop_profiles_touch before update on public.flop_profiles
  for each row execute function public.flop_touch();

-- Lets an athlete delete their own account (and, through the cascade, their profile row).
create or replace function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
