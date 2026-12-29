-- Traçabilité : numéro permanent, annulation au lieu d'effacement, motif, pièces multiples, pointage
alter table ops drop constraint ops_status_check;
alter table ops add constraint ops_status_check check (status in ('inbox','pending','ok','rejected','void'));
alter table ops add column no text, add column void_reason text, add column void_by uuid references users, add column void_at timestamptz, add column void_from text;
alter table entities add column code text;
update entities e set code = x.c from (select id, upper(left(regexp_replace(translate(lower(name), 'àâäéèêëîïôöùûüç', 'aaaeeeeiioouuuc'), '[^a-z]', '', 'g') || 'xxx', 3)) || case when row_number() over (partition by upper(left(regexp_replace(translate(lower(name), 'àâäéèêëîïôöùûüç', 'aaaeeeeiioouuuc'), '[^a-z]', '', 'g') || 'xxx', 3)) order by pos, id) > 1 then row_number() over (partition by upper(left(regexp_replace(translate(lower(name), 'àâäéèêëîïôöùûüç', 'aaaeeeeiioouuuc'), '[^a-z]', '', 'g') || 'xxx', 3)) order by pos, id)::text else '' end c from entities) x where x.id = e.id;
create unique index entities_code on entities (code);
create table counters (entity_id text not null references entities, year int not null, n int not null default 0, primary key (entity_id, year));
alter table ops disable trigger ops_guard;
update ops o set no = x.no from (select p.id, e.code || '-' || extract(year from p.date)::int || '-' || lpad((row_number() over (partition by p.entity_id, extract(year from p.date) order by p.created_at, p.id))::text, 6, '0') no from ops p join entities e on e.id = p.entity_id) x where x.id = o.id;
alter table ops enable trigger ops_guard;
insert into counters select entity_id, extract(year from date)::int, count(*) from ops group by 1, 2;
create unique index ops_no on ops (no);
create table retired_numbers (no text primary key, op_id text not null, at timestamptz not null default now(), reason text not null default '');
alter table audit add column reason text;
create index on audit (row_id);
create table op_files (op_id text not null references ops, file_id uuid not null references files, created_by uuid references users, created_at timestamptz not null default now(), primary key (op_id, file_id));
create table ticks (op_id text not null references ops, account_id text not null references accounts, ticked_by uuid references users, at timestamptz not null default now(), primary key (op_id, account_id));
-- D'où vient le solde de départ de la société : liste de { acc, v } en dinars
alter table accounts add column origin jsonb not null default '[]';
-- Prêts simples : entre ses comptes, avec sa société, avec d'autres personnes. Le reste dû se calcule, il ne se saisit jamais.
create table lends (id text primary key, kind text not null check (kind in ('own','out','in')), from_account text references accounts, to_account text references accounts, person text not null default '', due date, note text not null default '', papers jsonb not null default '{}', created_by uuid references users, created_at timestamptz not null default now(), check (kind <> 'own' or (from_account is not null and to_account is not null and from_account <> to_account)), check (kind = 'own' or person <> ''));
alter table ops add column lend_id text references lends;
create index on ops (lend_id);
insert into categories (id, acc, label, dir, grp, kw, pos) values ('plo', '', 'Argent prêté ou rendu', 'out', 'Personnel (privé)', '', 90), ('pli', '', 'Argent emprunté ou récupéré', 'in', 'Personnel (privé)', '', 91);
-- Objectifs : de l'argent fléché, sans aucune écriture comptable
create table goals (id text primary key, kind text not null check (kind in ('save','earn','repay')), name text not null, amount numeric(16,2) not null check (amount > 0), start date not null, due date, entity_id text not null references entities, account_id text references accounts, node_id text references nodes, lend_id text references lends, color text not null default 'mint', done_at date, archived boolean not null default false, created_by uuid references users, created_at timestamptz not null default now());
create table goal_moves (id text primary key, goal_id text not null references goals, amount numeric(16,2) not null check (amount <> 0), date date not null, note text not null default '', created_by uuid references users, created_at timestamptz not null default now());
create index on goal_moves (goal_id);
create table packs (id text primary key, entity_id text not null references entities, period text not null, missing int not null default 0, created_by uuid references users, at timestamptz not null default now());
-- Facture émise : figée par la base elle-même
create function guard_issued() returns trigger language plpgsql as $$ begin if old.data ? 'issued' and (tg_op = 'DELETE' or (old.no, old.kind, old.date, old.entity_id, old.party, old.data) is distinct from (new.no, new.kind, new.date, new.entity_id, new.party, new.data)) then raise exception 'IMMUTABLE' using errcode = 'P0001'; end if; return coalesce(new, old); end $$;
create trigger invoices_issued before update or delete on invoices for each row execute function guard_issued();
-- Un compte se règle après une validation, tant que ses dates sont après la période validée
create or replace function guard_opening() returns trigger language plpgsql as $$ begin
  if (old.opening, old.opening_date, old.opening_rate, old.entity_id, old.cur) is distinct from (new.opening, new.opening_date, new.opening_rate, new.entity_id, new.cur) and exists (select 1 from locks where entity_id in (old.entity_id, new.entity_id) and (through >= old.opening_date or through >= new.opening_date)) then raise exception 'LOCKED' using errcode = 'P0001'; end if; return new; end $$;
update categories set kw = replace(kw, ' essence carburant naftal', '') where id = 'c607';
update categories set kw = kw || ' essence carburant naftal' where id = 'c625' and kw not like '%naftal%';
