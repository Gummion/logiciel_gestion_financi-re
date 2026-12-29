-- Mot de passe provisoire : à remplacer à la première connexion, refusé après la date limite.
alter table users add column must_change boolean not null default false, add column temp_until timestamptz;
