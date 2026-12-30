-- L'avenir : charges au montant inconnu, certitude, une ligne par échéance, postes de projet datés, plans de financement
alter table plans alter column amount drop not null;
alter table plans add column high numeric(16,2), add column sure text not null default 'sure' check (sure in ('sure','likely','hope')), add column vat numeric(5,2) not null default 0, add column party text not null default '';
update plans set sure = 'likely' where dir = 'in';
create table dues (plan_id text not null references plans on delete cascade, date date not null, state text not null default 'open' check (state in ('open','closed')), moved_to date, amount numeric(16,2) check (amount is null or amount > 0), primary key (plan_id, date));
alter table ops add column if not exists plan_date date;
create index on ops (plan_id);
alter table budgets add column due date, add column sure text not null default 'sure' check (sure in ('sure','likely','hope')), add column stock boolean, add column closed boolean not null default false;
create table fundings (id text primary key, node_id text references nodes on delete set null, entity_id text not null references entities, name text not null, data jsonb not null default '{}', created_by uuid references users, created_at timestamptz not null default now(), archived boolean not null default false);
create table doc_marks (key text primary key, state text not null check (state in ('ready','given','signed','filed')), note text not null default '', file_id uuid references files, done_by uuid references users, at timestamptz not null default now());
insert into categories (id, acc, label, dir, grp, kw, pos) select 'k419', '419', 'Avance reçue d''un client', 'in', 'Financement', 'acompte', 95 where not exists (select 1 from categories where id = 'k419');
alter table budgets add column vat numeric(5,2) not null default 0;
