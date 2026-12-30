-- Photos : ce que l'outil disait à un moment donné. Jamais modifiées. Semaine, déclaration, mois fermé ou rouvert, copie complète.
create table photos (id text primary key, entity_id text references entities, scope text not null default '', kind text not null check (kind in ('semaine','g50','mois','rouvert','copie')), period text not null default '', data jsonb not null default '{}', created_by uuid references users, at timestamptz not null default now());
create index on photos (kind, at desc);
create trigger photos_fixed before update or delete on photos for each row execute function never_change();
-- « C'est normal » : une alerte vue. La signature contient les montants : s'ils changent, l'alerte revient.
create table acks (sig text primary key, reason text not null default '', by_id uuid references users, at timestamptz not null default now());
-- Papier d'une facture reçue ou émise, et empreinte de chaque fichier
create table invoice_files (invoice_id text not null references invoices, file_id uuid not null references files, created_by uuid references users, created_at timestamptz not null default now(), primary key (invoice_id, file_id));
alter table files add column sha text generated always as (encode(sha256(data), 'hex')) stored;
create trigger files_fixed before update or delete on files for each row execute function never_change();
create trigger invoice_files_fixed before update on invoice_files for each row execute function never_change();
create trigger op_files_fixed before update or delete on op_files for each row execute function never_change();
-- Budget : le montant de départ reste visible quand on ajuste
alter table budgets add column base numeric(16,2), add column src text not null default '';
