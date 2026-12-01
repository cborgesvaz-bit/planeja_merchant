-- =====================================================================
-- Planeja Merchant — 1:1s privados
-- Cada anotação pertence a quem criou (owner = auth.uid()).
-- Ninguém mais lê, edita ou exclui — nem outros admins do app.
-- Idempotente.
-- =====================================================================

create table if not exists public.one_on_ones (
  id          bigint generated always as identity primary key,
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pessoa      text not null,
  data        date not null,
  resumo      text not null default '',
  topicos     text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists one_on_ones_owner_pessoa_idx
  on public.one_on_ones (owner, pessoa, data desc);

alter table public.one_on_ones enable row level security;

drop policy if exists "owner_select" on public.one_on_ones;
drop policy if exists "owner_insert" on public.one_on_ones;
drop policy if exists "owner_update" on public.one_on_ones;
drop policy if exists "owner_delete" on public.one_on_ones;

create policy "owner_select" on public.one_on_ones
  for select to authenticated using (owner = (select auth.uid()));
create policy "owner_insert" on public.one_on_ones
  for insert to authenticated with check (owner = (select auth.uid()));
create policy "owner_update" on public.one_on_ones
  for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "owner_delete" on public.one_on_ones
  for delete to authenticated using (owner = (select auth.uid()));

revoke all on public.one_on_ones from anon;
grant select, insert, update, delete on public.one_on_ones to authenticated;
