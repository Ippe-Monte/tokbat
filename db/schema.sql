-- TokBat schema (Neon Postgres). Milestone 1 draft.
-- Identifiers lowercase, timestamps timestamptz, text instead of varchar(n).
-- Auth-agnostic: app_users.id holds the external auth user id (Neon Auth or Google).

create table if not exists companies (
  id          bigint generated always as identity primary key,
  name        text not null,
  logo_url    text,
  address     text,
  phone       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists app_users (
  id            text primary key,              -- external auth user id
  email         text unique,
  display_name  text,
  company_id    bigint references companies(id) on delete set null,
  role          text check (role in ('owner','admin','manager','employee')),
  onboarded_at  timestamptz,                   -- set when the intro tour is finished or skipped
  created_at    timestamptz not null default now()
);
create index if not exists app_users_company_id_idx on app_users (company_id);

create table if not exists invite_codes (
  id          bigint generated always as identity primary key,
  company_id  bigint not null references companies(id) on delete cascade,
  code        text not null unique,
  role        text not null default 'employee' check (role in ('admin','manager','employee')),
  created_by  text references app_users(id) on delete set null,
  expires_at  timestamptz,
  revoked_at  timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists invite_codes_company_id_idx on invite_codes (company_id);

create table if not exists employees (
  id           bigint generated always as identity primary key,
  company_id   bigint not null references companies(id) on delete cascade,
  emp_no       text not null,                  -- EMP001, EMP002, ...
  full_name    text not null,
  position     text,
  start_date   date,
  status       text not null default 'active' check (status in ('active','resigned')),
  resigned_at  date,
  user_id      text references app_users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (company_id, emp_no)
);
create index if not exists employees_user_id_idx on employees (user_id);

create table if not exists employee_cards (
  id           bigint generated always as identity primary key,
  employee_id  bigint not null references employees(id) on delete cascade,
  qr_token     text not null unique,
  issued_by    text references app_users(id) on delete set null,
  issued_at    timestamptz not null default now(),
  revoked_at   timestamptz
);
create index if not exists employee_cards_employee_id_idx on employee_cards (employee_id);

create table if not exists attendance_logs (
  id           bigint generated always as identity primary key,
  company_id   bigint not null references companies(id) on delete cascade,
  employee_id  bigint not null references employees(id) on delete cascade,
  direction    text not null check (direction in ('IN','OUT')),
  scanned_at   timestamptz not null,
  recorded_by  text references app_users(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index if not exists attendance_logs_company_scanned_idx on attendance_logs (company_id, scanned_at);
create index if not exists attendance_logs_employee_scanned_idx on attendance_logs (employee_id, scanned_at);

create table if not exists company_weekly_schedule (
  company_id  bigint not null references companies(id) on delete cascade,
  weekday     smallint not null check (weekday between 0 and 6),  -- 0 = Sunday
  is_workday  boolean not null default true,
  primary key (company_id, weekday)
);

create table if not exists holidays (
  id          bigint generated always as identity primary key,
  company_id  bigint not null references companies(id) on delete cascade,
  day         date not null,
  name        text not null,
  unique (company_id, day)
);

create table if not exists employee_day_types (
  id           bigint generated always as identity primary key,
  company_id   bigint not null references companies(id) on delete cascade,
  employee_id  bigint not null references employees(id) on delete cascade,
  day          date not null,
  day_type     text not null check (day_type in ('work','off','leave')),
  unique (employee_id, day)
);
create index if not exists employee_day_types_company_day_idx on employee_day_types (company_id, day);

create table if not exists employee_history (
  id           bigint generated always as identity primary key,
  employee_id  bigint not null references employees(id) on delete cascade,
  event        text not null,                  -- joined, position_changed, resigned, ...
  detail       jsonb not null default '{}'::jsonb,
  occurred_at  timestamptz not null default now()
);
create index if not exists employee_history_employee_idx on employee_history (employee_id, occurred_at);

create table if not exists audit_logs (
  id           bigint generated always as identity primary key,
  company_id   bigint not null references companies(id) on delete cascade,
  actor_id     text references app_users(id) on delete set null,
  action       text not null,
  target_type  text not null,
  target_id    text,
  detail       jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index if not exists audit_logs_company_created_idx on audit_logs (company_id, created_at desc);
