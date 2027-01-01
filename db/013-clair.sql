-- Questions au comptable : une clé fixe par question, pour que sa réponse ne se perde jamais
create table asks (
  id text primary key,
  entity_id text not null references entities(id) on delete cascade,
  body text not null,
  amount numeric(16,2),
  personal boolean not null default false,
  own boolean not null default false,
  pos int not null default 50,
  state text not null default 'draft' check (state in ('draft','sent','answered','done')),
  sent_at date,
  answer text not null default '',
  answered_on date,
  files jsonb not null default '[]',
  prev jsonb,
  created_by uuid references users(id),
  created_at timestamptz not null default now()
);
