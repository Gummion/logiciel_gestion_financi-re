-- Gummion Finances : schéma complet. À exécuter une fois sur une base vide.
create table users (id uuid primary key default gen_random_uuid(), email text not null unique, name text not null, role text not null check (role in ('owner','manager','accountant')), pass text not null, active boolean not null default true, created_at timestamptz not null default now());
create table sessions (token_hash text primary key, user_id uuid not null references users on delete cascade, expires_at timestamptz not null, created_at timestamptz not null default now());
create table invites (token_hash text primary key, email text, role text not null check (role in ('owner','manager','accountant')), user_id uuid references users on delete cascade, nodes text[] not null default '{}', expires_at timestamptz not null, used_at timestamptz);
create table login_attempts (key text not null, at timestamptz not null default now());
create index on login_attempts (key, at);
create table settings (key text primary key, value jsonb not null);
create table entities (id text primary key, name text not null, regime text not null check (regime in ('reel','ifu','perso')), data jsonb not null default '{}', archived boolean not null default false, pos int not null default 0);
create table nodes (id text primary key, parent_id text references nodes, entity_id text not null references entities, kind text not null default 'project' check (kind in ('activity','project')), name text not null, status text not null default 'active' check (status in ('idea','active','paused','done')), color text not null default 'blue', data jsonb not null default '{}', archived boolean not null default false, pos int not null default 0, created_at timestamptz not null default now(), check (id <> parent_id));
create table node_access (node_id text references nodes on delete cascade, user_id uuid references users on delete cascade, primary key (node_id, user_id));
create table accounts (id text primary key, name text not null, type text not null check (type in ('bank','ccp','cash')), cur text not null default 'DZD', entity_id text not null references entities, opening numeric(16,2) not null default 0, opening_date date, opening_rate numeric(14,6), gl text not null, alias text not null default '', shared boolean not null default false, archived boolean not null default false, pos int not null default 0);
create table categories (id text primary key, acc text not null default '', label text not null, dir text not null check (dir in ('in','out')), grp text not null, kw text not null default '', archived boolean not null default false, pos int not null default 0);
create table invoices (id text primary key, kind text not null check (kind in ('sale','proforma','avoir','purchase')), no text not null, date date not null, due date, entity_id text not null references entities, node_id text references nodes, category_id text references categories, party text not null, data jsonb not null default '{}', created_by uuid references users);
create unique index invoices_no on invoices (entity_id, kind, no, (case when kind = 'purchase' then party else '' end));
create table plans (id text primary key, label text not null, dir text not null check (dir in ('in','out')), amount numeric(16,2) not null check (amount > 0), freq text not null check (freq in ('once','week','month','quarter','year')), start date not null, until date, done_until date, account_id text references accounts, entity_id text not null references entities, category_id text references categories, splits jsonb not null default '[]', active boolean not null default true);
create table files (id uuid primary key default gen_random_uuid(), name text not null, mime text not null, size int not null, data bytea not null, created_by uuid references users, created_at timestamptz not null default now());
create table ops (id text primary key, type text not null check (type in ('in','out','transfer')), date date not null, amount numeric(16,2) not null check (amount > 0), rate numeric(14,6) not null default 1 check (rate > 0), account_id text not null references accounts, to_id text references accounts, to_amount numeric(16,2), entity_id text not null references entities, category_id text references categories, label text not null default '', party text not null default '', units numeric(14,2), tva_rate numeric(5,2) not null default 0, bill boolean not null default false, mode text not null default 'transfer', invoice_id text references invoices, plan_id text, file_id uuid references files, status text not null default 'ok' check (status in ('inbox','pending','ok','rejected')), fields jsonb not null default '{}', created_by uuid references users, approved_by uuid references users, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), check (type <> 'transfer' or (to_id is not null and to_id <> account_id)));
create index on ops (date); create index on ops (entity_id, date);
create table splits (op_id text not null references ops on delete cascade, node_id text not null references nodes, pct numeric(7,4) not null check (pct > 0 and pct <= 100), primary key (op_id, node_id));
create index on splits (node_id);
-- Budget : period = 'total' (tout le projet), 'AAAA' ou 'AAAA-MM'. Cible libre : projet, statut, catégorie, ou une combinaison.
create table budgets (id text primary key, node_id text references nodes on delete cascade, entity_id text references entities, category_id text references categories, label text not null default '', dir text not null default 'out' check (dir in ('in','out')), period text not null check (period ~ '^(total|\d{4}(-\d{2})?)$'), amount numeric(16,2) not null check (amount >= 0), pos int not null default 0);
create table obligations (id text primary key, entity_id text references entities, kind text not null default 'check' check (kind in ('deadline','check','doc')), grp text not null, title text not null, status text not null default 'check' check (status in ('late','todo','check','ok','na')), due date, amount numeric(16,2), who text not null default '', note text not null default '', every int, file_id uuid references files, done_at date, pos int not null default 0);
create table tax_marks (key text primary key, done boolean not null default false, due date, done_at date, amount_paid numeric(16,2), file_id uuid references files);
create table closings (id text primary key, entity_id text not null references entities, year int not null, s30 numeric(16,2) not null default 0, s31 numeric(16,2) not null default 0, s35 numeric(16,2) not null default 0);
create table manual_entries (id text primary key, entity_id text not null references entities, date date not null, label text not null, lines jsonb not null);
-- Écritures validées : numérotées, chaînées, jamais modifiées.
create table journal (id bigint generated always as identity primary key, entity_id text not null references entities, seq int not null, date date not null, jr text not null, ref text not null default '', label text not null, lines jsonb not null, src text, prev_hash text not null, hash text not null, validated_by uuid not null references users, validated_at timestamptz not null default now(), unique (entity_id, seq));
create table locks (entity_id text primary key references entities, through date not null);
create table audit (id bigint generated always as identity primary key, at timestamptz not null default now(), user_id uuid references users, action text not null, tbl text not null, row_id text not null, before jsonb, after jsonb);
create index on audit (at desc);

create function never_change() returns trigger language plpgsql as $$ begin raise exception 'IMMUTABLE' using errcode = 'P0001'; end $$;
create trigger journal_fixed before update or delete on journal for each row execute function never_change();
create trigger audit_fixed before update or delete on audit for each row execute function never_change();
create trigger journal_no_truncate before truncate on journal execute function never_change();
create trigger audit_no_truncate before truncate on audit execute function never_change();
create function lock_forward() returns trigger language plpgsql as $$ begin if tg_op = 'DELETE' or new.through < old.through then raise exception 'IMMUTABLE' using errcode = 'P0001'; end if; return new; end $$;
create trigger locks_forward before update or delete on locks for each row execute function lock_forward();

create function is_locked(d date, ents text[]) returns boolean language sql stable as $$ select exists (select 1 from locks where entity_id = any(ents) and through >= d) $$;
create function guard_op() returns trigger language plpgsql as $$
declare o ops; begin
  foreach o in array case tg_op when 'INSERT' then array[new] when 'DELETE' then array[old] else array[old, new] end loop
    if is_locked(o.date, array(select o.entity_id union select entity_id from accounts where id in (o.account_id, o.to_id))) then raise exception 'LOCKED' using errcode = 'P0001'; end if;
  end loop;
  return coalesce(new, old); end $$;
create trigger ops_guard before insert or update or delete on ops for each row execute function guard_op();
create function guard_dated() returns trigger language plpgsql as $$ begin
  if tg_op <> 'INSERT' and is_locked(old.date, array[old.entity_id]) then raise exception 'LOCKED' using errcode = 'P0001'; end if;
  if tg_op <> 'DELETE' and is_locked(new.date, array[new.entity_id]) then raise exception 'LOCKED' using errcode = 'P0001'; end if;
  return coalesce(new, old); end $$;
create trigger manual_guard before insert or update or delete on manual_entries for each row execute function guard_dated();
create function guard_invoice() returns trigger language plpgsql as $$ begin
  if tg_op <> 'INSERT' and old.kind <> 'proforma' and is_locked(old.date, array[old.entity_id]) then raise exception 'LOCKED' using errcode = 'P0001'; end if;
  if tg_op <> 'DELETE' and new.kind <> 'proforma' and is_locked(new.date, array[new.entity_id]) then raise exception 'LOCKED' using errcode = 'P0001'; end if;
  return coalesce(new, old); end $$;
create trigger invoices_guard before insert or update or delete on invoices for each row execute function guard_invoice();
create function guard_closing() returns trigger language plpgsql as $$ begin if is_locked(make_date(coalesce(new.year, old.year), 12, 31), array[coalesce(new.entity_id, old.entity_id)]) then raise exception 'LOCKED' using errcode = 'P0001'; end if; return coalesce(new, old); end $$;
create trigger closings_guard before insert or update or delete on closings for each row execute function guard_closing();
create function guard_opening() returns trigger language plpgsql as $$ begin
  if (old.opening, old.opening_date, old.opening_rate, old.entity_id, old.cur) is distinct from (new.opening, new.opening_date, new.opening_rate, new.entity_id, new.cur) and exists (select 1 from locks where entity_id in (old.entity_id, new.entity_id)) then raise exception 'LOCKED' using errcode = 'P0001'; end if; return new; end $$;
create trigger accounts_guard before update on accounts for each row execute function guard_opening();
