-- Budget qui suit : à quoi l'argent est promis. Aucune écriture comptable n'en sort.
create table envs (
  id text primary key,
  entity_id text not null references entities(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('month','later')),
  amount numeric(16,2) check (amount is null or amount > 0),
  due date,
  every int not null default 0 check (every between 0 and 60),
  cats jsonb not null default '[]',
  pos int not null default 50,
  start date not null,
  closed boolean not null default false,
  created_by uuid references users(id),
  created_at timestamptz not null default now()
);
create table env_moves (
  id text primary key,
  entity_id text not null references entities(id) on delete cascade,
  k text not null,
  amount numeric(16,2) not null check (amount <> 0),
  date date not null,
  act text not null,
  why text not null default '',
  created_by uuid references users(id),
  created_at timestamptz not null default now()
);
create index env_moves_act on env_moves (act);
insert into categories (id, acc, label, dir, grp, kw, pos) values
  ('p7', '', 'Loyer personnel', 'out', 'Personnel (privé)', '', 50),
  ('p8', '', 'Téléphone et internet personnels', 'out', 'Personnel (privé)', '', 51)
on conflict do nothing;
