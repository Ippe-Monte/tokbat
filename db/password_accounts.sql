-- Email + password sign-in. One row per app_users row that signed up with email.
create table if not exists password_accounts (
  user_id        text primary key references app_users(id) on delete cascade,
  password_hash  text not null,
  created_at     timestamptz not null default now()
);
