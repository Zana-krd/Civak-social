-- Rûpel: favorite accounts (the star button on other people's profiles).
-- Run ONCE in Supabase -> SQL Editor. Safe to run again (it checks before creating).
-- It only ADDS a new table; your existing data is not touched.

create table if not exists public.favorite_accounts (
  user_id     uuid not null references auth.users(id) on delete cascade,
  favorite_id uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, favorite_id),
  check (user_id <> favorite_id)
);

create index if not exists favorite_accounts_favorite_idx
  on public.favorite_accounts (favorite_id);

alter table public.favorite_accounts enable row level security;

-- Each person can only see / add / remove THEIR OWN favorites.
drop policy if exists "favorites_select_own" on public.favorite_accounts;
create policy "favorites_select_own" on public.favorite_accounts
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "favorites_insert_own" on public.favorite_accounts;
create policy "favorites_insert_own" on public.favorite_accounts
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "favorites_delete_own" on public.favorite_accounts;
create policy "favorites_delete_own" on public.favorite_accounts
  for delete to authenticated using (auth.uid() = user_id);
