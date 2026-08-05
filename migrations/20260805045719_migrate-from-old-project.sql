-- Recreates the schema of the old InsForge project (appkey y3hgvyb8) on the new
-- project (appkey y55eh36q). Column types, defaults, indexes and the one foreign
-- key are copied verbatim from the old project's information schema.
--
-- public.users is an app-owned table keyed by email; it is NOT auth.users.
-- RLS was disabled on every table in the old project, so it stays disabled here
-- (all access goes through server-side routes holding the admin API key).

CREATE TABLE IF NOT EXISTS public.users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         varchar(255) NOT NULL UNIQUE,
  role          varchar(50) DEFAULT 'user',
  first_login   timestamptz,
  last_login    timestamptz,
  login_count   integer DEFAULT 0,
  created_at    timestamptz DEFAULT CURRENT_TIMESTAMP,
  updated_at    timestamptz DEFAULT CURRENT_TIMESTAMP,
  is_banned     boolean DEFAULT false,
  full_name     text
);

CREATE INDEX IF NOT EXISTS idx_users_email ON public.users USING btree (email);
CREATE INDEX IF NOT EXISTS idx_users_role  ON public.users USING btree (role);

CREATE TABLE IF NOT EXISTS public.daily_search_quotas (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email      varchar(255) NOT NULL UNIQUE,
  searches_today  integer DEFAULT 0,
  reset_at        timestamptz,
  last_search_at  timestamptz,
  created_at      timestamptz DEFAULT CURRENT_TIMESTAMP,
  updated_at      timestamptz DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_daily_search_quotas_email
  ON public.daily_search_quotas USING btree (user_email);

CREATE TABLE IF NOT EXISTS public.devtools_bans (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id         varchar(64),
  ip_address        varchar(64),
  user_email        varchar(255),
  user_agent        text,
  platform          varchar(128),
  reason            varchar(64) NOT NULL DEFAULT 'devtools',
  detection_method  varchar(64),
  banned_at         timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at        timestamptz NOT NULL,
  created_at        timestamptz DEFAULT CURRENT_TIMESTAMP,
  updated_at        timestamptz DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_devtools_bans_device
  ON public.devtools_bans USING btree (device_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_devtools_bans_expires
  ON public.devtools_bans USING btree (expires_at);
CREATE INDEX IF NOT EXISTS idx_devtools_bans_ip
  ON public.devtools_bans USING btree (ip_address, expires_at);

CREATE TABLE IF NOT EXISTS public.protection_list (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_number  varchar(20) NOT NULL UNIQUE,
  protection_message   text NOT NULL,
  protected_by         uuid NOT NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at           timestamptz DEFAULT CURRENT_TIMESTAMP,
  updated_at           timestamptz DEFAULT CURRENT_TIMESTAMP,
  owner_email          varchar(255)
);

CREATE INDEX IF NOT EXISTS idx_protection_list_protected_by
  ON public.protection_list USING btree (protected_by);
CREATE INDEX IF NOT EXISTS idx_protection_list_regdno
  ON public.protection_list USING btree (registration_number);

CREATE TABLE IF NOT EXISTS public.search_history (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email        varchar(255) NOT NULL,
  searched_reg_no   varchar(255) NOT NULL,
  searched_name     text,
  created_at        timestamptz DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_email, searched_reg_no)
);

CREATE INDEX IF NOT EXISTS idx_search_history_email
  ON public.search_history USING btree (user_email);

CREATE TABLE IF NOT EXISTS public.server_settings (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key          varchar(255) NOT NULL UNIQUE,
  value        text,
  description  text,
  updated_by   varchar(255),
  updated_at   timestamptz DEFAULT CURRENT_TIMESTAMP,
  created_at   timestamptz DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_server_settings_key
  ON public.server_settings USING btree (key);
