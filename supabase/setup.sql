-- PRZEPUSTKI: uruchom cały plik w Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.passes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  message text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.passes enable row level security;
alter table public.admin_users enable row level security;

create or replace function public.is_pass_admin()
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

create or replace function public.get_pass_message(input_code text)
returns table(message text)
language sql
security definer
stable
set search_path = ''
as $$
  select p.message
  from public.passes p
  where upper(p.code) = upper(trim(input_code))
    and p.active = true
  limit 1;
$$;

revoke all on function public.get_pass_message(text) from public;
grant execute on function public.get_pass_message(text) to anon, authenticated;
revoke all on function public.is_pass_admin() from public;
grant execute on function public.is_pass_admin() to authenticated;

drop policy if exists "Admins can read passes" on public.passes;
drop policy if exists "Admins can insert passes" on public.passes;
drop policy if exists "Admins can update passes" on public.passes;
drop policy if exists "Admins can delete passes" on public.passes;

create policy "Admins can read passes" on public.passes
for select to authenticated using (public.is_pass_admin());
create policy "Admins can insert passes" on public.passes
for insert to authenticated with check (public.is_pass_admin());
create policy "Admins can update passes" on public.passes
for update to authenticated using (public.is_pass_admin()) with check (public.is_pass_admin());
create policy "Admins can delete passes" on public.passes
for delete to authenticated using (public.is_pass_admin());

-- Po utworzeniu konta w Supabase Authentication > Users,
-- dodaj jego adres e-mail w poniższym zapytaniu i uruchom je:
-- insert into public.admin_users (user_id)
-- select id from auth.users where email = 'TWOJ_EMAIL_ADMINA'
-- on conflict do nothing;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.passes to authenticated;