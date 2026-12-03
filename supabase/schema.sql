-- Run this entire file in Supabase > SQL Editor.
create table if not exists public.license_keys (
  id bigint generated always as identity primary key,
  key_hash text unique not null,
  duration_days integer not null check (duration_days in (7,15,25,30)),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.app_settings (
  id integer primary key check (id = 1),
  whatsapp_url text not null default '',
  popup_enabled boolean not null default false,
  popup_title text not null default 'Need help?',
  popup_message text not null default 'Chat with us on WhatsApp.',
  popup_delay integer not null default 4
);
insert into public.app_settings (id) values (1) on conflict (id) do nothing;
alter table public.license_keys enable row level security;
alter table public.app_settings enable row level security;
-- No public policies: browser clients cannot read or modify these tables.
-- Server routes use SUPABASE_SERVICE_ROLE_KEY; never expose that key to the browser.
