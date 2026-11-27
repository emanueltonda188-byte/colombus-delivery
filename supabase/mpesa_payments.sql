-- Colombus Delivery — M-Pesa payment store (Supabase).
-- Run this once in the Supabase SQL editor (project dashboard -> SQL Editor).
-- The Vercel functions use the SERVICE key, which bypasses RLS, so no public
-- policies are created on purpose: nobody can read or write this table from
-- the browser, only the backend can.

create table if not exists public.mpesa_payments (
  id bigserial primary key,
  checkout_request_id text not null unique,
  order_id text not null,
  phone text not null,
  amount integer not null,
  status text not null default 'pending'
    check (status in ('pending', 'success', 'failed')),
  result_code integer,
  result_desc text,
  created_at timestamptz not null default now()
);

alter table public.mpesa_payments enable row level security;
-- No policies: only service_role (the backend) can touch this table.
