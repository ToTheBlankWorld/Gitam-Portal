-- Create QR sessions table for storing temporary QR authentication sessions
create table if not exists qr_sessions (
  id uuid default gen_random_uuid() primary key,
  session_id text unique not null,
  is_verified boolean default false,
  user_email text,
  session_data jsonb,
  created_at timestamp with time zone default now(),
  expires_at timestamp with time zone default (now() + interval '10 minutes')
);

-- Add indexes for faster queries
create index idx_qr_sessions_session_id on qr_sessions(session_id);
create index idx_qr_sessions_created_at on qr_sessions(created_at);

-- Add RLS policies
alter table qr_sessions enable row level security;

-- Allow anyone to read (no auth required for QR polling)
create policy "Allow read QR sessions" on qr_sessions
  for select using (true);

-- Allow anyone to insert (QR verification endpoint)
create policy "Allow insert QR sessions" on qr_sessions
  for insert with check (true);

-- Allow delete of expired sessions
create policy "Allow delete expired QR sessions" on qr_sessions
  for delete using (created_at < (now() - interval '10 minutes'));
