-- Meno app: run this once in the Supabase SQL editor.
-- Replace ADMIN_EMAIL_HERE with the admin's email in the SQL editor before running.
-- Keep the real email out of this file: the repo is public.

create or replace function public.is_admin() returns boolean
language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = lower('ADMIN_EMAIL_HERE')
$$;

-- One row for each thing a person has marked done on a day.
create table if not exists public.progress (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  email   text not null default (auth.jwt() ->> 'email'),
  day     date not null,
  task    text not null,
  done_at timestamptz not null default now(),
  primary key (user_id, day, task)
);
alter table public.progress enable row level security;

create policy "people manage their own progress" on public.progress
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "admin reads everyone's progress" on public.progress
  for select to authenticated using (public.is_admin());

-- What the admin writes for each day. task is 'focus' or a card id
-- (quiet, speak, sermon, scripture, pray).
create table if not exists public.content (
  day   date not null,
  task  text not null,
  title text,
  body  text,
  link  text,
  updated_at timestamptz not null default now(),
  primary key (day, task)
);
alter table public.content enable row level security;

create policy "signed-in people read content" on public.content
  for select to authenticated using (true);

create policy "admin writes content" on public.content
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Let signed-in people use the tables through the app. The policies above still
-- decide which rows each person can see or change.
grant select, insert, update, delete on public.progress to authenticated;
grant select, insert, update, delete on public.content to authenticated;
revoke truncate, trigger, references on public.progress, public.content from authenticated;
revoke all on public.progress, public.content from anon;
grant execute on function public.is_admin() to authenticated;
