-- Create QR login tokens table for one-time token-based authentication
create table if not exists qr_login_tokens (
  id uuid default gen_random_uuid() primary key,
  token text unique not null,
  status text default 'pending' check (status in ('pending', 'completed', 'expired')),
  google_session jsonb,
  user_email text,
  created_at timestamp with time zone default now(),
  expires_at timestamp with time zone default (now() + interval '5 minutes')
);

-- Add indexes for faster queries
create index idx_qr_tokens_token on qr_login_tokens(token);
create index idx_qr_tokens_status on qr_login_tokens(status);
create index idx_qr_tokens_created_at on qr_login_tokens(created_at);

-- Enable RLS
alter table qr_login_tokens enable row level security;

-- Allow public read for polling
create policy "Allow read QR tokens" on qr_login_tokens
  for select using (true);

-- Allow public insert for token creation and completion
create policy "Allow insert QR tokens" on qr_login_tokens
  for insert with check (true);

-- Allow update for status changes
create policy "Allow update QR tokens" on qr_login_tokens
  for update using (true);
