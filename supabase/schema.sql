-- QELVARA Production PostgreSQL Schema (Supabase)
-- RLS is enabled with NO anon/public policies so only the Node.js backend
-- (using SUPABASE_SERVICE_ROLE_KEY) can read/write sensitive drafts, tokens & tickets.

create table if not exists public.qelvara_conversations (
  id text primary key,
  title text not null default 'New Conversation',
  mode text not null default 'chat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.qelvara_messages (
  id text primary key,
  conversation_id text not null references public.qelvara_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  mode text not null default 'chat',
  provider text,
  model text,
  error boolean default false,
  error_code text,
  analysis jsonb,
  draft_ids jsonb,
  ticket_ids jsonb,
  tool_events jsonb,
  via_voice boolean default false,
  timestamp timestamptz not null default now()
);
create index if not exists idx_qelvara_messages_conv on public.qelvara_messages(conversation_id, timestamp);

create table if not exists public.qelvara_tickets (
  id text primary key,
  title text not null,
  description text not null,
  category text not null check (category in ('HR', 'IT')),
  topic text not null,
  priority text not null check (priority in ('low', 'medium', 'high', 'urgent')),
  status text not null check (status in ('open', 'in_progress', 'resolved', 'closed')),
  requester text not null,
  assignee text not null,
  sla_target text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.qelvara_kb_articles (
  id text primary key,
  category text not null check (category in ('HR', 'IT')),
  topic text not null,
  title text not null,
  summary text not null,
  steps jsonb not null default '[]'::jsonb,
  keywords jsonb not null default '[]'::jsonb,
  sla_note text not null default 'Responds within 1 business day.'
);

create table if not exists public.qelvara_drafts (
  id text primary key,
  plugin_id text not null check (plugin_id in ('gmail', 'whatsapp', 'instagram')),
  recipient_name text not null,
  recipient_target text not null default '',
  subject text,
  body text not null,
  status text not null check (status in ('pending_confirmation', 'sent', 'handed_off', 'cancelled', 'failed')),
  confirm_token text not null,
  delivery_mode text not null check (delivery_mode in ('live', 'handoff')),
  handoff_url text,
  external_message_id text,
  error_message text,
  conversation_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz
);

create table if not exists public.qelvara_contacts (
  id text primary key,
  name text not null,
  role text not null default 'Contact',
  department text not null default '',
  email text not null default '',
  phone text not null default '',
  instagram text not null default ''
);

create table if not exists public.qelvara_plugin_settings (
  plugin_id text primary key check (plugin_id in ('gmail', 'whatsapp', 'instagram')),
  enabled boolean not null default true
);

create table if not exists public.qelvara_audit_log (
  id text primary key,
  timestamp timestamptz not null default now(),
  plugin_id text not null,
  method text not null,
  tool_name text,
  status text not null,
  summary text not null,
  metadata jsonb
);
create index if not exists idx_qelvara_audit_ts on public.qelvara_audit_log(timestamp desc);

create table if not exists public.qelvara_counters (
  name text primary key,
  value integer not null
);

-- Enforce Row Level Security (no public/anon policies -> backend service role only)
alter table public.qelvara_conversations enable row level security;
alter table public.qelvara_messages enable row level security;
alter table public.qelvara_tickets enable row level security;
alter table public.qelvara_kb_articles enable row level security;
alter table public.qelvara_drafts enable row level security;
alter table public.qelvara_contacts enable row level security;
alter table public.qelvara_plugin_settings enable row level security;
alter table public.qelvara_audit_log enable row level security;
alter table public.qelvara_counters enable row level security;

insert into public.qelvara_plugin_settings (plugin_id, enabled) values
  ('gmail', true), ('whatsapp', true), ('instagram', true)
on conflict (plugin_id) do nothing;

insert into public.qelvara_counters (name, value) values ('ticket', 1001)
on conflict (name) do nothing;
