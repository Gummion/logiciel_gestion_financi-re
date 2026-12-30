-- Le passé : un paiement d'avant les soldes de départ s'ajoute sans changer l'argent d'aujourd'hui
alter table ops add column past boolean not null default false;
-- Un prêt d'avant : le montant suffit, l'argent a déjà quitté ou rejoint les comptes
alter table lends add column past_amount numeric(16,2) check (past_amount is null or past_amount > 0), add column past_date date;
