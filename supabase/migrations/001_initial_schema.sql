-- ProsjektRadar: initial schema
-- Run in Supabase SQL editor (Dashboard > SQL Editor > New query)

-- ─── Salespeople ───────────────────────────────────────────────────────────────
create table pr_salespeople (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  email       text not null unique,
  phone       text,
  region_name text,                -- human-readable label, e.g. "Østlandet"
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ─── Postal-code prefix routing ────────────────────────────────────────────────
-- Store 1–4 digit prefixes; longest match wins (resolved via SQL function below).
-- Example: prefix '06' routes all 06xx postal codes to a salesperson.
create table pr_postal_code_regions (
  id             uuid primary key default gen_random_uuid(),
  prefix         text not null unique check (prefix ~ '^\d{1,4}$'),
  salesperson_id uuid not null references pr_salespeople (id) on delete cascade,
  created_at     timestamptz not null default now()
);

create index on pr_postal_code_regions (salesperson_id);

-- Function: given a 4-digit postal code, return the matching salesperson id
-- by picking the longest matching prefix.
create or replace function resolve_salesperson(p_postal_code text)
returns uuid
language sql
stable
as $$
  select salesperson_id
  from   pr_postal_code_regions
  where  p_postal_code like (prefix || '%')
  order  by length(prefix) desc
  limit  1;
$$;

-- ─── Projects ──────────────────────────────────────────────────────────────────
create table pr_projects (
  id              uuid primary key default gen_random_uuid(),
  source_id       text not null unique,        -- produktfakta.no internal ID, prevents duplicates
  title           text not null,
  description     text,
  address         text,
  postal_code     text,
  municipality    text,
  project_type    text,
  estimated_value numeric,
  source_url      text,
  published_at    timestamptz,
  scraped_at      timestamptz not null default now(),
  raw_data        jsonb                         -- full scraped payload for debugging
);

create index on pr_projects (postal_code);
create index on pr_projects (scraped_at desc);
create index on pr_projects (published_at desc);

-- ─── Email log ─────────────────────────────────────────────────────────────────
create table pr_email_log (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references pr_projects (id) on delete cascade,
  salesperson_id    uuid not null references pr_salespeople (id) on delete cascade,
  status            text not null check (status in ('sent', 'failed', 'skipped')),
  resend_message_id text,          -- ID returned by Resend on success
  error_message     text,
  sent_at           timestamptz not null default now()
);

create index on pr_email_log (project_id);
create index on pr_email_log (salesperson_id);
create index on pr_email_log (sent_at desc);

-- Prevent sending the same project to the same salesperson twice
create unique index on pr_email_log (project_id, salesperson_id)
  where status = 'sent';
