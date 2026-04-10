create extension if not exists "pgcrypto";

create table if not exists roles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  permissions text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null default '',
  email text not null unique,
  password_hash text not null,
  employee_code text unique,
  department text not null default 'General',
  designation text not null default '',
  manager_id uuid references users(id) on delete set null,
  role_id uuid not null references roles(id) on delete restrict,
  status text not null default 'active' check (status in ('active', 'inactive', 'exited')),
  joining_date timestamptz not null default now(),
  documents jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_person text not null default '',
  email text not null default '',
  phone text not null default '',
  stage text not null default 'lead' check (stage in ('lead','qualified','converted','lost')),
  source text not null default '',
  notes jsonb not null default '[]'::jsonb,
  owner_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  description text not null default '',
  client_id uuid references clients(id) on delete set null,
  manager_id uuid references users(id) on delete set null,
  team_members uuid[] not null default '{}',
  status text not null default 'planned' check (status in ('planned','active','on_hold','completed')),
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  start_date timestamptz null,
  end_date timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  project_id uuid references projects(id) on delete set null,
  created_by uuid not null references users(id) on delete restrict,
  assigned_to uuid references users(id) on delete set null,
  status text not null default 'todo' check (status in ('todo','in_progress','blocked','done')),
  priority text not null default 'medium' check (priority in ('low','medium','high','critical')),
  deadline timestamptz null,
  comments jsonb not null default '[]'::jsonb,
  attachments jsonb not null default '[]'::jsonb,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists attendance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  date date not null,
  login_time timestamptz null,
  logout_time timestamptz null,
  breaks jsonb not null default '[]'::jsonb,
  total_hours numeric(5,2) not null default 0,
  status text not null default 'present' check (status in ('present','absent','half_day','wfh')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, date)
);

create table if not exists leaves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  type text not null check (type in ('casual','sick','earned','unpaid')),
  from_date timestamptz not null,
  to_date timestamptz not null,
  reason text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  approved_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'direct' check (type in ('direct','group')),
  title text not null default '',
  participants uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender_id uuid not null references users(id) on delete cascade,
  content text not null,
  attachment_url text not null default '',
  delivered_to uuid[] not null default '{}',
  seen_by uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  title text not null,
  body text not null,
  type text not null default 'general',
  is_read boolean not null default false,
  link text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists tickets (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  raised_by uuid not null references users(id) on delete cascade,
  assigned_to uuid references users(id) on delete set null,
  priority text not null default 'medium' check (priority in ('low','medium','high','critical')),
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  category text not null default 'other' check (category in ('it','hr','admin','other')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists worklogs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  task_id uuid references tasks(id) on delete set null,
  date date not null,
  hours numeric(5,2) not null check (hours >= 0 and hours <= 24),
  update_text text not null,
  manager_review text not null default '',
  status text not null default 'submitted' check (status in ('submitted','reviewed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists calendar_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  type text not null default 'general' check (type in ('task_deadline','meeting','leave','general')),
  starts_at timestamptz not null,
  ends_at timestamptz null,
  user_id uuid references users(id) on delete set null,
  project_id uuid references projects(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete set null,
  action text not null,
  resource text not null,
  resource_id text not null default '',
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_roles_updated_at on roles;
create trigger trg_roles_updated_at before update on roles for each row execute function set_updated_at();
drop trigger if exists trg_users_updated_at on users;
create trigger trg_users_updated_at before update on users for each row execute function set_updated_at();
drop trigger if exists trg_clients_updated_at on clients;
create trigger trg_clients_updated_at before update on clients for each row execute function set_updated_at();
drop trigger if exists trg_projects_updated_at on projects;
create trigger trg_projects_updated_at before update on projects for each row execute function set_updated_at();
drop trigger if exists trg_tasks_updated_at on tasks;
create trigger trg_tasks_updated_at before update on tasks for each row execute function set_updated_at();
drop trigger if exists trg_attendance_updated_at on attendance;
create trigger trg_attendance_updated_at before update on attendance for each row execute function set_updated_at();
drop trigger if exists trg_leaves_updated_at on leaves;
create trigger trg_leaves_updated_at before update on leaves for each row execute function set_updated_at();
drop trigger if exists trg_conversations_updated_at on conversations;
create trigger trg_conversations_updated_at before update on conversations for each row execute function set_updated_at();
drop trigger if exists trg_messages_updated_at on messages;
create trigger trg_messages_updated_at before update on messages for each row execute function set_updated_at();
drop trigger if exists trg_notifications_updated_at on notifications;
create trigger trg_notifications_updated_at before update on notifications for each row execute function set_updated_at();
drop trigger if exists trg_tickets_updated_at on tickets;
create trigger trg_tickets_updated_at before update on tickets for each row execute function set_updated_at();
drop trigger if exists trg_worklogs_updated_at on worklogs;
create trigger trg_worklogs_updated_at before update on worklogs for each row execute function set_updated_at();
drop trigger if exists trg_calendar_events_updated_at on calendar_events;
create trigger trg_calendar_events_updated_at before update on calendar_events for each row execute function set_updated_at();
