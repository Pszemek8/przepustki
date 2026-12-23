-- PRZEPUSTKI: bezpieczna aktualizacja istniejącej bazy.
-- Uruchom cały plik w Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.passes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  message text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Dodaj kolumny również wtedy, gdy tabela już wcześniej istniała.
alter table public.passes add column if not exists reuse_message text not null default 'Ten kod został już użyty.';
alter table public.passes add column if not exists used_at timestamptz;
alter table public.passes add column if not exists one_time boolean not null default true;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.passes enable row level security;
alter table public.admin_users enable row level security;

create or replace function public.is_pass_admin()
returns boolean language sql security definer stable set search_path = ''
as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()));
$$;

-- Pierwsze sprawdzenie zwraca message i zapisuje użycie.
-- Każde następne zwraca komunikat reuse_message ustawiony przez administratora.
-- Blokada wiersza sprawia, że dwa równoczesne żądania nie wykorzystają kodu jako pierwsze.
create or replace function public.get_pass_message(input_code text)
returns table(message text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_id uuid;
  first_message text;
  repeat_message text;
  previous_use timestamptz;
  is_one_time boolean;
begin
  select p.id, p.message, p.reuse_message, p.used_at, p.one_time
    into selected_id, first_message, repeat_message, previous_use, is_one_time
  from public.passes p
  where upper(p.code) = upper(trim(input_code))
    and p.active = true
  limit 1
  for update;

  if selected_id is null then
    return;
  end if;

  if not is_one_time then
    return query select first_message;
  elsif previous_use is null then
    update public.passes set used_at = now() where id = selected_id;
    return query select first_message;
  else
    return query select repeat_message;
  end if;
end;
$$;

revoke all on function public.get_pass_message(text) from public;
grant execute on function public.get_pass_message(text) to anon, authenticated;
revoke all on function public.is_pass_admin() from public;
grant execute on function public.is_pass_admin() to authenticated;

drop policy if exists "Admins can read passes" on public.passes;
drop policy if exists "Admins can insert passes" on public.passes;
drop policy if exists "Admins can update passes" on public.passes;
drop policy if exists "Admins can delete passes" on public.passes;

create policy "Admins can read passes" on public.passes for select to authenticated using (public.is_pass_admin());
create policy "Admins can insert passes" on public.passes for insert to authenticated with check (public.is_pass_admin());
create policy "Admins can update passes" on public.passes for update to authenticated using (public.is_pass_admin()) with check (public.is_pass_admin());
create policy "Admins can delete passes" on public.passes for delete to authenticated using (public.is_pass_admin());

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.passes to authenticated;

-- Po utworzeniu konta w Supabase Authentication > Users,
-- dodaj jego adres e-mail w poniższym zapytaniu i uruchom je:
-- insert into public.admin_users (user_id)
-- select id from auth.users where email = 'TWOJ_EMAIL_ADMINA'
-- on conflict do nothing;
