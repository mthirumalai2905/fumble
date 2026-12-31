create table if not exists users(
  id text primary key, role text not null default 'user' check(role in('user','host','admin')),
  phone_hash text unique, phone_enc text, alias text, lang text not null default 'hi',
  adult boolean not null default false, terms_at timestamptz,
  prefs jsonb not null default '{}', status text not null default 'new'
    check(status in('new','waitlist','active','frozen','removed','underage','deleted')),
  prev_status text, demo boolean not null default false,
  daily_limit int not null default 1000, pending_limit int, pending_limit_at timestamptz,
  break_until timestamptz, created_at timestamptz not null default now());
create table if not exists hosts(
  user_id text primary key references users(id), status text not null default 'draft'
    check(status in('draft','submitted','approved','rejected','suspended')),
  bio text not null default '', tags jsonb not null default '[]', langs jsonb not null default '[]',
  voice_ok boolean not null default true, photo_id text, photo_pending text, selfie_id text,
  chk_id text not null default 'none', chk_selfie text not null default 'none',
  chk_call text not null default 'none', chk_bank text not null default 'none',
  kyc_ref text, call_slot text, bank_ref text, bank_last4 text, contract_at timestamptz,
  note text, verified_at timestamptz, recheck_due timestamptz, recheck_pending boolean not null default false,
  available boolean not null default false);
create table if not exists otps(phone_hash text primary key, code_hash text not null, expires_at timestamptz not null, attempts int not null default 0);
create table if not exists logins(token_hash text primary key, user_id text not null references users(id), expires_at timestamptz not null);
create table if not exists settings(key text primary key, value jsonb not null);

create table if not exists ledger_tx(id text primary key, kind text not null, ref text not null, idem text not null unique, note text, created_at timestamptz not null default now());
create table if not exists ledger_entry(tx_id text not null references ledger_tx(id), account text not null, unit text not null check(unit in('TOK','INR')), amount bigint not null check(amount<>0), created_at timestamptz not null default now());
create index if not exists le_acc on ledger_entry(account, created_at);
create index if not exists le_tx on ledger_entry(tx_id);
create or replace function ledger_locked() returns trigger language plpgsql as $$ begin raise exception 'ledger rows cannot be changed, only reversed'; end $$;
drop trigger if exists lt_lock on ledger_tx; create trigger lt_lock before update or delete on ledger_tx for each row execute function ledger_locked();
drop trigger if exists le_lock on ledger_entry; create trigger le_lock before update or delete on ledger_entry for each row execute function ledger_locked();

create table if not exists orders(id text primary key, user_id text not null references users(id), tokens int not null, paise int not null, status text not null default 'created' check(status in('created','paid','failed','refunded')), provider text not null, provider_ref text unique, refunded_tokens int not null default 0, created_at timestamptz not null default now(), paid_at timestamptz);
create index if not exists orders_user on orders(user_id, paid_at);
create table if not exists gateway_log(provider_ref text primary key, order_id text not null, paise int not null, created_at timestamptz not null default now());

create table if not exists sessions(
  id text primary key, user_id text not null references users(id), host_id text not null references users(id),
  kind text not null, mode text not null, tokens int not null, minutes int not null,
  status text not null default 'connecting' check(status in('connecting','active','ended')),
  user_joined boolean not null default false, host_joined boolean not null default false, host_spoke boolean not null default false,
  created_at timestamptz not null default now(), connect_by timestamptz not null, started_at timestamptz, ends_at timestamptz, ended_at timestamptz,
  end_reason text, charged int, pay int, refunded boolean not null default false, blocked_count int not null default 0, purged boolean not null default false);
create unique index if not exists one_live_host on sessions(host_id) where status<>'ended';
create unique index if not exists one_live_user on sessions(user_id) where status<>'ended';
create index if not exists sess_user on sessions(user_id, created_at); create index if not exists sess_host on sessions(host_id, created_at);
create table if not exists requests(
  id text primary key, user_id text not null references users(id), host_id text not null references users(id),
  kind text not null, tokens int not null, intro_enc text, voice_id text, extends_session text references sessions(id), session_id text references sessions(id),
  status text not null default 'pending' check(status in('pending','accepted','declined','expired','cancelled')),
  created_at timestamptz not null default now(), expires_at timestamptz not null, answered_at timestamptz);
create unique index if not exists one_pending on requests(user_id, host_id) where status='pending';
create index if not exists req_host on requests(host_id, status);
create table if not exists messages(id text primary key, session_id text not null references sessions(id), sender text not null, kind text not null default 'text', body_enc text not null, flag text, created_at timestamptz not null default now());
create index if not exists msg_sess on messages(session_id, created_at);
create table if not exists favs(user_id text not null, host_id text not null, primary key(user_id, host_id));
create table if not exists blocks(by_id text not null, who_id text not null, created_at timestamptz not null default now(), primary key(by_id, who_id));
create table if not exists reports(id text primary key, reporter_id text, subject_id text, session_id text, category text not null, sev int not null, details_enc text, status text not null default 'open', outcome text, due_at timestamptz not null, created_at timestamptz not null default now(), closed_at timestamptz);
create table if not exists audit(id bigserial primary key, actor text, action text not null, target text, detail text, created_at timestamptz not null default now());
create table if not exists files(id text primary key, owner text not null, kind text not null, mime text not null, created_at timestamptz not null default now());
create table if not exists payouts(id text primary key, host_id text not null references users(id), rupees int not null, status text not null default 'processing', bank_last4 text, created_at timestamptz not null default now(), paid_at timestamptz);
create table if not exists online_time(host_id text not null, day date not null, seconds int not null default 0, primary key(host_id, day));
