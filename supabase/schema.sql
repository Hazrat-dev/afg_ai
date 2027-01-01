-- Run this in Supabase SQL Editor to enable private cloud chat history.
create table if not exists public.chats (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) <= 100),
  messages jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists chats_user_updated_idx on public.chats (user_id, updated_at desc);
alter table public.chats enable row level security;
drop policy if exists "Users can read own chats" on public.chats;
create policy "Users can read own chats" on public.chats for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert own chats" on public.chats;
create policy "Users can insert own chats" on public.chats for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update own chats" on public.chats;
create policy "Users can update own chats" on public.chats for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own chats" on public.chats;
create policy "Users can delete own chats" on public.chats for delete to authenticated using (auth.uid() = user_id);
